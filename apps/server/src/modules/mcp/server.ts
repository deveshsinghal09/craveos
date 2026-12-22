import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Pool } from "pg";

import { readProfile } from "../profiles/service.js";

import { registerCommerceTools } from "./commerce.js";
import type { Settings } from "../policies/commerce.js";
import { centers } from "../catalogue/locations.js";
export function createTools(pool: Pool, userId: string, settings: Settings, external = false) {
  const server = new McpServer({ name: "craveos", version: "0.3.0" });
  server.registerTool(
    "get_profile",
    {
      description:
        "Read your dietary preferences and approximate city location. Coordinates are not a delivery address.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const current = await readProfile(pool, userId);
      const [lat, lng] = centers[current.city];
      const data = { ...current, location: { source: "city_centroid", lat, lng } };
      return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data };
    },
  );
  registerCommerceTools(server, pool, userId, settings, external);
  return server;
}
