/**
 * Built-in adapters for common operations (git, filesystem)
 * These use native Node.js APIs and system binaries
 */

import { execFile } from 'child_process';
import { promisify } from 'util';
import { promises as fs } from 'fs';
import * as path from 'path';
import { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { IBackendAdapter, HealthStatus } from '../types.js';

const execFileAsync = promisify(execFile);

/**
 * Git adapter - uses system git binary
 */
export class GitAdapter implements IBackendAdapter {
  name = 'git';
  private tools: Map<string, Tool> = new Map();

  async initialize(): Promise<void> {
    // Check if git is available
    try {
      await execFileAsync('git', ['--version']);
    } catch {
      throw new Error('Git is not installed or not in PATH');
    }

    // Register built-in git tools (without namespace - router will add it)
    this.tools.set('status', {
      name: 'status',
      description: 'Get git repository status',
      inputSchema: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Path to git repository (default: current directory)',
          },
        },
      },
    });

    this.tools.set('log', {
      name: 'log',
      description: 'Get git commit history',
      inputSchema: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Path to git repository',
          },
          maxCount: {
            type: 'number',
            description: 'Maximum number of commits to return',
            default: 10,
          },
        },
      },
    });

    this.tools.set('diff', {
      name: 'diff',
      description: 'Get git diff',
      inputSchema: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Path to git repository',
          },
          file: {
            type: 'string',
            description: 'Specific file to diff',
          },
          staged: {
            type: 'boolean',
            description: 'Show staged changes instead of working directory',
            default: false,
          },
        },
      },
    });
  }

  async discoverTools(): Promise<Tool[]> {
    return Array.from(this.tools.values());
  }

  async callTool(toolName: string, args: any): Promise<any> {
    const startTime = Date.now();
    const repoPath = args.path || process.cwd();

    // Remove namespace prefix if present (e.g., "git_git_status" -> "git_status")
    const baseToolName = toolName.replace(/^git_/, '');

    try {
      let result;

      switch (baseToolName) {
        case 'status':
          result = await this.execGit(['status', '--porcelain'], repoPath);
          break;

        case 'log':
          const maxCount = args.maxCount || 10;
          result = await this.execGit(
            ['log', '-n', String(maxCount), '--pretty=format:%H|%an|%ae|%ad|%s'],
            repoPath,
          );
          break;

        case 'diff':
          const diffArgs = args.staged ? ['--cached'] : [];
          if (args.file) {
            diffArgs.push('--', args.file);
          } else {
            diffArgs.push('--');
          }
          result = await this.execGit(['diff', ...diffArgs], repoPath);
          break;

        default:
          throw new Error(`Unknown tool: ${toolName}`);
      }

      return {
        source: this.name,
        data: result,
        latency: Date.now() - startTime,
        cached: false,
      };
    } catch (error) {
      return {
        source: this.name,
        data: {
          error: error instanceof Error ? error.message : String(error),
        },
        latency: Date.now() - startTime,
        cached: false,
      };
    }
  }

  async healthCheck(): Promise<HealthStatus> {
    try {
      const startTime = Date.now();
      await execFileAsync('git', ['--version']);
      return {
        backend: this.name,
        status: 'healthy',
        latency: Date.now() - startTime,
        lastCheck: new Date(),
      };
    } catch {
      return {
        backend: this.name,
        status: 'down',
        lastCheck: new Date(),
        error: 'Git not available',
      };
    }
  }

  async cleanup(): Promise<void> {
    this.tools.clear();
  }

  private async execGit(args: string[], cwd: string): Promise<string> {
    // Use execFile to avoid shell interpretation of git format strings
    const { stdout } = await execFileAsync('git', args, { cwd });
    return stdout.trim();
  }
}

/**
 * Simple filesystem adapter (basic operations)
 */
export class FilesystemAdapter implements IBackendAdapter {
  name = 'filesystem';
  private allowedPaths: string[] = [];
  private tools: Map<string, Tool> = new Map();

  constructor(allowedPaths?: string[]) {
    this.allowedPaths = allowedPaths || [process.cwd()];
  }

  async initialize(): Promise<void> {
    // Register built-in filesystem tools (without namespace - router will add it)
    this.tools.set('read', {
      name: 'read',
      description: 'Read file contents',
      inputSchema: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Path to file to read',
          },
        },
        required: ['path'],
      },
    });

    this.tools.set('write', {
      name: 'write',
      description: 'Write contents to file',
      inputSchema: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Path to file to write',
          },
          content: {
            type: 'string',
            description: 'Content to write',
          },
        },
        required: ['path', 'content'],
      },
    });

    this.tools.set('list', {
      name: 'list',
      description: 'List directory contents',
      inputSchema: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Path to directory',
          },
        },
        required: ['path'],
      },
    });
  }

  async discoverTools(): Promise<Tool[]> {
    return Array.from(this.tools.values());
  }

  async callTool(toolName: string, args: any): Promise<any> {
    const startTime = Date.now();
    const targetPath = path.resolve(args.path);

    // Remove namespace prefix if present (e.g., "filesystem_fs_read" -> "fs_read")
    const baseToolName = toolName.replace(/^filesystem_/, '');

    // Validate path is within allowed directories
    const isAllowed = this.allowedPaths.some((allowed) => {
      const resolvedAllowed = path.resolve(allowed);
      return targetPath.startsWith(resolvedAllowed);
    });

    if (!isAllowed) {
      throw new Error(`Path not in allowed directories: ${targetPath}`);
    }

    try {
      let result;

      switch (baseToolName) {
        case 'read':
          result = await fs.readFile(targetPath, 'utf-8');
          break;

        case 'write':
          await fs.writeFile(targetPath, args.content, 'utf-8');
          result = { success: true, path: targetPath };
          break;

        case 'list':
          const entries = await fs.readdir(targetPath, { withFileTypes: true });
          result = entries.map((entry) => ({
            name: entry.name,
            type: entry.isDirectory() ? 'directory' : 'file',
          }));
          break;

        default:
          throw new Error(`Unknown tool: ${toolName}`);
      }

      return {
        source: this.name,
        data: result,
        latency: Date.now() - startTime,
        cached: false,
      };
    } catch (error) {
      return {
        source: this.name,
        data: {
          error: error instanceof Error ? error.message : String(error),
        },
        latency: Date.now() - startTime,
        cached: false,
      };
    }
  }

  async healthCheck(): Promise<HealthStatus> {
    const startTime = Date.now();
    try {
      await fs.readdir(this.allowedPaths[0]);
      return {
        backend: this.name,
        status: 'healthy',
        latency: Date.now() - startTime,
        lastCheck: new Date(),
      };
    } catch (error) {
      return {
        backend: this.name,
        status: 'degraded',
        lastCheck: new Date(),
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  async cleanup(): Promise<void> {
    this.tools.clear();
  }
}
