import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Pool } from "pg";

import { readProfile } from "../profiles/service.js";

import { centers } from "../catalogue/locations.js";
export function createTools(pool: Pool, userId: string) {
  const server = new McpServer({ name: "craveos", version: "0.2.0" });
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
  return server;
}
