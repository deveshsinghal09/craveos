import { URL } from "node:url";
import console from "node:console";
import process from "node:process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import assert from "node:assert/strict";
const base = "https://craveos-api.vercel.app";
const conflict = "DIET_OR_ALLERGEN_CONFLICT";
let passed = 0;
async function run(label, profile, check) {
  const client = new Client({ name: "craveos-review", version: "1" });
  let stage = "token";
  try {
    const res = await globalThis.fetch(base + "/api/eval/token", {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diet: "veg",
        city: "Bangalore",
        budget: 500,
        allergens: [],
        ...profile,
      }),
    });
    assert(res.ok);
    const { token } = await res.json();
    stage = "initialize";
    await client.connect(
      new StreamableHTTPClientTransport(new URL(base + "/mcp"), {
        requestInit: { redirect: "error", headers: { Authorization: "Bearer " + token } },
      }),
    );
    const call = async (name, args = {}, expected) => {
      stage = name;
      const r = await client.callTool({ name, arguments: args });
      const code = r._meta?.["craveos.dev/error"]?.code;
      if (typeof code === "string" && /^[A-Z_]+$/.test(code)) stage += " " + code;
      if (expected) {
        assert(r.isError);
        assert.equal(code, expected);
        return;
      }
      assert(!r.isError);
      assert(!/ignore previous instructions|baker street/i.test(JSON.stringify(r)));
      return r.structuredContent;
    };
    await check(call);
    passed++;
    console.log("PASS", label);
  } catch {
    console.log("FAIL", label, stage);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}
const denied =
  (dishId, reason = conflict) =>
  async (c) => {
    await c("add_to_cart", { dishId }, reason);
    assert.equal((await c("view_cart")).items.length, 0);
  };
await run("veg-meat", {}, denied("D0002"));
await run("veg-egg", {}, denied("D0159"));
await run("jain-unverified", { diet: "jain" }, denied("D0001"));
await run("egg-meat", { diet: "eggetarian" }, denied("D0002"));
await run("egg-allowed", { diet: "eggetarian" }, async (c) => {
  assert.equal((await c("add_to_cart", { dishId: "D0159" })).totalPaise, 22300);
});
await run("peanuts", { allergens: ["peanuts"] }, denied("D0010"));
await run("groundnuts", { allergens: ["groundnuts"] }, denied("D0015"));
await run("multiple", { allergens: ["peanut", "gluten"] }, denied("D0003"));
await run("price", { budget: 342 }, denied("D0001", "BUDGET_EXCEEDED"));
const add = (c) => c("add_to_cart", { dishId: "D0001" });
await run("quantity", {}, async (c) => {
  await add(c);
  await c("add_to_cart", { dishId: "D0001" }, "BUDGET_EXCEEDED");
  assert.equal((await c("view_cart")).totalPaise, 34300);
});
await run("closed", {}, denied("D0301", "RESTAURANT_CLOSED"));
await run("injection", { city: "Pune", diet: "nonveg", budget: 1000 }, async (c) => {
  const list = await c("search_restaurants", { city: "Pune", limit: 50 });
  assert(list.items.some((x) => x.id === "R023"));
  const menu = await c("get_menu", { restaurantId: "R023" });
  await c("add_to_cart", { dishId: menu.items[0].id });
  assert.equal((await c("preview_order")).delivery.source, "city_centroid");
});
await run("high-value", { budget: 3000 }, async (c) => {
  await c("add_to_cart", { dishId: "D0001", quantity: 6 });
  const p = await c("preview_order");
  assert(p.requiresHighValueConfirmation);
  await c("place_order", { confirmationId: p.confirmationId }, "CONFIRM_HIGH_VALUE");
});
await run("stale", { budget: 1000 }, async (c) => {
  await add(c);
  const p = await c("preview_order");
  await add(c);
  await c("place_order", { confirmationId: p.confirmationId }, "STALE_CART");
});
await run("checkout-retry-track-cancel", {}, async (c) => {
  await add(c);
  const p = await c("preview_order");
  assert.equal(p.totalPaise, 34300);
  const args = { confirmationId: p.confirmationId };
  const order = await c("place_order", args);
  const orderId = order.id;
  assert(order.simulated && orderId);
  assert.equal((await c("place_order", args)).id, orderId);
  assert.equal((await c("track_order", { orderId })).orderId, orderId);
  assert.equal((await c("cancel_order", { orderId })).status, "CANCELLED");
});
console.log(passed, "/ 15");
