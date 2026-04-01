# Custom MCP Servers

Custom Model Context Protocol (MCP) servers built to replace Z.ai dependencies.

## Servers

### 1. OpenRouter Vision (`mcp-openrouter-vision`)
Image and video analysis using OpenRouter's vision models.

**Tools:**
- `analyze_image` - Analyze images with custom prompts
- `extract_text` - OCR text extraction from images
- `analyze_video` - Video frame analysis (basic)

**Setup:**
1. Add your OpenRouter API key to `~/.mcp.json`:
```json
"openrouter-vision": {
  "command": "node",
  "args": ["/Users/ghost/Desktop/ultimatemcp/mcp-openrouter-vision/src/index.js"],
  "env": {
    "OPENROUTER_API_KEY": "your-key-here"
  }
}
```

2. Or set globally in `~/.claude/settings.json`:
```json
"env": {
  "OPENROUTER_API_KEY": "your-key-here"
}
```

### 2. ElevenLabs TTS (`mcp-elevenlabs`)
Text-to-speech using ElevenLabs API.

**Tools:**
- `text_to_speech` - Convert text to speech
- `list_voices` - List available voices
- `get_voice_info` - Get voice details
- `text_to_speech_stream` - Streaming TTS

**Setup:**
ElevenLabs API key is already configured in `~/.claude/settings.json`.

## Official MCP Servers (No Z.ai!)

### Fetch Server
```json
"fetch": {
  "command": "uvx",
  "args": ["mcp-server-fetch"]
}
```
Web content retrieval and conversion.

### Filesystem Server
```json
"filesystem": {
  "command": "npx",
  "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/ghost"]
}
```
File system operations.

### Memory Server
```json
"memory": {
  "command": "npx",
  "args": ["-y", "@modelcontextprotocol/server-memory"]
}
```
Persistent memory across sessions.

### GitHub Server
```json
"github": {
  "command": "npx",
  "args": ["-y", "github-mcp-server"]
}
```
GitHub repository operations.

### Puppeteer Server
```json
"puppeteer": {
  "command": "npx",
  "args": ["-y", "@modelcontextprotocol/server-puppeteer"]
}
```
Browser automation.

### Glazyr Vision Server
```json
"glazyrviz": {
  "url": "https://mcp.glazyr.com/mcp/sse"
}
```
Zero-copy browser perception for AI agents.

### Context7
```json
"context7": {
  "command": "npx",
  "args": ["-y", "@upstash/context7-mcp"]
}
```
Documentation queries.

## Testing

Test your MCP servers:
```bash
claude mcp list
```

## Benefits Over Z.ai

✅ **Open source** - Full control and transparency
✅ **Official servers** - Maintained by Anthropic and community
✅ **Custom vision** - Use your own OpenRouter API key
✅ **Better TTS** - ElevenLabs integration
✅ **No vendor lock-in** - Switch providers anytime
✅ **Local execution** - Run servers locally for privacy

## Notes

- Fetch server requires Python (`uvx` command)
- Puppeteer requires Chromium/Chrome
- Glazyr vision is a hosted service (optional)
- Your API keys are stored locally in settings.json
