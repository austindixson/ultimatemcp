# Ultimate MCP Router - Architecture

## Design Principles

1. **Zero Bloat** - Only essential dependencies, minimal overhead
2. **Lightweight** - Fast startup, low memory footprint
3. **Unified Interface** - Single MCP server that routes to multiple backends
4. **dietmcp Patterns** - Direct tool execution, no persistent connections
5. **Curated Excellence** - Only best-in-class MCPs included

## Component Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Claude Desktop / Client                  │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                  Ultimate MCP Router Server                  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │            Router Core (TypeScript/Node)              │  │
│  │  - Tool Registry                                      │  │
│  │  - Request Router                                     │  │
│  │  - Response Aggregator                                │  │
│  │  - Health Monitor                                     │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                               │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │   Web    │  │  Files   │  │   Git    │  │  Images  │   │
│  │ Search   │  │  System  │  │  Actions │  │ Analysis │   │
│  │ Adapter  │  │ Adapter  │  │ Adapter  │  │ Adapter  │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
│       │             │             │             │          │
└───────┼─────────────┼─────────────┼─────────────┼──────────┘
        │             │             │             │
        ▼             ▼             ▼             ▼
┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│ web-search  │ │ filesystem  │ │   git-mcp   │ │ image-mcp   │
│     MCP     │ │     MCP     │ │     MCP     │ │     MCP     │
└─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘
```

## Tool Routing Strategy

### 1. Prefix-Based Routing
Tools are namespaced by their backend MCP:
- `web_search:*` → Web Search MCP
- `fs_*` → Filesystem MCP
- `git_*` → Git MCP
- `img_*` → Image Analysis MCP

### 2. Smart Discovery
```typescript
// Automatic tool discovery from all backends
interface ToolRegistry {
  discover(): Promise<Tool[]>;
  route(toolName: string): Promise<ToolCall>;
  healthCheck(): Promise<HealthStatus>;
}
```

### 3. Unified Response Format
```typescript
interface RouterResponse {
  source: string;          // Which MCP handled it
  data: any;              // The actual response
  latency: number;        // Performance metric
  cached: boolean;        // Cache hit/miss
}
```

## Curated MCP Backends

### Tier 1: Essential (Always Included)
1. **web-search** - `@modelcontextprotocol/server-web-search`
   - Lightweight, no API key required
   - DuckDuckGo integration

2. **filesystem** - `@modelcontextprotocol/server-filesystem`
   - Local file operations
   - Path-based access control

3. **git** - Custom git MCP (lightweight)
   - Status, log, diff operations
   - Uses system git binary

### Tier 2: High Value (Optional)
4. **context7** - Context7 MCP
   - Documentation lookup
   - Code examples

5. **github** - GitHub API MCP
   - Repository queries
   - Issue/PR management

### Tier 3: Specialized (On-Demand)
6. **image-analysis** - Vision MCP
   - OCR capabilities
   - Chart analysis

## Configuration Format

### Zero-Bloat Config (JSON)
```json
{
  "router": {
    "name": "ultimatemcp",
    "version": "1.0.0"
  },
  "backends": {
    "web_search": {
      "enabled": true,
      "executable": "npx",
      "args": ["-y", "@modelcontextprotocol/server-web-search"]
    },
    "filesystem": {
      "enabled": true,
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

## Implementation Stack

### Core (TypeScript)
- **Runtime**: Node.js 20+
- **SDK**: `@modelcontextprotocol/sdk`
- **Dependencies**: Minimal (<10 production deps)

### Adapters
- **stdio transport**: For local MCPs
- **HTTP transport**: For remote MCPs (future)
- **Built-in handlers**: For git, filesystem (direct)

## Data Flow

### Request Lifecycle
```
1. Client sends tool call
   ↓
2. Router receives request
   ↓
3. Parse tool name → determine backend
   ↓
4. Check cache (if enabled)
   ↓
5. Route to backend MCP
   ↓
6. Execute tool (via dietmcp exec pattern)
   ↓
7. Aggregate response
   ↓
8. Return to client with metadata
```

### Health Monitoring
```typescript
interface HealthStatus {
  backend: string;
  status: 'healthy' | 'degraded' | 'down';
  latency: number;
  lastCheck: Date;
}
```

## Zero-Bloat Techniques

1. **Lazy Loading** - MCP backends start on first use
2. **Tree Shaking** - Only imported code is bundled
3. **No Heavy Frameworks** - Vanilla TypeScript/Node
4. **Binary Reuse** - Use system git, python when available
5. **Minimal State** - Stateless routing where possible
6. **Efficient Serialization** - Native JSON, no custom codecs

## Next Steps

1. ✅ Architecture defined
2. ⏳ Implement core router
3. ⏳ Build adapters for curated MCPs
4. ⏳ Add configuration system
5. ⏳ Implement health checks
6. ⏳ Write tests
7. ⏳ Documentation
