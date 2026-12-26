import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { writeFile } from "node:fs/promises";
const base = globalThis.process.argv.includes("--space")
  ? "http://127.0.0.1:7860"
  : "http://127.0.0.1:4000";
const response = await globalThis.fetch(base + "/api/eval/token", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ city: "Bangalore", diet: "veg", budget: 500, allergens: ["peanuts"] }),
});
if (!response.ok) throw Error("Token request failed: " + response.status);
const { token } = await response.json();
const client = new Client({ name: "schema-export", version: "1" });
try {
  await client.connect(
    new StreamableHTTPClientTransport(new globalThis.URL(base + "/mcp"), {
      requestInit: { headers: { Authorization: "Bearer " + token } },
    }),
  );
  const { tools } = await client.listTools();
  if (tools.some((t) => !t.inputSchema || !t.outputSchema)) throw Error("Missing schema");
  await writeFile(
    new globalThis.URL("../../docs/MCP_TOOLS.json", import.meta.url),
    JSON.stringify(tools, null, 2) + "\n",
  );
} finally {
  await client.close();
}
