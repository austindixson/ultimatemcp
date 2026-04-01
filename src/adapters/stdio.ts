/**
 * stdio transport adapter for external MCP servers
 */

import { spawn, ChildProcess } from 'child_process';
import { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { IBackendAdapter, HealthStatus } from '../types.js';

export class StdioAdapter implements IBackendAdapter {
  name: string;
  private executable: string;
  private args: string[];
  private env?: Record<string, string>;
  private process?: ChildProcess;
  private tools: Map<string, Tool> = new Map();

  constructor(
    name: string,
    executable: string,
    args: string[],
    env?: Record<string, string>,
  ) {
    this.name = name;
    this.executable = executable;
    this.args = args;
    this.env = env;
  }

  async initialize(): Promise<void> {
    // Start the MCP server process
    const env = { ...process.env, ...this.env };
    this.process = spawn(this.executable, this.args, {
      env,
      stdio: ['pipe', 'pipe', 'inherit'],
    });

    // Track process exit for fast-fail
    const processExit = new Promise<never>((_, reject) => {
      this.process!.once('exit', (code) => {
        reject(new Error(`${this.name} process exited with code ${code}`));
      });
    });

    this.process.on('error', (error) => {
      console.error(`${this.name} process error:`, error);
    });

    // Race between initialize and process exit
    try {
      await Promise.race([
        processExit,
        this.initializeWithTimeout(2000), // 2s timeout for init
      ]);
    } catch (error) {
      // Clean up failed process
      if (this.process && !this.process.killed) {
        this.process.kill();
      }
      throw error;
    }

    // Discover available tools
    await Promise.race([
      processExit,
      this.discoverToolsWithTimeout(1000), // 1s for tool discovery
    ]);
  }

  private async initializeWithTimeout(timeoutMs: number): Promise<void> {
    await this.sendRequest(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: {
            name: 'ultimatemcp',
            version: '1.0.0',
          },
        },
      },
      timeoutMs,
    );
  }

  private async discoverToolsWithTimeout(timeoutMs: number): Promise<Tool[]> {
    return await this.sendRequest(
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/list',
      },
      timeoutMs,
    ).then((response) => {
      if (response?.result && Array.isArray(response.result.tools)) {
        for (const tool of response.result.tools) {
          const namespacedName = `${this.name}_${tool.name}`;
          this.tools.set(namespacedName, tool);
        }
        return response.result.tools;
      }
      return [];
    });
  }

  async discoverTools(): Promise<Tool[]> {
    const response = await this.sendRequest({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list',
    });

    if (response && response.result && Array.isArray(response.result.tools)) {
      for (const tool of response.result.tools) {
        // Namespace tools with backend name
        const namespacedName = `${this.name}_${tool.name}`;
        this.tools.set(namespacedName, tool);
      }
      return response.result.tools;
    }

    return [];
  }

  async callTool(toolName: string, args: any): Promise<any> {
    const startTime = Date.now();

    // Remove namespace prefix for the backend
    const baseToolName = toolName.replace(`${this.name}_`, '');

    // Check if process is still alive
    if (!this.process || this.process.killed) {
      throw new Error(`${this.name} backend is not running`);
    }

    const response = await this.sendRequest(
      {
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: baseToolName,
          arguments: args,
        },
      },
      10000, // 10s timeout for tool calls (reasonable for slow operations)
    );

    const latency = Date.now() - startTime;

    if (response && response.result) {
      return {
        source: this.name,
        data: response.result,
        latency,
        cached: false,
      };
    }

    throw new Error(`Tool call failed: ${toolName}`);
  }

  async healthCheck(): Promise<HealthStatus> {
    if (!this.process || this.process.killed) {
      return {
        backend: this.name,
        status: 'down',
        lastCheck: new Date(),
        error: 'Process not running',
      };
    }

    try {
      const startTime = Date.now();
      await this.sendRequest({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'ping',
      });
      const latency = Date.now() - startTime;

      return {
        backend: this.name,
        status: latency > 1000 ? 'degraded' : 'healthy',
        latency,
        lastCheck: new Date(),
      };
    } catch (error) {
      return {
        backend: this.name,
        status: 'down',
        lastCheck: new Date(),
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  async cleanup(): Promise<void> {
    if (this.process && !this.process.killed) {
      this.process.kill();
    }
    this.tools.clear();
  }

  private sendRequest(request: any, timeoutMs: number = 5000): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.process || !this.process.stdin || !this.process.stdout) {
        reject(new Error('Process not initialized'));
        return;
      }

      const requestId = request.id;
      const proc = this.process; // Capture reference for closure
      const stdin = proc.stdin;
      const stdout = proc.stdout;

      // Set up response handler with readline for proper JSON-RPC handling
      let responseText = '';
      const stdoutHandler = (chunk: Buffer) => {
        responseText += chunk.toString();

        // Try to parse complete JSON objects
        const lines = responseText.split('\n');
        for (const line of lines) {
          if (line.trim()) {
            try {
              const response = JSON.parse(line);
              if (response.id === requestId) {
                // Found our response
                if (stdout) {
                  stdout.off('data', stdoutHandler);
                }
                if (response.error) {
                  reject(new Error(response.error.message));
                } else {
                  resolve(response);
                }
                return;
              }
            } catch {
              // Incomplete JSON, continue accumulating
            }
          }
        }
      };

      if (stdout) {
        stdout.on('data', stdoutHandler);
      }

      // Send request
      if (stdin) {
        stdin.write(JSON.stringify(request) + '\n');
      }

      // Timeout
      setTimeout(() => {
        if (stdout) {
          stdout.off('data', stdoutHandler);
        }
        reject(new Error('Request timeout'));
      }, timeoutMs);
    });
  }

  getToolNames(): string[] {
    return Array.from(this.tools.keys());
  }
}
