import { randomUUID } from "node:crypto";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { Readable } from "node:stream";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticateRequest, issueEvaluation } from "./tokens.js";
import { createTools } from "./server.js";
import type { Settings } from "../policies/commerce.js";
import { failure } from "../authentication/session.js";

export function mcpRoutes(app: FastifyInstance, pool: Pool, origin: string, settings: Settings) {
  const sessions = new Map<
    string,
    {
      id: string;
      hash: Buffer;
      server: ReturnType<typeof createTools>;
      transport: WebStandardStreamableHTTPServerTransport;
      last: number;
    }
  >();
  const timer = setInterval(() => {
    for (const [key, state] of sessions)
      if (Date.now() - state.last > 600000) {
        sessions.delete(key);
        void state.server.close();
      }
  }, 60000);
  timer.unref();
  app.addHook("onClose", async () => {
    clearInterval(timer);
    await Promise.all([...sessions.values()].map((s) => s.server.close()));
    sessions.clear();
  });
  app.post(
    "/api/eval/token",
    { bodyLimit: 8192, config: { rateLimit: { max: 120, timeWindow: 60000 } } },
    async (req) => issueEvaluation(pool, req.body),
  );
  app.route({
    method: ["POST", "GET", "DELETE"],
    url: "/mcp",
    bodyLimit: 65536,
    config: { rateLimit: { max: 1200, timeWindow: 60000 } },
    handler: async (req, reply) => {
      if (req.headers.origin && req.headers.origin !== origin) throw failure(403);
      reply.header("WWW-Authenticate", "Bearer");
      const { id, hash } = await authenticateRequest(pool, req.headers.authorization);
      reply.removeHeader("WWW-Authenticate");
      const key = req.headers["mcp-session-id"];
      const state = typeof key === "string" ? sessions.get(key) : undefined;
      if (key !== undefined && (!state || state.id !== id || !state.hash.equals(hash)))
        throw failure(404);
      if (req.method === "DELETE" && state && typeof key === "string") {
        sessions.delete(key);
        await state.server.close();
        return reply.code(204).send();
      }
      if (req.method !== "POST") return reply.header("Allow", "POST, DELETE").code(405).send();
      if (state) state.last = Date.now();
      const form = isInitializeRequest(req.body) && req.body.params?.capabilities?.elicitation;
      if (form && sessions.size >= 256) throw failure(429);
      const server = state?.server ?? createTools(pool, id, settings, hash);
      const transport: WebStandardStreamableHTTPServerTransport =
        state?.transport ??
        new WebStandardStreamableHTTPServerTransport(
          form
            ? {
                sessionIdGenerator: randomUUID,
                onsessioninitialized: (sid) => {
                  sessions.set(sid, { id, hash, server, transport, last: Date.now() });
                },
              }
            : { enableJsonResponse: true },
        );
      const headers = new Headers();
      for (const key of [
        "accept",
        "content-type",
        "mcp-protocol-version",
        "mcp-session-id",
        "mcp-method",
        "mcp-name",
      ]) {
        const value = req.headers[key];
        if (typeof value === "string") headers.set(key, value);
      }
      try {
        if (!state) await server.connect(transport);
        const response = await transport.handleRequest(
          new Request(origin + "/mcp", { method: "POST", headers }),
          { parsedBody: req.body },
        );
        response.headers.forEach((value, key) => reply.header(key, value));
        if (response.body && response.headers.get("content-type")?.includes("text/event-stream")) {
          const reader = response.body.getReader();
          async function* stream() {
            try {
              while (true) {
                const chunk = await reader.read();
                if (chunk.done) return;
                yield chunk.value;
              }
            } finally {
              await reader.cancel();
            }
          }
          return reply.code(response.status).send(Readable.from(stream()));
        }
        return reply.code(response.status).send(await response.text());
      } finally {
        if (!transport.sessionId) await server.close();
      }
    },
  });
}
