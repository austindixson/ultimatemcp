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

    // Initialize enabled backends
    const initPromises: Promise<void>[] = [];

    for (const [name, backendConfig] of Object.entries(this.config.backends)) {
      if (!backendConfig.enabled) continue;

      console.error(`[ultimatemcp] Initializing backend: ${name}`);

      try {
        const adapter = createAdapter(name, backendConfig);
        this.adapters.set(name, adapter);
        initPromises.push(adapter.initialize());
      } catch (error) {
        console.error(`[ultimatemcp] Failed to create adapter for ${name}:`, error);
      }
    }

    // Wait for all backends to initialize
    await Promise.allSettled(initPromises);

    // Discover tools from all backends
    await this.discoverAllTools();

    // Start health monitoring
    this.startHealthMonitoring();

    console.error(`[ultimatemcp] Router initialized with ${this.adapters.size} backends`);
    console.error(`[ultimatemcp] Discovered ${this.toolRegistry.size} tools`);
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
            tool,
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
