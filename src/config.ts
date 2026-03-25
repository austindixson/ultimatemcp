/**
 * Configuration management for Ultimate MCP Router
 */

import { promises as fs } from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import type { RouterConfig, BackendConfig } from './types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Default configuration
 */
export const DEFAULT_CONFIG: RouterConfig = {
  name: 'ultimatemcp',
  version: '1.0.0',
  backends: {
    // Essential: Web Search
    web_search: {
      enabled: true,
      type: 'stdio',
      executable: 'npx',
      args: ['-y', '@modelcontextprotocol/server-web-search'],
    },

    // Essential: Filesystem
    filesystem: {
      enabled: true,
      type: 'stdio',
      executable: 'npx',
      args: ['-y', '@modelcontextprotocol/server-filesystem', process.cwd()],
    },

    // Built-in: Git
    git: {
      enabled: true,
      type: 'builtin',
    },

    // Web: snf-mcp (search + content fetching)
    snf: {
      enabled: false,
      type: 'stdio',
      executable: 'snf-mcp',
      args: [],
    },

    // Advanced web search with GitHub integration
    kindly: {
      enabled: false,
      type: 'stdio',
      executable: 'uvx',
      args: [
        '--from',
        'git+https://github.com/Shelpuk-AI-Technology-Consulting/kindly-web-search-mcp-server',
        'kindly-web-search-mcp-server',
        'start-mcp-server',
      ],
      env: {
        SERPER_API_KEY: process.env.SERPER_API_KEY || '',
        TAVILY_API_KEY: process.env.TAVILY_API_KEY || '',
        GITHUB_TOKEN: process.env.GITHUB_TOKEN || '',
      },
    },

    // Kubernetes management
    kubernetes: {
      enabled: false,
      type: 'stdio',
      executable: 'npx',
      args: ['-y', '@flux159/mcp-server-kubernetes'],
    },

    // Database operations
    prisma: {
      enabled: false,
      type: 'stdio',
      executable: 'npx',
      args: ['-y', '@prisma/mcp'],
    },

    // Browser automation
    playwright: {
      enabled: false,
      type: 'stdio',
      executable: 'npx',
      args: ['-y', '@microsoft/playwright-mcp'],
    },

    // Docker management
    docker: {
      enabled: false,
      type: 'stdio',
      executable: 'npx',
      args: ['-y', '@ckreiling/mcp-server-docker'],
    },

    // Enterprise data (Databricks)
    databricks: {
      enabled: false,
      type: 'stdio',
      executable: 'uv',
      args: [
        '--directory',
        '/path/to/databrickslabs/mcp',
        'run',
        'unitycatalog-mcp',
      ],
      env: {
        DATABRICKS_HOST: process.env.DATABRICKS_HOST || '',
        DATABRICKS_TOKEN: process.env.DATABRICKS_TOKEN || '',
      },
    },
  },
  cache: {
    enabled: true,
    ttl: 300, // 5 minutes
  },
};

/**
 * Load configuration from file or use defaults
 */
export async function loadConfig(
  configPath?: string,
): Promise<RouterConfig> {
  if (configPath) {
    try {
      const content = await fs.readFile(configPath, 'utf-8');
      const userConfig = JSON.parse(content);
      return mergeConfig(DEFAULT_CONFIG, userConfig);
    } catch (error) {
      console.warn(`Failed to load config from ${configPath}, using defaults`);
    }
  }

  // Check for default config locations
  const defaultPaths = [
    path.join(process.cwd(), 'ultimatemcp.config.json'),
    path.join(process.cwd(), '.ultimatemcp.json'),
    path.join(process.env.HOME || '', '.config', 'ultimatemcp', 'config.json'),
  ];

  for (const defaultPath of defaultPaths) {
    try {
      const content = await fs.readFile(defaultPath, 'utf-8');
      const userConfig = JSON.parse(content);
      return mergeConfig(DEFAULT_CONFIG, userConfig);
    } catch {
      // Skip to next path
    }
  }

  return DEFAULT_CONFIG;
}

/**
 * Merge user config with defaults (user overrides defaults)
 */
function mergeConfig(
  defaults: RouterConfig,
  user: Partial<RouterConfig>,
): RouterConfig {
  return {
    ...defaults,
    ...user,
    backends: {
      ...defaults.backends,
      ...user.backends,
    },
    cache: {
      ...defaults.cache,
      ...user.cache,
    },
  };
}

/**
 * Validate configuration
 */
export function validateConfig(config: RouterConfig): void {
  // Validate enabled backends
  for (const [name, backend] of Object.entries(config.backends)) {
    if (!backend.enabled) continue;

    if (backend.type === 'stdio') {
      if (!backend.executable) {
        throw new Error(`Backend '${name}' is type 'stdio' but missing executable`);
      }
    }
  }

  // Validate cache settings
  if (config.cache.ttl < 0) {
    throw new Error('Cache TTL must be non-negative');
  }
}
