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
  "search_dishes",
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
        const result = await client
          .callTool({ name, arguments: args }, undefined, { signal, timeout: 4500 })
          .catch((err) => {
            if (!attempt && reads.has(name) && !signal.aborted) return null;
            throw err;
          });
        if (!result) continue;
        if (result.isError) {
          const code = z
            .object({ "craveos.dev/error": z.object({ code: z.string().regex(/^[A-Z_]+$/) }) })
            .safeParse(result._meta);
          reject(code.success ? code.data["craveos.dev/error"].code : "TOOL_REJECTED");
        }
        return schema.parse(result.structuredContent);
      }
    };
    return { call, close, user };
  } catch (e) {
    await close();
    throw e;
  }
}
