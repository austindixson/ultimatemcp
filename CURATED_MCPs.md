# Curated MCP Servers - Research Results

Based on comprehensive research, here are the best MCP servers for integration with Ultimate MCP Router:

## Essential Tier (Zero-Bloat Rating: ⭐⭐⭐⭐⭐)

### 1. snf-mcp (Web + Content)
- **Source**: https://github.com/mseri/snf-mcp
- **What**: Web search (DuckDuckGo) + content fetching (HTML/Markdown) + rate limiting
- **Why**: Single server handles both search AND content extraction
- **Weight**: Light (OCaml + Eio runtime)
- **Unique**: Eliminates need for separate search + content servers

### 2. kindly-web-search-mcp-server (Advanced Search)
- **Source**: https://github.com/Shelpuk-AI-Technology-Consulting/kindly-web-search-mcp-server
- **What**: Multi-provider search (Serper, Tavily, SearXNG) + JavaScript rendering + GitHub/StackExchange integration
- **Why**: Intelligent routing + JS-heavy site support + specialized content resolvers
- **Weight**: Medium (Python, requires API keys)
- **Unique**: Single server replaces 3+ separate tools

### 3. filesystem-mcp-server (File Operations)
- **Source**: https://github.com/cyanheads/filesystem-mcp-server
- **What**: Secure, platform-agnostic file system operations with STDIO/HTTP transport
- **Why**: Production-ready with comprehensive security
- **Weight**: Light (TypeScript/Node.js)
- **Unique**: Secure sandboxing + comprehensive operations

### 4. mcp-server-kubernetes (K8s Management)
- **Source**: https://github.com/flux159/mcp-server-kubernetes
- **What**: Complete Kubernetes management (kubectl, Helm, deployments, scaling)
- **Why**: Replaces multiple K8s tools with unified API
- **Weight**: Medium (TypeScript + @kubernetes/client-node)
- **Unique**: Single server replaces kubectl + Helm + utilities

### 5. prisma/mcp (Database Operations)
- **Source**: https://github.com/prisma/mcp
- **What**: Database management, migrations, schema operations, remote connections
- **Why**: Handles entire database lifecycle from local to cloud
- **Weight**: Light (Prisma CLI + npm)
- **Unique**: Complete database workflow in one package

### 6. playwright-mcp (Browser Automation)
- **Source**: https://github.com/microsoft/playwright-mcp
- **What**: Browser automation with structured accessibility snapshots
- **Why**: Lightweight browser interaction without vision models
- **Weight**: Medium (Playwright, Node.js)
- **Unique**: Structured data approach eliminates image processing

### 7. mcp-server-docker (Container Management)
- **Source**: https://github.com/ckreiling/mcp-server-docker
- **What**: Docker container, image, network, and volume management
- **Why**: Containerized development workflow automation
- **Weight**: Light (Python, Docker socket)
- **Unique**: Natural language Docker operations

## Optional Tier (Enterprise/Specialized)

### 8. databrickslabs/mcp (Enterprise Data)
- **Source**: https://github.com/databrickslabs/mcp
- **What**: Databricks data access, Unity Catalog integration
- **Why**: Enterprise data workflow simplification
- **Weight**: Heavy (Databricks SDK, Python)
- **Unique**: Enterprise data access patterns

## Router Architecture Insights

**Key Finding**: No dedicated MCP router projects exist in the ecosystem!

Current approaches:
1. **Monolithic servers** (like modelcontextprotocol/servers "everything" server)
2. **Client-side coordination** (manual multi-server management)

**Our Opportunity**: First dedicated MCP router with:
- Service discovery layer
- Tool namespace management
- Session state coordination
- Intelligent routing
- Unified client interface
- Monitoring and observability

## Zero-Bloat Principles Applied

1. **Consolidation**: Each server handles 2-3 domains (snf-mcp = search + fetch)
2. **Progressive Enhancement**: Core essential, enterprise optional
3. **Efficient Transport**: Multiple transport options (STDIO, HTTP, SSE)
4. **Security First**: Sandboxed filesystem, authentication layers
5. **Minimal Overlap**: Careful curation avoids duplicate functionality

## Integration Recommendations

### Minimum Viable Router (3 servers)
```json
{
  "backends": {
    "snf": {
      "enabled": true,
      "type": "stdio",
      "executable": "snf-mcp",
      "args": []
    },
    "filesystem": {
      "enabled": true,
      "type": "stdio",
      "executable": "npx",
      "args": ["-y", "@cyanheads/filesystem-mcp-server"]
    },
    "git": {
      "enabled": true,
      "type": "builtin"
    }
  }
}
```

### Full-Featured Router (7 servers)
Add to above:
- kindly-web-search (advanced search + GitHub)
- kubernetes (container orchestration)
- prisma (database operations)
- playwright (browser automation)
- docker (container management)

### Enterprise Router (9 servers)
Add to above:
- databricks (enterprise data)
