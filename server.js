import express from "express";
import fetch from "node-fetch";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";

// Shared secret check
const app = express();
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
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await r.text());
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
    const data = await openai("chat/completions", args);
    return { content: [{ type: "text", text: JSON.stringify(data) }] };
  },
});

server.registerTool("openai.embeddings.create", {
  description: "Call OpenAI embeddings using my API key",
  inputSchema: {
    type: "object",
    properties: {
      model: { type: "string" },
      input: {},
    },
    required: ["model", "input"],
  },
  execute: async (args) => {
    const data = await openai("embeddings", args);
    return { content: [{ type: "text", text: JSON.stringify(data) }] };
  },
});

// Hook SSE transport to Express
await server.connect(new SSEServerTransport({ app, endpoint: "/sse" }));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Gateway listening on port ${port}`));
