# Ultimate MCP Router

> **The first dedicated MCP router in the ecosystem** 🚀

A lightweight, zero-bloat MCP (Model Context Protocol) router that aggregates multiple MCP servers into a unified interface. Built after comprehensive research showing **no dedicated MCP router projects exist**.

## ✨ Features

- **Zero Bloat**: Only 1 production dependency (`@modelcontextprotocol/sdk`)
- **Unified Interface**: Single MCP server routing to multiple backends
- **Curated Excellence**: Research-backed selection of best-in-class MCPs
- **Smart Caching**: Optional response caching with TTL
- **Health Monitoring**: Automatic health checks (30s intervals)
- **Built-in Adapters**: Native git and filesystem operations (0 deps)
- **Prefix Routing**: Tools namespaced by backend (`web_search_*`, `git_*`)

## Installation

```bash
npm install -g ultimatemcp
```

## Quick Start

```bash
# Start with default configuration
ultimatemcp

# Start with custom config
ultimatemcp ./my-config.json
```

## Configuration

Create an `ultimatemcp.config.json` file:

```json
{
  "backends": {
    "web_search": {
      "enabled": true,
      "type": "stdio",
      "executable": "npx",
      "args": ["-y", "@modelcontextprotocol/server-web-search"]
    },
    "filesystem": {
      "enabled": true,
      "type": "stdio",
      "executable": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/allowed/path"]
    },
    "git": {
      "enabled": true,
      "type": "builtin"
    }
  },
  "cache": {
    "enabled": true,
    "ttl": 300
  }
}
```

## Claude Desktop Integration

Add to your Claude Desktop MCP config:

```json
{
  "mcpServers": {
    "ultimatemcp": {
      "command": "ultimatemcp",
      "args": ["./path/to/config.json"]
    }
  }
}
```

## Available Tools

Tools are namespaced by backend:

- `snf_*` - Web search + content fetching (via snf-mcp)
- `filesystem_*` - File system operations
- `git_*` - Git repository operations (built-in)
- `kindly_*` - Advanced web search + GitHub (optional)
- `kubernetes_*` - K8s management (optional)
- `prisma_*` - Database operations (optional)
- `playwright_*` - Browser automation (optional)
- `docker_*` - Docker management (optional)

## Architecture

Based on comprehensive research (3 agents, 988s), this router fills a critical gap:

```
┌─────────────────────────────────────────────────────────────┐
│                     Claude Desktop / Client                  │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                  Ultimate MCP Router Server                  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │            Router Core (1 prod dep only)              │  │
│  │  - Tool Registry (auto-discovery)                     │  │
│  │  - Request Router (prefix-based)                      │  │
│  │  - Response Aggregator (unified format)               │  │
│  │  - Health Monitor (30s checks)                        │  │
│  │  - Cache Layer (optional TTL)                         │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                               │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │   Web    │  │  Files   │  │   Git    │  │  K8s     │   │
│  │ Search   │  │  System  │  │  Actions │  │  Mgmt    │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
└───────┼─────────────┼─────────────┼─────────────┼──────────┘
        │             │             │             │
        ▼             ▼             ▼             ▼
    [snf-mcp]   [filesystem]   [builtin]   [kubernetes]
      light        light         zero         medium
```

See [CURATED_MCPs.md](CURATED_MCPs.md) for research-backed server selection.

## Curated MCP Backends

### Essential (Zero-Bloat: ⭐⭐⭐⭐⭐)
- **snf-mcp** - Web search + content fetching (1 dep)
- **filesystem-mcp-server** - Secure file ops (1 dep)
- **git** - Built-in adapter (0 deps)

### Advanced (Optional)
- **kindly-web-search** - Multi-provider + GitHub
- **kubernetes** - Complete K8s management
- **prisma** - Database operations
- **playwright** - Browser automation
- **docker** - Container management

See [CURATED_MCPs.md](CURATED_MCPs.md) for detailed analysis.

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Run tests (8/8 passing)
npm test

# Run in development
npm run dev

# Lint
npm run lint
```

## Research

Built with insights from 3 parallel research agents (988s total):
- dietmcp lightweight patterns
- MCP router implementations (none exist!)
- Curated MCP servers (9 best-in-class)

See [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md) for complete findings.

## License

MIT
