import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Pool } from "pg";
import { z } from "zod";
import {
  cartView,
  addItem,
  paging,
  orderPage,
  searchQuery,
  dishesPage,
  line,
} from "@craveos/contracts";
import { cart } from "../carts/service.js";
import { history } from "../orders/service.js";
import { createGroup, viewGroup } from "../groups/service.js";
import { search } from "../catalogue/search.js";
import type { Settings } from "../policies/commerce.js";

const read = { readOnlyHint: true, openWorldHint: false };
const edit = { destructiveHint: true, openWorldHint: false };
const { dishId, expectedVersion, budgetPaise } = addItem.shape;
const quantity = addItem.shape.quantity.unwrap();
const item = z.strictObject({ dishId, expectedVersion });
const group = z.strictObject({ groupId: z.uuid() });
const groupView = group.extend({
  name: z.string(),
  blocked: z.boolean(),
  inviteUntil: z.string().nullable(),
  status: z.string().nullable(),
  contributions: z.array(
    z.object({
      member: z.string(),
      mine: z.boolean(),
      dishId: z.string(),
      name: z.string(),
      quantity: z.int(),
    }),
  ),
  feed: z.array(z.object({ member: z.string(), action: z.string(), at: z.string() })),
  restaurantId: z.string(),
  owner: z.boolean(),
  memberCount: z.int(),
  completed: z.boolean(),
  available: z.boolean(),
  version: z.int(),
  totalPaise: z.int(),
  budgetPaise: z.int().nullable(),
  items: z.array(line),
});
type Run = (work: () => Promise<Record<string, unknown>>) => Promise<CallToolResult>;
export function registerExtras(
  server: McpServer,
  pool: Pool,
  user: string,
  settings: Settings,
  result: Run,
  external: boolean,
) {
  server.registerTool(
    "update_cart_item",
    {
      description:
        "Set the absolute quantity of an existing dish. Use expectedVersion to guard against stale updates.",
      inputSchema: item.extend({ quantity }),
      outputSchema: cartView,
      annotations: edit,
    },
    (q) =>
      result(() =>
        cart(pool, user, settings, {
          kind: "change",
          id: q.dishId,
          quantity: q.quantity,
          expectedVersion: q.expectedVersion,
        }),
      ),
  );
  server.registerTool(
    "remove_from_cart",
    {
      description: "Remove one entire dish line from your active cart.",
      inputSchema: item,
      outputSchema: cartView,
      annotations: edit,
    },
    (q) =>
      result(() =>
        cart(pool, user, settings, {
          kind: "remove",
          id: q.dishId,
          expectedVersion: q.expectedVersion,
        }),
      ),
  );
  server.registerTool(
    "replace_cart_item",
    {
      description:
        "Atomically swap dishId for newDishId at the same restaurant. Omit quantity to keep the previous count.",
      inputSchema: item.extend({ newDishId: dishId, quantity: quantity.optional() }),
      outputSchema: cartView,
      annotations: edit,
    },
    (q) =>
      result(() =>
        cart(pool, user, settings, {
          kind: "change",
          id: q.dishId,
          dishId: q.newDishId,
          quantity: q.quantity,
          expectedVersion: q.expectedVersion,
        }),
      ),
  );
  server.registerTool(
    "get_order_history",
    {
      description: "Page through your simulated orders, newest first.",
      inputSchema: paging,
      outputSchema: orderPage,
      annotations: read,
    },
    (q) => result(() => history(pool, user, settings, q)),
  );
  server.registerTool(
    "get_contextual_suggestions",
    {
      description:
        "Find eligible, open dishes that fit the remaining budget. When your cart has items, suggest dishes at its restaurant.",
      inputSchema: searchQuery,
      outputSchema: dishesPage,
      annotations: read,
    },
    (q) =>
      result(async () => {
        const current = await cart(pool, user, settings);
        const cap = current.remainingBudgetPaise;
        if (current.blocked || current.pricesChanged || (cap !== null && cap <= 0))
          return { page: q.page, limit: q.limit, total: 0, items: [] };
        const options = {
          ...q,
          availability: "open" as const,
          ...(cap === null ? {} : { maxPricePaise: Math.min(cap, q.maxPricePaise ?? cap) }),
        };
        return dishesPage.parse(
          await search(pool, options, settings, current.restaurantId ?? undefined, user, true),
        );
      }),
  );
  server.registerTool(
    "view_group_order",
    {
      description:
        "Read a shared cart as a member, without other members' identities or preferences.",
      inputSchema: group,
      outputSchema: groupView,
      annotations: read,
    },
    (q) => result(() => viewGroup(pool, user, q.groupId, settings)),
  );
  if (external)
    server.registerTool(
      "create_group_order",
      {
        description:
          "Start a group basket for one restaurant. Share the private invite only with intended members.",
        inputSchema: z.strictObject({
          name: z.string().trim().min(1).max(60).optional(),
          restaurantId: z.string().regex(/^R\d{3}$/),
          budgetPaise,
        }),
        outputSchema: group.extend({ invite: z.string() }),
        annotations: { destructiveHint: false, idempotentHint: false, openWorldHint: false },
      },
      (q) =>
        result(async () => {
          const { id, invite } = await createGroup(
            pool,
            user,
            settings,
            q.restaurantId,
            q.budgetPaise,
            q.name,
          );
          return { groupId: id, invite };
        }),
    );
}
