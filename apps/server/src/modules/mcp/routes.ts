import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticateBearer, issueEvaluation } from "./tokens.js";
import { createTools } from "./server.js";
import type { Settings } from "../policies/commerce.js";
import { failure } from "../authentication/session.js";

export function mcpRoutes(app: FastifyInstance, pool: Pool, origin: string, settings: Settings) {
  app.post(
    "/api/eval/token",
    { bodyLimit: 8192, config: { rateLimit: { max: 120, timeWindow: 60000 } } },
    async (req) => issueEvaluation(pool, req.body),
  );
  app.post(
    "/mcp",
    { bodyLimit: 65536, config: { rateLimit: { max: 1200, timeWindow: 60000 } } },
    async (req, reply) => {
      if (req.headers.origin && req.headers.origin !== origin) throw failure(403);
      reply.header("WWW-Authenticate", "Bearer");
      const id = await authenticateBearer(pool, req.headers.authorization);
      reply.removeHeader("WWW-Authenticate");
      const server = createTools(pool, id, settings);
      const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
      const headers = new Headers();
      for (const key of [
        "accept",
        "content-type",
        "mcp-protocol-version",
        "mcp-method",
        "mcp-name",
      ]) {
        const value = req.headers[key];
        if (typeof value === "string") headers.set(key, value);
      }
      try {
        await server.connect(transport);
        const response = await transport.handleRequest(
          new Request(origin + "/mcp", { method: "POST", headers }),
          { parsedBody: req.body },
        );
        response.headers.forEach((value, key) => reply.header(key, value));
        return reply.code(response.status).send(await response.text());
      } finally {
        await server.close();
      }
    },
  );
  app.get("/mcp", async (_, reply) => reply.header("Allow", "POST").code(405).send());
}
