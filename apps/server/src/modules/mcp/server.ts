import { myGroups } from "../groups/service.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { recall } from "../profiles/memory.js";
import { tasteMemory, city, diet, allergen } from "@craveos/contracts";
import type { Pool } from "pg";

import { readProfile } from "../profiles/service.js";

import { audited, registerCommerceTools, type GenieAuthority } from "./commerce.js";
import type { Settings } from "../policies/commerce.js";
import { centers } from "../catalogue/locations.js";
export function createTools(
  pool: Pool,
  userId: string,
  settings: Settings,
  bearerHash?: Buffer,
  genie?: GenieAuthority,
) {
  const server = new McpServer({ name: "craveos", version: "0.3.0" });
  for (const name of ["get_user_preferences", "get_profile"])
    server.registerTool(
      name,
      {
        inputSchema: z.strictObject({}),
        outputSchema: z.object({
          city,
          diet,
          allergens: z.array(allergen),
          budget: z.int().nullable(),
          location: z.object({
            source: z.literal("city_centroid"),
            lat: z.number(),
            lng: z.number(),
          }),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
        description:
          "Read your dietary preferences and approximate city location. Coordinates are not a delivery address.",
      },
      () =>
        audited(pool, userId, async () => {
          const current = await readProfile(pool, userId);
          const [lat, lng] = centers[current.city];
          const data = {
            city: current.city,
            diet: current.diet,
            budget: current.budget,
            allergens: current.allergens,
            location: { source: "city_centroid", lat, lng },
          };
          return data;
        }),
    );
  if (genie)
    server.registerTool(
      "list_my_groups",
      {
        description: "List my group IDs in most recent creation order.",
        inputSchema: z.strictObject({}),
        outputSchema: z.object({ items: z.array(z.uuid()) }),
        annotations: { readOnlyHint: true },
      },
      () =>
        audited(pool, userId, async () => ({
          items: (await myGroups(pool, userId)).map((g) => g.id),
        })),
    );
  if (genie)
    server.registerTool(
      "recall_preferences",
      {
        description: "Read soft ordering preferences for this signed-in diner.",
        inputSchema: z.strictObject({}),
        outputSchema: tasteMemory,
        annotations: { readOnlyHint: true },
      },
      () => audited(pool, userId, async () => recall(pool, userId)),
    );
  registerCommerceTools(server, pool, userId, settings, bearerHash, genie);
  return server;
}
