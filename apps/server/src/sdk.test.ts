import { expect, it } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { tool, type LanguageModel } from "ai";
import { betterAuth } from "better-auth";
import { z } from "zod";
it("loads the planned MCP transport, authentication and typed AI SDK interfaces offline", async () => {
  const server = new McpServer({ name: "craveos-compatibility", version: "1.0.0" });
  await server.connect(new StreamableHTTPServerTransport({}));
  await server.close();
  const models: LanguageModel[] = [
    createGoogleGenerativeAI()("compatibility-check"),
    createOpenAICompatible({ baseURL: "https://example.invalid", name: "compatibility" })(
      "compatibility-check",
    ),
  ];
  expect(models).toHaveLength(2);
  const inputSchema = z.object({ text: z.string() });
  expect(tool({ inputSchema }).inputSchema).toBe(inputSchema);
  expect(betterAuth).toBeTypeOf("function");
});
