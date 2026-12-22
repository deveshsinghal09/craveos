import type { Pool } from "pg";
import type { Route } from "../../commerce.js";
import type { Settings } from "../policies/commerce.js";
import { actor } from "../authentication/session.js";
import {
  previewInput,
  placeInput,
  previewView,
  orderView,
  orderId,
  paging,
  orderPage,
  eventsView,
} from "@craveos/contracts";
import { place, preview, history, orderDetail } from "./service.js";
export function orderRoutes(pool: Pool, secure: boolean, settings: Settings): Route[] {
  const base = "/api/orders";
  const path = base + "/:id";
  return [
    {
      method: "POST",
      path: base + "/preview",
      summary: "Validate cart and bind a five-minute confirmation to its address and prices",
      body: previewInput,
      response: previewView,
      run: async (req) =>
        preview(pool, await actor(pool, req, secure), settings, previewInput.parse(req.body)),
    },
    {
      method: "POST",
      path: base,
      summary: "Confirm one simulated order or replay a successful confirmation",
      body: placeInput,
      response: orderView,
      run: async (req) =>
        place(pool, await actor(pool, req, secure), settings, placeInput.parse(req.body)),
    },
    {
      method: "GET",
      path: base,
      summary: "List your orders newest first",
      query: paging,
      response: orderPage,
      run: async (req) =>
        history(pool, await actor(pool, req, secure), settings, paging.parse(req.query)),
    },
    {
      method: "GET",
      path,
      summary: "Get an owned order with price and delivery snapshots",
      params: orderId,
      response: orderView,
      run: async (req) =>
        (
          await orderDetail(
            pool,
            await actor(pool, req, secure),
            orderId.parse(req.params).id,
            settings,
          )
        ).view,
    },
    {
      method: "POST",
      path: path + "/cancel",
      summary: "Cancel before preparation starts",
      params: orderId,
      response: orderView,
      run: async (req) =>
        (
          await orderDetail(
            pool,
            await actor(pool, req, secure),
            orderId.parse(req.params).id,
            settings,
            true,
          )
        ).view,
    },
    {
      method: "GET",
      path: path + "/events",
      summary: "Read the chronological simulated delivery timeline",
      params: orderId,
      response: eventsView,
      run: async (req) =>
        (
          await orderDetail(
            pool,
            await actor(pool, req, secure),
            orderId.parse(req.params).id,
            settings,
          )
        ).events,
    },
  ];
}
