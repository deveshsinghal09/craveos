import type { Route } from "../../commerce.js";
import type { Pool } from "pg";
import type { Settings } from "../policies/commerce.js";
import { actor } from "../authentication/session.js";
import { cartView, addItem, changeItem, itemId, removeItem } from "@craveos/contracts";
import { cart } from "./service.js";
export function cartRoutes(pool: Pool, secure: boolean, settings: Settings): Route[] {
  const path = "/api/cart/items/:id";
  return [
    {
      method: "GET",
      path: "/api/cart",
      summary: "Read your cart and price change flags",
      response: cartView,
      run: async (req) => cart(pool, await actor(pool, req, secure), settings),
    },
    {
      method: "POST",
      path: "/api/cart/items",
      summary: "Add a dish. Switching venues requires replaceCart and expectedVersion.",
      body: addItem,
      response: cartView,
      run: async (req) => {
        const data = addItem.parse(req.body);
        return cart(pool, await actor(pool, req, secure), settings, {
          kind: "add",
          id: data.dishId,
          ...data,
        });
      },
    },
    {
      method: "PATCH",
      path,
      summary: "Replace a dish or set quantity atomically",
      params: itemId,
      body: changeItem,
      response: cartView,
      run: async (req) =>
        cart(pool, await actor(pool, req, secure), settings, {
          kind: "change",
          ...itemId.parse(req.params),
          ...changeItem.parse(req.body),
        }),
    },
    {
      method: "DELETE",
      path,
      summary: "Remove one dish",
      params: itemId,
      query: removeItem,
      response: cartView,
      run: async (req) =>
        cart(pool, await actor(pool, req, secure), settings, {
          kind: "remove",
          ...itemId.parse(req.params),
          ...removeItem.parse(req.query),
        }),
    },
  ];
}
