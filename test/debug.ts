/**
 * Simple test to check raw responses
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const routerPath = path.join(__dirname, '..', 'dist', 'cli.js');
  const configPath = path.join(__dirname, 'test-config.json');

  const transport = new StdioClientTransport({
    command: 'node',
    args: [routerPath, configPath],
  });

  const client = new Client(
    {
      name: 'test-client',
      version: '1.0.0',
    },
    {
      capabilities: {},
    },
  );

  try {
    await client.connect(transport);

    // Test git_status
    console.error('\n=== Testing git_git_status ===');
    const response = await client.callTool({
      name: 'git_git_status',
      arguments: {
        path: process.cwd(),
      },
    });

    console.error('Response keys:', Object.keys(response));
    console.error('Content length:', response.content?.length);
    console.error('First content item:', JSON.stringify(response.content?.[0], null, 2));

    // Test fs_list
    console.error('\n=== Testing filesystem_fs_list ===');
    const fsResponse = await client.callTool({
      name: 'filesystem_fs_list',
      arguments: {
        path: process.cwd(),
      },
    });

    console.error('Response keys:', Object.keys(fsResponse));
    console.error('First content item:', JSON.stringify(fsResponse.content?.[0], null, 2));

  } finally {
    await client.close();
  }
}

main().catch(console.error);
