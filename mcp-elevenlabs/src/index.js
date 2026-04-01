#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
if (!ELEVENLABS_API_KEY) {
  console.error('ELEVENLABS_API_KEY environment variable is required');
  process.exit(1);
}

const server = new Server(
  {
    name: 'mcp-elevenlabs',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Helper function for ElevenLabs API calls
async function elevenLabsFetch(endpoint, options = {}) {
  const response = await fetch(`https://api.elevenlabs.io${endpoint}`, {
    ...options,
    headers: {
      'xi-api-key': ELEVENLABS_API_KEY,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`ElevenLabs API error: ${error}`);
  }

  return response;
}

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'text_to_speech',
        description: 'Convert text to speech using ElevenLabs TTS',
        inputSchema: {
          type: 'object',
          properties: {
            text: {
              type: 'string',
              description: 'Text to convert to speech',
            },
            voice_id: {
              type: 'string',
              description: 'Voice ID (default: uses default voice or first available)',
              default: '21m00Tcm4TlvDq8ikWAM', // Rachel - popular default
            },
            model_id: {
              type: 'string',
              description: 'Model ID (default: eleven_multilingual_v2)',
              default: 'eleven_multilingual_v2',
            },
            output_path: {
              type: 'string',
              description: 'Optional: Path to save the audio file',
            },
          },
          required: ['text'],
        },
      },
      {
        name: 'list_voices',
        description: 'List all available voices from ElevenLabs',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'get_voice_info',
        description: 'Get detailed information about a specific voice',
        inputSchema: {
          type: 'object',
          properties: {
            voice_id: {
              type: 'string',
              description: 'Voice ID to query',
            },
          },
          required: ['voice_id'],
        },
      },
      {
        name: 'text_to_speech_stream',
        description: 'Convert text to speech with streaming response',
        inputSchema: {
          type: 'object',
          properties: {
            text: {
              type: 'string',
              description: 'Text to convert to speech',
            },
            voice_id: {
              type: 'string',
              description: 'Voice ID (default: Rachel)',
              default: '21m00Tcm4TlvDq8ikWAM',
            },
            model_id: {
              type: 'string',
              description: 'Model ID (default: eleven_multilingual_v2)',
              default: 'eleven_multilingual_v2',
            },
          },
          required: ['text'],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'text_to_speech': {
        const { text, voice_id = '21m00Tcm4TlvDq8ikWAM', model_id = 'eleven_multilingual_v2', output_path } = args;

        const response = await elevenLabsFetch(
          `/v1/text-to-speech/${voice_id}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              text,
              model_id,
              output_format: 'mp3_44100_128',
            }),
          }
        );

        const audioBuffer = await response.arrayBuffer();
        const base64Audio = Buffer.from(audioBuffer).toString('base64');

        let result = {
          content: [
            {
              type: 'text',
              text: `Successfully converted text to speech using voice: ${voice_id}\n\nAudio data (base64): ${base64Audio.substring(0, 100)}... (${base64Audio.length} chars total)`,
            },
            {
              type: 'text',
              text: `Audio size: ${audioBuffer.byteLength} bytes`,
            },
          ],
        };

        if (output_path) {
          const fs = await import('fs');
          fs.writeFileSync(output_path, Buffer.from(audioBuffer));
          result.content.push({
            type: 'text',
            text: `Audio saved to: ${output_path}`,
          });
        }

        return result;
      }

      case 'list_voices': {
        const response = await elevenLabsFetch('/v1/voices');
        const data = await response.json();

        const voices = data.voices.map((v) => ({
          id: v.voice_id,
          name: v.name,
          labels: v.labels,
          category: v.category,
        }));

        return {
          content: [
            {
              type: 'text',
              text: `Available ElevenLabs voices:\n\n${JSON.stringify(voices, null, 2)}`,
            },
          ],
        };
      }

      case 'get_voice_info': {
        const { voice_id } = args;
        const response = await elevenLabsFetch(`/v1/voices/${voice_id}`);
        const data = await response.json();

        return {
          content: [
            {
              type: 'text',
              text: `Voice information:\n\n${JSON.stringify(data, null, 2)}`,
            },
          ],
        };
      }

      case 'text_to_speech_stream': {
        const { text, voice_id = '21m00Tcm4TlvDq8ikWAM', model_id = 'eleven_multilingual_v2' } = args;

        return {
          content: [
            {
              type: 'text',
              text: `Streaming TTS requested for voice: ${voice_id}\n\nText: ${text}\n\nModel: ${model_id}\n\nNote: For streaming audio, use the text_to_speech tool for simpler base64 output, or implement WebSocket streaming in your client.`,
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
  console.error('ElevenLabs MCP server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
