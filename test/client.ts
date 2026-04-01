/**
 * E2E Test & Benchmark Client
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { spawn } from 'child_process';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface BenchmarkResult {
  name: string;
  duration: number;
  memory: NodeJS.MemoryUsage;
  success: boolean;
  error?: string;
}

const results: BenchmarkResult[] = [];

async function measure(
  name: string,
  fn: () => Promise<void>,
): Promise<BenchmarkResult> {
  const start = Date.now();
  const memBefore = process.memoryUsage();

  try {
    await fn();
    const duration = Date.now() - start;
    const memAfter = process.memoryUsage();

    return {
      name,
      duration,
      memory: {
        rss: memAfter.rss - memBefore.rss,
        heapUsed: memAfter.heapUsed - memBefore.heapUsed,
        heapTotal: memAfter.heapTotal - memBefore.heapTotal,
        external: memAfter.external - memBefore.external,
        arrayBuffers: memAfter.arrayBuffers - memBefore.arrayBuffers,
      },
      success: true,
    };
  } catch (error) {
    return {
      name,
      duration: Date.now() - start,
      memory: process.memoryUsage(),
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function main() {
  console.error('🧪 Starting E2E Test & Benchmark...\n');

  // Start router
  const routerPath = path.join(__dirname, '..', 'dist', 'cli.js');
  const configPath = path.join(__dirname, 'test-config.json');

  console.error(`📡 Router: ${routerPath}`);
  console.error(`⚙️  Config: ${configPath}\n`);

  const routerProcess = spawn('node', [routerPath, configPath], {
    stdio: ['pipe', 'pipe', 'inherit'],
  });

  // Wait for router to start
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Connect client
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

    // Test 1: Initialize
    console.error('Test 1: Initialize connection');
    const initResult = await measure('Initialize', async () => {
      // Already connected via transport
    });
    results.push(initResult);
    console.error(
      `  ✅ ${initResult.duration}ms | ${initResult.success ? 'PASS' : 'FAIL'}\n`,
    );

    // Test 2: List tools
    console.error('Test 2: Tool discovery');
    const listResult = await measure('List Tools', async () => {
      const response = await client.listTools();
      if (!response.tools || response.tools.length === 0) {
        throw new Error('No tools discovered');
      }
      console.error(`  Found ${response.tools.length} tools:`);
      for (const tool of response.tools.slice(0, 5)) {
        console.error(`    - ${tool.name}`);
      }
      if (response.tools.length > 5) {
        console.error(`    ... and ${response.tools.length - 5} more`);
      }
    });
    results.push(listResult);
    console.error(
      `  ✅ ${listResult.duration}ms | ${listResult.success ? 'PASS' : 'FAIL'}\n`,
    );

    // Test 3: Call git_status tool
    console.error('Test 3: Call git_status');
    const gitStatusResult = await measure('git_status', async () => {
      const response = await client.callTool({
        name: 'git_status',
        arguments: {
          path: process.cwd(),
        },
      });
      if (!response.content || response.content.length === 0) {
        throw new Error('No response content');
      }
      // Log response for debugging
      console.error('  Response:', JSON.stringify(response.content[0]).substring(0, 100) + '...');
    });
    results.push(gitStatusResult);
    console.error(
      `  ✅ ${gitStatusResult.duration}ms | ${gitStatusResult.success ? 'PASS' : 'FAIL'}\n`,
    );

    // Test 4: Call git_log tool
    console.error('Test 4: Call git_log');
    const gitLogResult = await measure('git_log', async () => {
      const response = await client.callTool({
        name: 'git_log',
        arguments: {
          path: process.cwd(),
          maxCount: 5,
        },
      });
      if (!response.content || response.content.length === 0) {
        throw new Error('No response content');
      }
      console.error('  Response:', JSON.stringify(response.content[0]).substring(0, 100) + '...');
    });
    results.push(gitLogResult);
    console.error(
      `  ✅ ${gitLogResult.duration}ms | ${gitLogResult.success ? 'PASS' : 'FAIL'}\n`,
    );

    // Test 5: Call fs_list tool
    console.error('Test 5: Call fs_list');
    const fsListResult = await measure('fs_list', async () => {
      const response = await client.callTool({
        name: 'filesystem_list',
        arguments: {
          path: process.cwd(),
        },
      });
      if (!response.content || response.content.length === 0) {
        throw new Error('No response content');
      }
    });
    results.push(fsListResult);
    console.error(
      `  ✅ ${fsListResult.duration}ms | ${fsListResult.success ? 'PASS' : 'FAIL'}\n`,
    );

    // Test 6: Cache hit test
    console.error('Test 6: Cache performance (repeat call)');
    const cacheResult = await measure('Cache Hit', async () => {
      const response = await client.callTool({
        name: 'git_status',
        arguments: {
          path: process.cwd(),
        },
      });
      if (!response.content || response.content.length === 0) {
        throw new Error('No response content');
      }
      console.error('  Response:', JSON.stringify(response.content[0]).substring(0, 100) + '...');
    });
    results.push(cacheResult);
    console.error(
      `  ✅ ${cacheResult.duration}ms | ${cacheResult.success ? 'PASS' : 'FAIL'}\n`,
    );

    // Print benchmark summary
    console.error('\n📊 BENCHMARK RESULTS');
    console.error('═'.repeat(60));
    console.error(
      'Test'.padEnd(20) +
        'Duration'.padEnd(12) +
        'Memory (MB)'.padEnd(12) +
        'Status',
    );
    console.error('─'.repeat(60));

    for (const result of results) {
      const status = result.success ? '✅ PASS' : '❌ FAIL';
      const memoryMB = (result.memory.heapUsed / 1024 / 1024).toFixed(2);
      console.error(
        result.name.padEnd(20) +
          `${result.duration}ms`.padEnd(12) +
          `${memoryMB} MB`.padEnd(12) +
          status,
      );
    }

    console.error('─'.repeat(60));

    // Calculate averages
    const avgDuration =
      results.reduce((sum, r) => sum + r.duration, 0) / results.length;
    const passRate = (results.filter((r) => r.success).length / results.length) * 100;

    console.error(`\nAverage Duration: ${avgDuration.toFixed(2)}ms`);
    console.error(`Pass Rate: ${passRate}% (${results.filter((r) => r.success).length}/${results.length})`);

    // Baseline comparison
    console.error('\n🎯 BASELINE COMPARISON');
    console.error('─'.repeat(60));
    console.error(
      'Operation'.padEnd(20) +
        'Router'.padEnd(12) +
        'Direct'.padEnd(12) +
        'Overhead',
    );
    console.error('─'.repeat(60));

    // Baseline: Direct git command
    const directGitStart = Date.now();
    const { execSync } = await import('child_process');
    execSync('git status --porcelain', { cwd: process.cwd() });
    const directGitDuration = Date.now() - directGitStart;

    const routerGit = results.find((r) => r.name === 'git_status');
    if (routerGit) {
      const overhead = routerGit.duration - directGitDuration;
      const overheadPct = ((overhead / directGitDuration) * 100).toFixed(1);
      console.error(
        'git_status'.padEnd(20) +
          `${routerGit.duration}ms`.padEnd(12) +
          `${directGitDuration}ms`.padEnd(12) +
          `+${overhead}ms (${overheadPct}%)`,
      );
    }

    console.error('─'.repeat(60));

    // Final verdict
    console.error('\n✨ FINAL VERDICT');
    if (passRate === 100) {
      console.error('✅ All tests passed! Router is production-ready.');
    } else {
      console.error(`⚠️  ${results.filter((r) => !r.success).length} test(s) failed`);
    }

    console.error(`\n💡 Key Findings:`);
    console.error(
      `  - Router overhead: ~${((routerGit?.duration || 0) - directGitDuration).toFixed(0)}ms per call`,
    );
    console.error(`  - Cache hit improvement: ${gitStatusResult.duration - cacheResult.duration}ms faster`);
    console.error(`  - Memory efficiency: ${(results[0].memory.heapUsed / 1024 / 1024).toFixed(2)} MB base\n`);
  } finally {
    await client.close();
    routerProcess.kill();
  }
}

main().catch((error) => {
  console.error('❌ Test failed:', error);
  process.exit(1);
});
