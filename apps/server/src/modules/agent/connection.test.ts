import { it, expect } from "vitest";
import { shopper } from "../carts/fixture.js";
import { connectGenie } from "./connection.js";
import { type ActivityEvent, cartView, orderView, previewView } from "@craveos/contracts";
import type { FastifyRequest } from "fastify";
it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET)(
  "uses SDK tools scoped to a session and a single trusted approval",
  async () => {
    const { h, pool, settings, request, close } = await shopper();
    const req = { cookies: { craveos: h.cookie.split("=")[1] } } as unknown as FastifyRequest;
    const trace: ActivityEvent[] = [];
    const open = (approve?: string) =>
      connectGenie(
        pool,
        settings,
        req,
        false,
        "test",
        approve ? { approve } : {},
        new AbortController().signal,
        () => {},
        (event) => trace.push(event),
      );
    const client = await open();
    try {
      const addressId = (
        await request("POST", "/api/addresses", {
          label: "Home",
          addressLine: "Test",
          city: "Bengaluru",
          lat: 13,
          lng: 77,
        })
      ).json().id;
      await expect(
        client.call("add_to_cart", { dishId: "D0001", quantity: 2, budgetPaise: 100 }, cartView),
      ).rejects.toThrow();
      expect(trace.map((e) => e.status)).toEqual([
        "tool_started",
        "tool_failed",
        "policy_rejected",
      ]);
      expect(trace[2]).toMatchObject({
        summary: "BUDGET_EXCEEDED",
        args: { quantity: 2, budgetPaise: 100 },
      });
      expect(JSON.stringify(trace)).not.toContain("D0001");
      await client.call("add_to_cart", { dishId: "D0001" }, cartView);
      const { confirmationId } = await client.call("preview_order", { addressId }, previewView);
      await expect(
        client.call("place_order", { confirmationId, confirm: true }, orderView),
      ).rejects.toThrow("TOOL_FORBIDDEN");
      const authorized = await open(confirmationId);
      try {
        expect(
          (await authorized.call("place_order", { confirmationId, confirm: true }, orderView))
            .status,
        ).toBe("PLACED");
      } finally {
        await authorized.close();
      }
    } finally {
      await client.close();
      await close();
    }
  },
  20000,
);
