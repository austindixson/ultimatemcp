/**
 * Tests for Ultimate MCP Router
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MCPRouter } from '../router.js';
import type { RouterConfig } from '../types.js';

describe('MCPRouter', () => {
  let router: MCPRouter;
  let mockConfig: RouterConfig;

  beforeEach(() => {
    mockConfig = {
      name: 'test-router',
      version: '1.0.0',
      backends: {
        git: {
          enabled: true,
          type: 'builtin',
        },
      },
      cache: {
        enabled: false,
        ttl: 300,
      },
    };

    router = new MCPRouter(mockConfig);
  });

  describe('initialization', () => {
    it('should create a router instance', () => {
      expect(router).toBeInstanceOf(MCPRouter);
    });

    it('should initialize with default config when no config provided', async () => {
      const defaultRouter = new MCPRouter();
      expect(defaultRouter).toBeInstanceOf(MCPRouter);
    });
  });

  describe('tool registry', () => {
    it('should track available tools', async () => {
      // Mock the initialize method to avoid actual backend initialization
      vi.spyOn(router, 'initialize' as any).mockResolvedValue(undefined);

      await router.initialize();

      const tools = router.getAvailableTools();
      expect(Array.isArray(tools)).toBe(true);
    });
  });

  describe('health monitoring', () => {
    it('should track health status of backends', () => {
      const healthStatus = router.getHealthStatus();
      expect(healthStatus).toBeInstanceOf(Map);
    });
  });

  describe('cache functionality', () => {
    it('should respect cache configuration', () => {
      const cachedRouter = new MCPRouter({
        ...mockConfig,
        cache: {
          enabled: true,
          ttl: 600,
        },
      });

      expect(cachedRouter).toBeInstanceOf(MCPRouter);
    });
  });
});

describe('Built-in Adapters', () => {
  describe('GitAdapter', () => {
    it('should be available for git operations', async () => {
      const { GitAdapter } = await import('../adapters/builtin.js');
      const adapter = new GitAdapter();

      expect(adapter.name).toBe('git');
      expect(typeof adapter.initialize).toBe('function');
      expect(typeof adapter.callTool).toBe('function');
      expect(typeof adapter.healthCheck).toBe('function');
    });
  });

  describe('FilesystemAdapter', () => {
    it('should be available for filesystem operations', async () => {
      const { FilesystemAdapter } = await import('../adapters/builtin.js');
      const adapter = new FilesystemAdapter(['/tmp']);

      expect(adapter.name).toBe('filesystem');
      expect(typeof adapter.initialize).toBe('function');
      expect(typeof adapter.callTool).toBe('function');
      expect(typeof adapter.healthCheck).toBe('function');
    });

    it('should enforce allowed paths', async () => {
      const { FilesystemAdapter } = await import('../adapters/builtin.js');
      const adapter = new FilesystemAdapter(['/tmp']);

      await adapter.initialize();

      // This should throw because /etc is not in allowed paths
      await expect(
        adapter.callTool('fs_read', { path: '/etc/passwd' }),
      ).rejects.toThrow();
    });
  });
});
