/**
 * Core type definitions for Ultimate MCP Router
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';

/**
 * Unified tool response format
 */
export interface RouterResponse {
  source: string;
  data: any;
  latency: number;
  cached: boolean;
}

/**
 * Tool registry entry
 */
export interface ToolRegistryEntry {
  name: string;
  backend: string;
  tool: Tool;
  enabled: boolean;
  initialized?: boolean; // Track lazy initialization state
}

/**
 * Health status for a backend
 */
export interface HealthStatus {
  backend: string;
  status: 'healthy' | 'degraded' | 'down';
  latency?: number;
  lastCheck: Date;
  error?: string;
}

/**
 * Backend configuration
 */
export interface BackendConfig {
  enabled: boolean;
  type: 'stdio' | 'builtin' | 'http';
  executable?: string;
  args?: string[];
  env?: Record<string, string>;
  allowedPaths?: string[];
}

/**
 * Router configuration
 */
export interface RouterConfig {
  name: string;
  version: string;
  backends: Record<string, BackendConfig>;
  cache: {
    enabled: boolean;
    ttl: number;
  };
}

/**
 * Cache entry
 */
export interface CacheEntry {
  data: any;
  timestamp: Date;
  ttl: number;
}

/**
 * Backend adapter interface
 */
export interface IBackendAdapter {
  name: string;
  initialize(): Promise<void>;
  discoverTools(): Promise<Tool[]>;
  callTool(name: string, args: any): Promise<any>;
  healthCheck(): Promise<HealthStatus>;
  cleanup(): Promise<void>;
}
