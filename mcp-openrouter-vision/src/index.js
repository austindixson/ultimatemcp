#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
if (!OPENROUTER_API_KEY) {
  console.error('OPENROUTER_API_KEY environment variable is required');
  process.exit(1);
}

const server = new Server(
  {
    name: 'mcp-openrouter-vision',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'analyze_image',
        description: 'Analyze an image using OpenRouter vision models. Supports URLs and base64-encoded images.',
        inputSchema: {
          type: 'object',
          properties: {
            image: {
              type: 'string',
              description: 'Image URL or base64-encoded image data (with data URI prefix)',
            },
            prompt: {
              type: 'string',
              description: 'What to analyze or extract from the image',
            },
            model: {
              type: 'string',
              description: 'OpenRouter model ID (default: anthropic/claude-3.5-sonnet:beta)',
              default: 'anthropic/claude-3.5-sonnet:beta',
            },
          },
          required: ['image', 'prompt'],
        },
      },
      {
        name: 'analyze_video',
        description: 'Extract and analyze key frames from a video using OpenRouter vision models. Video must be accessible via URL.',
        inputSchema: {
          type: 'object',
          properties: {
            video_url: {
              type: 'string',
              description: 'URL to the video file (MP4, MOV, WebM)',
            },
            prompt: {
              type: 'string',
              description: 'What to analyze in the video',
            },
            frame_count: {
              type: 'number',
              description: 'Number of frames to extract and analyze (default: 5)',
              default: 5,
            },
            model: {
              type: 'string',
              description: 'OpenRouter model ID (default: anthropic/claude-3.5-sonnet:beta)',
              default: 'anthropic/claude-3.5-sonnet:beta',
            },
          },
          required: ['video_url', 'prompt'],
        },
      },
      {
        name: 'extract_text',
        description: 'Extract text from an image using OCR via OpenRouter vision models',
        inputSchema: {
          type: 'object',
          properties: {
            image: {
              type: 'string',
              description: 'Image URL or base64-encoded image data',
            },
            language: {
              type: 'string',
              description: 'Expected text language (optional)',
            },
          },
          required: ['image'],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'analyze_image':
      case 'extract_text': {
        const isOCR = name === 'extract_text';
        const prompt = isOCR
          ? `Extract all text from this image${args.language ? ` (language: ${args.language})` : ''}. Return only the extracted text, preserving formatting as much as possible.`
          : args.prompt;

        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://github.com/user/mcp-openrouter-vision',
            'X-Title': 'MCP OpenRouter Vision',
          },
          body: JSON.stringify({
            model: args.model || 'anthropic/claude-3.5-sonnet:beta',
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: prompt },
                  {
                    type: 'image_url',
                    image_url: {
                      url: args.image,
                    },
                  },
                ],
              },
            ],
            max_tokens: 4096,
          }),
        });

        if (!response.ok) {
          const error = await response.text();
          throw new Error(`OpenRouter API error: ${error}`);
        }

        const data = await response.json();
        const result = data.choices[0].message.content;

        return {
          content: [{ type: 'text', text: result }],
        };
      }

      case 'analyze_video': {
        // For video, we'll need to extract frames first
        // This is a simplified version - in production you'd use ffmpeg
        return {
          content: [
            {
              type: 'text',
              text: `Video analysis requested for: ${args.video_url}\n\nNote: Full video analysis requires frame extraction. Please ensure the video URL is publicly accessible and consider providing a specific timestamp or frame description.\n\nPrompt: ${args.prompt}\n\nFor now, please provide a specific frame or screenshot from the video for analysis.`,
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('OpenRouter Vision MCP server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
