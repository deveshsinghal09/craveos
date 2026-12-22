import type { ActivityEvent } from "@craveos/contracts";
export const policyCode = (code: string) =>
  /^(CONSTRAINT_|DIET_|BUDGET_|CONFIRM|STALE_|PRICE_|RESTAURANT_|PROFILE_|INVALID_CONFIRM|EXPIRED_|QUANTITY_|CART_|ALLERGEN_|HIGH_VALUE)/.test(
    code,
  );
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { FastifyRequest } from "fastify";
import type { Pool } from "pg";
import { z } from "zod";
import { actor, cookieName, digest } from "../authentication/session.js";
import { createTools } from "../mcp/server.js";
import type { GenieAuthority } from "../mcp/commerce.js";
import type { Settings } from "../policies/commerce.js";
import { reject } from "../policies/commerce.js";

export type Access = Omit<GenieAuthority, "proof">;
export type Call = <T extends z.ZodType>(
  name: string,
  args: Record<string, unknown>,
  schema: T,
) => Promise<z.output<T>>;
const reads = new Set([
  "view_cart",
  "get_user_preferences",
  "get_order_history",
  "recall_preferences",
  "search_dishes",
  "get_contextual_suggestions",
  "list_my_groups",
  "view_group_order",
  "track_order",
  "list_delivery_locations",
]);
export async function connectGenie(
  pool: Pool,
  settings: Settings,
  req: FastifyRequest,
  secure: boolean,
  conversation: string,
  access: Access,
  signal: AbortSignal,
  event: (tool: string) => void,
  trace: (e: ActivityEvent) => void = () => {},
) {
  const user = await actor(pool, req, secure);
  const proof = digest("genie:" + conversation + ":" + req.cookies[cookieName(secure)]);
  const server = createTools(pool, user, settings, undefined, { ...access, proof });
  const client = new Client({ name: "craveos-genie", version: "1" });
  const [local, remote] = InMemoryTransport.createLinkedPair();
  const close = async () => {
    await Promise.allSettled([client.close(), server.close()]);
  };
  let calls = 0;
  try {
    await server.connect(remote);
    await client.connect(local, { signal, timeout: 3000 });
    const allowed = new Set(
      (await client.listTools({}, { signal, timeout: 3000 })).tools.map((t) => t.name),
    );
    const call: Call = async (name, args, schema) => {
      if (!allowed.has(name)) reject("TOOL_FORBIDDEN");
      for (let attempt = 0; ; attempt++) {
        signal.throwIfAborted();
        if (++calls > 18) reject("TOOL_LIMIT");
        if ((await actor(pool, req, secure)) !== user) reject("SESSION_CHANGED");
        signal.throwIfAborted();
        event(name);
        const started = performance.now();
        const safe: Record<string, number> = {};
        for (const k of [
          "quantity",
          "limit",
          "page",
          "minSpice",
          "maxSpice",
          "maxEtaMinutes",
          "budgetPaise",
          "maxPricePaise",
        ])
          if (typeof args[k] === "number") safe[k] = args[k];
        function emit(status: ActivityEvent["status"], summary: string) {
          trace({
            type: "activity",
            call: calls,
            name,
            status,
            summary,
            args: safe,
            durationMs: Math.round(performance.now() - started),
          });
        }
        emit("tool_started", "Calling MCP");
        try {
          const result = await client
            .callTool({ name, arguments: args }, undefined, { signal, timeout: 4500 })
            .catch((err) => {
              if (!attempt && reads.has(name) && !signal.aborted) return null;
              throw err;
            });
          if (!result) {
            emit("tool_failed", "Read interrupted, retrying");
            continue;
          }
          if (result.isError) {
            const code = z
              .object({ "craveos.dev/error": z.object({ code: z.string().regex(/^[A-Z_]+$/) }) })
              .safeParse(result._meta);
            reject(code.success ? code.data["craveos.dev/error"].code : "TOOL_REJECTED");
          }
          const data = schema.parse(result.structuredContent);
          const payload = z
            .object({ totalPaise: z.number().optional(), items: z.array(z.unknown()).optional() })
            .safeParse(data).data;
          const total =
            typeof payload?.totalPaise === "number"
              ? "Total ₹" + (payload.totalPaise / 100).toFixed(2)
              : undefined;
          emit(
            "tool_completed",
            total ??
              (Array.isArray(payload?.items)
                ? payload.items.length + " results"
                : "Response validated"),
          );
          if (
            [
              "add_to_cart",
              "remove_from_cart",
              "replace_cart_item",
              "update_cart_item",
              "change_cart_budget",
            ].includes(name)
          )
            emit("cart_updated", total ?? "Cart changed");
          if (name === "preview_order") emit("confirmation_required", "Review before placing");
          if (name === "place_order") {
            emit("order_placed", "Simulated delivery");
            emit("cart_updated", "Checkout completed");
          }
          return data;
        } catch (err) {
          const code = (err as { publicCode?: string })?.publicCode;
          emit("tool_failed", code ?? "No validated response");
          if (code && policyCode(code)) emit("policy_rejected", code);
          throw err;
        }
      }
    };
    return { call, close, user };
  } catch (e) {
    await close();
    throw e;
  }
}
