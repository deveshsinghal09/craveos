import { z } from "zod";
import type { Pool } from "pg";
import type { Route } from "../../commerce.js";
import { cartView, previewInput, previewView } from "@craveos/contracts";
import { actor } from "../authentication/session.js";
import { preview } from "../orders/service.js";
import { reorder } from "../carts/service.js";
import type { Settings } from "../policies/commerce.js";
import { createGroup, mutate } from "./service.js";
const params = z.strictObject({ id: z.uuid() });
const budgetPaise = z.int().positive().max(2147483647).optional();
const repeat = z.strictObject({
  budgetPaise,
  expectedVersion: z.int().nonnegative().optional(),
  replaceCart: z.boolean().optional(),
});
const create = z.strictObject({
  name: z.string().trim().min(1).max(60).optional(),
  restaurantId: z.string().max(64),
  budgetPaise,
});
const join = z.strictObject({ invite: z.string().length(43) });
const item = z.strictObject({
  dishId: z.string().min(1).max(64),
  expectedVersion: z.int().nonnegative().optional(),
  quantity: z.int().min(0).max(99),
});
const state = z.object({ version: z.int(), totalPaise: z.int() });
export function groupRoutes(pool: Pool, secure: boolean, settings: Settings): Route[] {
  return [
    {
      method: "POST",
      path: "/api/orders/:id/reorder",
      summary: "Rebuild a personal cart at current prices",
      params,
      body: repeat,
      response: cartView,
      run: async (req) =>
        reorder(
          pool,
          await actor(pool, req, secure),
          settings,
          params.parse(req.params).id,
          repeat.parse(req.body),
        ),
    },
    {
      method: "POST",
      path: "/api/groups",
      summary: "Start a shared cart",
      body: create,
      response: z.object({ id: z.uuid(), invite: z.string() }),
      run: async (req) => {
        const q = create.parse(req.body);
        return createGroup(
          pool,
          await actor(pool, req, secure),
          settings,
          q.restaurantId,
          q.budgetPaise,
          q.name,
        );
      },
    },
    ...(
      [
        ["join", join],
        ["items", item],
      ] as const
    ).map(
      ([path, body]) =>
        ({
          method: "POST",
          path: "/api/groups/:id/" + path,
          summary: path === "join" ? "Accept invitation" : "Set own dish quantity",
          params,
          body,
          response: state,
          run: async (req) =>
            mutate(
              pool,
              await actor(pool, req, secure),
              settings,
              params.parse(req.params).id,
              body.parse(req.body),
            ),
        }) satisfies Route,
    ),
    {
      method: "POST",
      path: "/api/groups/:id/preview",
      summary: "Review the entire basket as owner",
      params,
      body: previewInput,
      response: previewView,
      run: async (req) =>
        preview(
          pool,
          await actor(pool, req, secure),
          settings,
          previewInput.parse(req.body),
          { channel: "session" },
          params.parse(req.params).id,
        ),
    },
  ];
}
