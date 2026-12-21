import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Pool } from "pg";
import type { Profile } from "@craveos/contracts";
import { readProfile } from "../profiles/service.js";

// Fixed means of v1 restaurant coordinates, rounded to five decimal places.
const centers: Record<Profile["city"], [number, number]> = {
  Bengaluru: [12.96801, 77.5871],
  Mumbai: [19.05897, 72.87822],
  Delhi: [28.62248, 77.21457],
  Hyderabad: [17.38923, 78.48036],
  Pune: [18.51159, 73.87447],
  Chennai: [13.06893, 80.27467],
};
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
