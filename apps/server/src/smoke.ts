import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { z } from "zod";

async function verify() {
  const base = new URL(process.argv[2] ?? "http://127.0.0.1:4000");
  if (base.protocol !== "https:" && base.origin !== "http://127.0.0.1:4000") throw Error();
  const response = await fetch(new URL("/api/eval/token", base), {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ diet: "veg", city: "Bangalore", budget: 500, allergens: ["peanuts"] }),
  });
  if (!response.ok) throw Error();
  const { token } = z.strictObject({ token: z.string().min(32) }).parse(await response.json());
  const client = new Client({ name: "craveos-smoke", version: "1" });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL("/mcp", base), {
        requestInit: { redirect: "error", headers: { Authorization: "Bearer " + token } },
      }),
    );
    const result = await client.callTool({ name: "get_profile", arguments: {} });
    z.object({
      diet: z.literal("veg"),
      budget: z.literal(500),
      city: z.literal("Bengaluru"),
      allergens: z.tuple([z.literal("peanut")]),
    }).parse(result.structuredContent);
    console.log("Token issuance and MCP profile verification passed");
  } finally {
    await client.close();
  }
}
verify().catch(() => {
  console.error("MCP smoke test failed");
  process.exitCode = 1;
});
