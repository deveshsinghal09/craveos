import { product } from "./product.js";
import { principals } from "./modules/authentication/session.js";
import { genieRoutes } from "./modules/agent/routes.js";
import type { ModelConfig } from "./modules/agent/intent.js";
import { commerceRoutes } from "./commerce.js";
import type { Settings } from "./modules/policies/commerce.js";
import { ownerRoutes } from "./modules/authentication/ownership.js";
import { mcpRoutes } from "./modules/mcp/routes.js";
import { profileRoutes } from "./modules/profiles/routes.js";
import type { FastifyInstance } from "fastify";
import rateLimit from "@fastify/rate-limit";
import cookie from "@fastify/cookie";
import { ZodError } from "zod";
import type { Pool } from "pg";
import { authRoutes } from "./modules/authentication/routes.js";

export function registerApi(
  app: FastifyInstance,
  pool: Pool,
  origin: string,
  settings: Settings,
  model: ModelConfig = {},
) {
  const secure = origin.startsWith("https://");
  app.register(cookie);
  app.register(rateLimit, { global: true, max: 300, timeWindow: 60000 });
  app.setErrorHandler(async (error, req, reply) => {
    const status =
      error instanceof ZodError ? 400 : ((error as { statusCode?: number }).statusCode ?? 500);
    const user = principals.get(req);
    if (user && status >= 400 && status < 500 && status !== 429) {
      await pool
        .query(
          "INSERT INTO audit_events(user_id,action,outcome,reason) VALUES($1,$2,'blocked',$3)",
          [
            user,
            req.method + " " + req.routeOptions.url,
            (error as { publicCode?: string }).publicCode ?? "HTTP_" + status,
          ],
        )
        .catch(() => req.log.error("Audit write failed"));
    }
    if (status >= 500) req.log.error("Internal API failure");
    return reply.status(status).send({
      error: {
        code:
          (error as { publicCode?: string }).publicCode ??
          (
            {
              400: "INVALID_INPUT",
              401: "UNAUTHORIZED",
              403: "FORBIDDEN",
              404: "NOT_FOUND",
              409: "CONFLICT",
              429: "RATE_LIMITED",
            } as Record<number, string>
          )[status] ??
          "REQUEST_FAILED",
        status,
      },
    });
  });
  app.addHook("onRequest", async (req, reply) => {
    reply
      .header("Cache-Control", "no-store")
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
      .header("Vary", "Origin");
    if (req.headers.origin !== undefined && req.headers.origin !== origin)
      return reply.code(403).send({ error: { code: "INVALID_ORIGIN", status: 403 } });
    if (req.headers.origin === origin) {
      reply
        .header("Access-Control-Allow-Origin", origin)
        .header("Access-Control-Allow-Credentials", "true");
      if (req.method === "OPTIONS")
        return reply
          .header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE")
          .header(
            "Access-Control-Allow-Headers",
            "Content-Type, X-CraveOS, Authorization, MCP-Session-Id, MCP-Protocol-Version",
          )
          .code(204)
          .send();
    }
    if (
      req.method === "GET" ||
      req.url.split("?")[0] === "/api/eval/token" ||
      req.url.split("?")[0] === "/mcp"
    )
      return;
    if (req.headers.origin !== origin || req.headers["x-craveos"] !== "1")
      return reply.code(403).send({ error: { code: "INVALID_ORIGIN", status: 403 } });
  });
  app.register(async (api) => {
    product(api, pool, secure, settings);
    commerceRoutes(api, pool, secure, settings);
    genieRoutes(api, pool, secure, settings, model);
    authRoutes(api, pool, secure, origin);
    ownerRoutes(api, pool, secure);
    profileRoutes(api, pool, secure);
    mcpRoutes(api, pool, origin, settings);
  });
}
