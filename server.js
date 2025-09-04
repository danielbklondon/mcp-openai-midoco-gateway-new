import express from "express";
import fetch from "node-fetch";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";

// Use a constant for the OpenAI API key instead of environment variable
const OPENAI_API_KEY = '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';

const app = express();

// Optional shared-secret check
const SHARED_SECRET = process.env.SHARED_SECRET || "";
app.use((req, res, next) => {
  if (SHARED_SECRET && req.get("x-shared-secret") !== SHARED_SECRET) {
    return res.status(401).send("Unauthorized");
  }
  next();
});

// Helper to call OpenAI REST endpoints
async function openai(path, body) {
  const r = await fetch(`https://api.openai.com/v1/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`OpenAI API error ${r.status} ${await r.text()}`);
  return await r.json();
}

// Create the MCP server and register tools
const server = new McpServer(
  { name: "mcp-openai-midoco-gateway", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.registerTool("openai.chat_completions.create", {
  description: "Call OpenAI chat completions using my API key",
  inputSchema: {
    type: "object",
    properties: {
      model: { type: "string" },
      messages: { type: "array" },
    },
    required: ["model", "messages"],
  },
  execute: async (args) => {
    const data = await openai("chat/completions", {
      model: args.model,
      messages: args.messages,
    });
    return { content: [{ type: "text", text: JSON.stringify(data) }] };
  },
});

server.registerTool("openai.embeddings.create", {
  description: "Create embeddings using my API key",
  inputSchema: {
    type: "object",
    properties: {
      model: { type: "string" },
      input: {},
    },
    required: ["model", "input"],
  },
  execute: async (args) => {
    const data = await openai("embeddings", {
      model: args.model,
      input: args.input,
    });
    return { content: [{ type: "text", text: JSON.stringify(data) }] };
  },
});

// Hook SSE transport
await server.connect(new SSEServerTransport({ app, endpoint: "/sse" }));

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
