/**
 * Core MCP Router implementation
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import type {
  IBackendAdapter,
  RouterConfig,
  RouterResponse,
  ToolRegistryEntry,
  HealthStatus,
  CacheEntry,
} from './types.js';
import { loadConfig, validateConfig } from './config.js';
import { createAdapter } from './adapters/index.js';

export class MCPRouter {
  private server: Server;
  private config: RouterConfig;
  private adapters: Map<string, IBackendAdapter> = new Map();
  private toolRegistry: Map<string, ToolRegistryEntry> = new Map();
  private cache: Map<string, CacheEntry> = new Map();
  private healthStatuses: Map<string, HealthStatus> = new Map();

  constructor(config?: RouterConfig) {
    this.config = config || {
      name: 'ultimatemcp',
      version: '1.0.0',
      backends: {},
      cache: { enabled: false, ttl: 300 },
    };

    // Initialize MCP server
    this.server = new Server(
      {
        name: this.config.name,
        version: this.config.version,
      },
      {
        capabilities: {
          tools: {},
        },
      },
    );

    this.setupHandlers();
  }

  /**
   * Initialize router and all backends
   */
  async initialize(configPath?: string): Promise<void> {
    // Load configuration
    this.config = await loadConfig(configPath);
    validateConfig(this.config);

    console.error(`[ultimatemcp] Initializing router with config:`);
    console.error(JSON.stringify(this.config, null, 2));

    // Create adapter instances (don't initialize yet for lazy loading)
    for (const [name, backendConfig] of Object.entries(this.config.backends)) {
      if (!backendConfig.enabled) continue;

      console.error(`[ultimatemcp] Creating backend adapter: ${name}`);

      try {
        const adapter = createAdapter(name, backendConfig);
        this.adapters.set(name, adapter);
      } catch (error) {
        console.error(`[ultimatemcp] Failed to create adapter for ${name}:`, error);
      }
    }

    // Initialize built-in adapters immediately (fast, no external process)
    const builtinInitPromises: Promise<void>[] = [];
    for (const [name, adapter] of this.adapters.entries()) {
      const config = this.config.backends[name];
      if (config?.type === 'builtin') {
        console.error(`[ultimatemcp] Initializing builtin backend: ${name}`);
        builtinInitPromises.push(adapter.initialize().catch((err) => {
          console.error(`[ultimatemcp] Builtin ${name} init failed:`, err);
        }));
      }
    }
    await Promise.allSettled(builtinInitPromises);

    // Register placeholder tools for stdio backends (will be initialized on first use)
    await this.registerPlaceholders();

    // Discover tools from builtin adapters (stdio tools will be discovered lazily)
    await this.discoverBuiltinTools();

    // Start health monitoring
    this.startHealthMonitoring();

    console.error(`[ultimatemcp] Router initialized with ${this.adapters.size} backends (lazy mode)`);
    console.error(`[ultimatemcp] Discovered ${this.toolRegistry.size} builtin tools`);
  }

  /**
   * Register placeholder tools for stdio backends (lazy loading)
   */
  private async registerPlaceholders(): Promise<void> {
    for (const [name, adapter] of this.adapters.entries()) {
      const config = this.config.backends[name];
      if (config?.type !== 'stdio') continue; // Only stdio backends

      // Create placeholder tools that will trigger lazy initialization
      const commonTools = ['read_text_file', 'write_file', 'list_directory', 'create_directory', 'get_file_info'];
      for (const toolName of commonTools) {
        const namespacedName = `${name}_${toolName}`;
        this.toolRegistry.set(namespacedName, {
          name: namespacedName,
          backend: name,
          tool: {
            name: namespacedName,
            description: `[${name}] ${toolName} (lazy load)`,
            inputSchema: { type: 'object', properties: {} },
          },
          enabled: true,
          initialized: false,
        });
      }
      console.error(`[ultimatemcp] Registered placeholders for stdio backend: ${name}`);
    }
  }

  /**
   * Discover tools from builtin adapters only
   */
  private async discoverBuiltinTools(): Promise<void> {
    for (const [name, adapter] of this.adapters.entries()) {
      const config = this.config.backends[name];
      if (config?.type !== 'builtin') continue; // Skip stdio adapters

      try {
        const tools = await adapter.discoverTools();
        for (const tool of tools) {
          const namespacedName = `${name}_${tool.name}`;
          this.toolRegistry.set(namespacedName, {
            name: namespacedName,
            backend: name,
            tool: {
              ...tool,
              name: namespacedName,
            },
            enabled: true,
            initialized: true,
          });
        }
        console.error(`[ultimatemcp] Discovered ${tools.length} tools from builtin ${name}`);
      } catch (error) {
        console.error(`[ultimatemcp] Failed to discover tools from builtin ${name}:`, error);
      }
    }
  }

  /**
   * Lazily initialize a stdio backend on first use
   */
  private async ensureBackendInitialized(backendName: string): Promise<void> {
    // Check if any tool from this backend is uninitialized
    const uninitializedEntry = Array.from(this.toolRegistry.values()).find(
      (e) => e.backend === backendName && !e.initialized
    );

    if (!uninitializedEntry) return; // Already initialized

    console.error(`[ultimatemcp] Lazy initializing backend: ${backendName}`);
    const adapter = this.adapters.get(backendName);
    if (!adapter) {
      console.error(`[ultimatemcp] Adapter not found: ${backendName}`);
      return;
    }

    try {
      await adapter.initialize();
      const tools = await adapter.discoverTools();

      // Clear old placeholder entries for this backend
      for (const [key, entry] of this.toolRegistry.entries()) {
        if (entry.backend === backendName && !entry.initialized) {
          this.toolRegistry.delete(key);
        }
      }

      // Add real tool entries
      for (const tool of tools) {
        const namespacedName = `${backendName}_${tool.name}`;
        this.toolRegistry.set(namespacedName, {
          name: namespacedName,
          backend: backendName,
          tool: { ...tool, name: namespacedName },
          enabled: true,
          initialized: true,
        });
      }

      console.error(`[ultimatemcp] Backend ${backendName} lazy initialized with ${tools.length} tools`);
    } catch (error) {
      console.error(`[ultimatemcp] Failed to lazy initialize ${backendName}:`, error);
      // Mark all placeholder tools as disabled
      for (const [key, entry] of this.toolRegistry.entries()) {
        if (entry.backend === backendName) {
          entry.enabled = false;
        }
      }
      throw error;
    }
  }

  /**
   * Start the router server
   */
  async start(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);

    console.error('[ultimatemcp] Router started');
  }

  /**
   * Stop the router and cleanup
   */
  async stop(): Promise<void> {
    console.error('[ultimatemcp] Stopping router...');

    // Stop health monitoring
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    // Cleanup all adapters
    const cleanupPromises: Promise<void>[] = [];
    for (const [name, adapter] of this.adapters.entries()) {
      console.error(`[ultimatemcp] Cleaning up adapter: ${name}`);
      cleanupPromises.push(adapter.cleanup());
    }

    await Promise.allSettled(cleanupPromises);

    this.adapters.clear();
    this.toolRegistry.clear();
    this.cache.clear();

    console.error('[ultimatemcp] Router stopped');
  }

  /**
   * Discover tools from all backends
   */
  private async discoverAllTools(): Promise<void> {
    for (const [name, adapter] of this.adapters.entries()) {
      try {
        const tools = await adapter.discoverTools();
        for (const tool of tools) {
          // Namespace tool with backend name
          const namespacedName = `${name}_${tool.name}`;
          this.toolRegistry.set(namespacedName, {
            name: namespacedName,
            backend: name,
            tool: {
              ...tool,
              name: namespacedName, // Update tool name to match namespaced version
            },
            enabled: true,
          });
        }
        console.error(`[ultimatemcp] Discovered ${tools.length} tools from ${name}`);
      } catch (error) {
        console.error(`[ultimatemcp] Failed to discover tools from ${name}:`, error);
      }
    }
  }

  /**
   * Setup MCP request handlers
   */
  private setupHandlers(): void {
    // List tools handler
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools = Array.from(this.toolRegistry.values()).map((entry) => ({
        name: entry.name,
        description: entry.tool.description,
        inputSchema: entry.tool.inputSchema,
      }));

      return { tools };
    });

    // Call tool handler
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      // Check cache first
      if (this.config.cache.enabled) {
        const cacheKey = this.getCacheKey(name, args);
        const cached = this.cache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp.getTime() < cached.ttl * 1000) {
          console.error(`[ultimatemcp] Cache hit for ${name}`);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  ...cached.data,
                  cached: true,
                }),
              },
            ],
          };
        }
      }

      // Lazy initialize backend if needed
      const registryEntry = this.toolRegistry.get(name);
      if (registryEntry && !registryEntry.initialized) {
        await this.ensureBackendInitialized(registryEntry.backend);
      }

      // Route to appropriate backend
      const response = await this.routeTool(name, args);

      // Cache response if enabled
      if (this.config.cache.enabled) {
        const cacheKey = this.getCacheKey(name, args);
        this.cache.set(cacheKey, {
          data: response,
          timestamp: new Date(),
          ttl: this.config.cache.ttl,
        });
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(response, null, 2),
          },
        ],
      };
    });
  }

  /**
   * Route tool call to appropriate backend
   */
  private async routeTool(name: string, args: any): Promise<RouterResponse> {
    // Find tool in registry
    const registryEntry = this.toolRegistry.get(name);
    if (!registryEntry) {
      throw new Error(`Tool not found: ${name}`);
    }

    if (!registryEntry.enabled) {
      throw new Error(`Tool is disabled: ${name}`);
    }

    // Get adapter
    const adapter = this.adapters.get(registryEntry.backend);
    if (!adapter) {
      throw new Error(`Backend not found: ${registryEntry.backend}`);
    }

    // Call tool
    console.error(`[ultimatemcp] Routing ${name} to ${registryEntry.backend}`);
    return adapter.callTool(name, args);
  }

  /**
   * Generate cache key for request
   */
  private getCacheKey(name: string, args: any): string {
    return `${name}:${JSON.stringify(args)}`;
  }

  /**
   * Health monitoring interval
   */
  private healthCheckInterval?: NodeJS.Timeout;

  /**
   * Start periodic health checks
   */
  private startHealthMonitoring(): void {
    this.healthCheckInterval = setInterval(async () => {
      for (const [name, adapter] of this.adapters.entries()) {
        try {
          const status = await adapter.healthCheck();
          this.healthStatuses.set(name, status);

          if (status.status !== 'healthy') {
            console.error(
              `[ultimatemcp] Health check failed for ${name}: ${status.error || status.status}`,
            );
          }
        } catch (error) {
          this.healthStatuses.set(name, {
            backend: name,
            status: 'down',
            lastCheck: new Date(),
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }, 30000); // Check every 30 seconds
  }

  /**
   * Get current health status of all backends
   */
  getHealthStatus(): Map<string, HealthStatus> {
    return new Map(this.healthStatuses);
  }

  /**
   * Get all available tools
   */
  getAvailableTools(): ToolRegistryEntry[] {
    return Array.from(this.toolRegistry.values()).filter((entry) => entry.enabled);
  }
}
