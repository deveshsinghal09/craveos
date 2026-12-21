import { ownerRoutes } from "./modules/authentication/ownership.js";
import { mcpRoutes } from "./modules/mcp/routes.js";
import { profileRoutes } from "./modules/profiles/routes.js";
import type { FastifyInstance } from "fastify";
import rateLimit from "@fastify/rate-limit";
import cookie from "@fastify/cookie";
import { ZodError } from "zod";
import type { Pool } from "pg";
import { authRoutes } from "./modules/authentication/routes.js";

export function registerApi(app: FastifyInstance, pool: Pool, origin: string) {
  const secure = origin.startsWith("https://");
  app.register(cookie);
  app.register(rateLimit, { global: false });
  app.setErrorHandler((error, req, reply) => {
    const status =
      error instanceof ZodError ? 400 : ((error as { statusCode?: number }).statusCode ?? 500);
    if (status >= 500) req.log.error("Internal API failure");
    return reply
      .status(status)
      .send({ error: status >= 500 ? "Internal error" : "Request rejected" });
  });
  app.addHook("onRequest", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    if (
      req.method === "GET" ||
      req.url.split("?")[0] === "/api/eval/token" ||
      req.url.split("?")[0] === "/mcp"
    )
      return;
    if (req.headers.origin !== origin || req.headers["x-craveos"] !== "1")
      return reply.code(403).send({ error: "Invalid request origin" });
  });
  app.register(async (api) => {
    authRoutes(api, pool, secure);
    ownerRoutes(api, pool, secure);
    profileRoutes(api, pool, secure);
    mcpRoutes(api, pool, origin);
  });
}
