#!/usr/bin/env node
/**
 * CLI entry point for Ultimate MCP Router
 */

import { MCPRouter } from './router.js';

async function main() {
  const router = new MCPRouter();

  // Handle shutdown gracefully
  process.on('SIGINT', async () => {
    console.error('\n[ultimatemcp] Received SIGINT, shutting down...');
    await router.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.error('\n[ultimatemcp] Received SIGTERM, shutting down...');
    await router.stop();
    process.exit(0);
  });

  // Get config path from command line if provided
  const configPath = process.argv[2];

  try {
    await router.initialize(configPath);
    await router.start();
  } catch (error) {
    console.error('[ultimatemcp] Fatal error:', error);
    process.exit(1);
  }
}

main();
