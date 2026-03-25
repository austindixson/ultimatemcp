/**
 * Adapter factory and registry
 */

import type { IBackendAdapter, BackendConfig } from '../types.js';
import { StdioAdapter } from './stdio.js';
import { GitAdapter, FilesystemAdapter } from './builtin.js';

/**
 * Create an adapter based on configuration
 */
export function createAdapter(
  name: string,
  config: BackendConfig,
): IBackendAdapter {
  switch (config.type) {
    case 'stdio':
      if (!config.executable) {
        throw new Error(`stdio adapter '${name}' missing executable`);
      }
      return new StdioAdapter(
        name,
        config.executable,
        config.args || [],
        config.env,
      );

    case 'builtin':
      // Built-in adapters based on name
      switch (name) {
        case 'git':
          return new GitAdapter();
        case 'filesystem':
          return new FilesystemAdapter(config.allowedPaths);
        default:
          throw new Error(`Unknown built-in adapter: ${name}`);
      }

    default:
      throw new Error(`Unknown adapter type: ${config.type}`);
  }
}

export { StdioAdapter, GitAdapter, FilesystemAdapter };
