import { previewView, orderView } from "@craveos/contracts";
import { expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { loadDataset } from "../catalogue/dataset.js";
import { seed } from "../catalogue/seed.js";
import { fixture } from "../../test-db.js";
import { digest } from "../authentication/session.js";
const payload = { diet: "veg", city: "Bangalore", budget: 500, allergens: ["peanuts"] };
it.runIf(process.env.TEST_DATABASE_URL)(
  "connects an official MCP client with an isolated token and enforces expiry",
  async () => {
    const { app, pool } = await fixture({ now: () => new Date("2026-01-01T12:00:00+05:30") });
    expect((await app.inject({ method: "GET", url: "/mcp" })).statusCode).toBe(401);
    const base = await app.listen({ host: "127.0.0.1", port: 0 });
    const client = new Client({ name: "integration", version: "1" });
    const result = await fetch(base + "/api/eval/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const { token } = (await result.json()) as { token: string };
    try {
      expect(result.status).toBe(200);
      const headers = { Authorization: "Bearer " + token };
      await client.connect(
        new StreamableHTTPClientTransport(new URL(base + "/mcp"), { requestInit: { headers } }),
      );
      expect((await client.listTools()).tools.map((t) => t.name)).toContain("get_profile");
      const tools = (await client.listTools()).tools;
      for (const tool of tools) {
        expect(tool.inputSchema.type).toBe("object");
        expect(tool.outputSchema?.type).toBe("object");
        expect(tool.annotations).toBeDefined();
      }
      expect(tools.map((t) => t.name)).toEqual(
        expect.arrayContaining([
          "search_restaurants",
          "get_menu",
          "add_to_cart",
          "view_cart",
          "preview_order",
          "place_order",
          "track_order",
          "cancel_order",
        ]),
      );
      const profile = await client.callTool({ name: "get_profile", arguments: {} });
      expect(profile.structuredContent).toMatchObject({
        diet: "veg",
        budget: 500,
        city: "Bengaluru",
        allergens: ["peanut"],
        location: { source: "city_centroid", lat: 12.96801 },
      });
      if (process.env.TEST_DATASET) {
        await seed(pool, await loadDataset());
        const call = (name: string, args: Record<string, unknown> = {}) =>
          client.callTool({ name, arguments: args });
        expect(
          (await call("get_menu", { restaurantId: "R001", q: "Mysore Masala Dosa", limit: 1 }))
            .structuredContent,
        ).toMatchObject({ total: 3, items: [{ id: "D0001" }] });
        expect(
          (await call("search_dishes", { q: "Mysore Masala Dosa" })).structuredContent,
        ).toMatchObject({ page: 1 });
        expect(await call("add_to_cart", { dishId: "D0002" })).toMatchObject({
          isError: true,
          _meta: { "craveos.dev/error": { code: "DIET_OR_ALLERGEN_CONFLICT" } },
        });
        expect((await call("add_to_cart", { dishId: "D0001" })).structuredContent).toMatchObject({
          totalPaise: 34300,
        });
        expect((await call("get_cart")).structuredContent).toMatchObject({ version: 1 });
        expect((await call("view_cart")).structuredContent).toMatchObject({
          remainingBudgetPaise: 15700,
          estimatedEtaMinutes: expect.any(Number),
        });
        expect((await call("add_to_cart", { dish_id: "D0001", userId: "forged" })).isError).toBe(
          true,
        );
        const preview = await call("preview_order");
        expect(preview.structuredContent).toMatchObject({
          delivery: { source: "city_centroid" },
          totalPaise: 34300,
        });
        const confirmationId = previewView.parse(preview.structuredContent).confirmationId;
        expect((await call("place_order")).isError).toBe(true);
        const placed = await call("place_order", { confirmation_id: confirmationId });
        expect(placed.structuredContent).toMatchObject({ totalPaise: 34300, status: "PLACED" });
        expect(
          orderView.parse((await call("place_order", { confirmationId })).structuredContent).id,
        ).toBe(orderView.parse(placed.structuredContent).id);
        const order_id = orderView.parse(placed.structuredContent).id;
        expect((await call("track_order", { order_id })).structuredContent).toMatchObject({
          status: "PLACED",
          events: [{ status: "PLACED" }],
        });
        expect((await call("cancel_order", { orderId: order_id })).structuredContent).toMatchObject(
          { status: "CANCELLED" },
        );
      }
      await pool.query("UPDATE mcp_tokens SET expires_at=now() WHERE digest=$1", [digest(token)]);
      expect(
        (await app.inject({ url: "/mcp", method: "POST", payload: {}, headers })).statusCode,
      ).toBe(401);
    } finally {
      await client.close();
      await pool.query(
        "DELETE FROM users WHERE id IN (SELECT user_id FROM mcp_tokens WHERE digest=$1)",
        [digest(token)],
      );
      await app.close();
    }
  },
  15000,
);
it.runIf(process.env.TEST_DATABASE_URL)(
  "rejects unsupported diets, malformed budgets and identity overrides",
  async () => {
    const { app } = await fixture();
    try {
      for (const changes of [
        { diet: "vegan" },
        { budget: 0 },
        { budget: -1 },
        { budget: 2.2 },
        { budget: "5" },
        { budget: null },
        { budget: 21474837 },
        { allergens: ["unknown"] },
        { userId: "owner" },
      ]) {
        expect(
          (
            await app.inject({
              url: "/api/eval/token",
              method: "POST",
              payload: { ...payload, ...changes },
            })
          ).statusCode,
        ).toBe(400);
      }
    } finally {
      await app.close();
    }
  },
);
it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET)(
  "honors native MCP form rejection and a second high-value approval",
  async () => {
    const { ElicitRequestSchema } = await import("@modelcontextprotocol/sdk/types.js");
    const { app, pool } = await fixture({ now: () => new Date("2026-01-01T12:00:00+05:30") });
    expect((await app.inject({ method: "GET", url: "/mcp" })).statusCode).toBe(401);
    const base = await app.listen({ host: "127.0.0.1", port: 0 });
    const client = new Client(
      { name: "form", version: "1" },
      { capabilities: { elicitation: { form: {} } } },
    );
    const token = (
      await app.inject({
        url: "/api/eval/token",
        method: "POST",
        payload: { ...payload, budget: 2500 },
      })
    ).json().token;
    let count = 0;
    client.setRequestHandler(ElicitRequestSchema, async () =>
      ++count === 1
        ? { action: "decline" as const }
        : { action: "accept" as const, content: { approve: true } },
    );
    try {
      await seed(pool, await loadDataset());
      await client.connect(
        new StreamableHTTPClientTransport(new URL(base + "/mcp"), {
          requestInit: { headers: { Authorization: "Bearer " + token } },
        }),
      );
      const call = (name: string, args = {}) => client.callTool({ name, arguments: args });
      await call("add_to_cart", { dishId: "D0001", quantity: 6 });
      const confirmationId = previewView.parse(
        (await call("preview_order")).structuredContent,
      ).confirmationId;
      expect((await call("place_order", { confirmationId })).isError).toBe(true);
      expect(count).toBe(1);
      expect(
        orderView.parse((await call("place_order", { confirmationId })).structuredContent).status,
      ).toBe("PLACED");
      expect(count).toBe(3);
    } finally {
      await client.close();
      await pool.query(
        "DELETE FROM users WHERE id IN (SELECT user_id FROM mcp_tokens WHERE digest=$1)",
        [digest(token)],
      );
      await app.close();
    }
  },
  20000,
);
