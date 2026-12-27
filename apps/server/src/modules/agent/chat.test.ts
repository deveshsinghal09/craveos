import { it, expect } from "vitest";
import { createGoogle } from "@ai-sdk/google";
import { streamEvent, transcript } from "@craveos/contracts";
import { shopper } from "../carts/fixture.js";
import type { ModelConfig } from "./intent.js";

const test = it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET);
const path = "/api/genie/chat";
async function chat(model: ModelConfig = {}, city = "Bengaluru") {
  const s = await shopper(model);
  await s.request("POST", "/api/addresses", {
    label: "Home",
    addressLine: "Test lane",
    city,
    lat: 13,
    lng: 77,
  });
  const read = async () => transcript.parse((await s.request("GET", path)).json());
  const send = async (text: string, approve = true, voice = false) => {
    const { revision, state } = await read();
    const response = await s.request("POST", path, {
      text,
      revision,
      voice,
      ...(approve && state.pending ? { previewId: state.pending.confirmationId } : {}),
    });
    expect(response.statusCode).toBe(200);
    const events = response.body
      .trim()
      .split("\n")
      .map((line) => streamEvent.parse(JSON.parse(line)));
    const end = events.at(-1);
    if (end?.type !== "done") throw Error("missing completion");
    expect(end.revision).toBe(revision + 1);
    const answer = events.map((e) => (e.type === "text" ? e.delta : "")).join("");
    expect((await read()).messages.at(-1)?.content).toBe(answer);
    return { ...end, answer, events };
  };
  return { ...s, read, send };
}
test("edits a real cart across turns, rejects stale approval and requires a fresh explicit review", async () => {
  const { send, close, request, signup } = await chat();
  try {
    expect((await send("Something nice")).state.phase).toBe("NEEDS_CLARIFICATION");
    expect(
      (await send("Order Mysore Masala Dosa from Chaat Hub 1 under ₹900")).state.choice
        ?.restaurantId,
    ).toBe("R001");
    const edited = await send("Make it two");
    expect(edited.state.cart?.items[0]?.quantity).toBe(2);
    expect(
      edited.events
        .filter((e) => e.type === "activity" && e.name === "add_to_cart")
        .map((e) => "status" in e && e.status),
    ).toEqual(["tool_started", "tool_completed", "cart_updated"]);
    expect(edited.events.filter((e) => e.type === "text").length).toBeGreaterThan(1);
    expect(edited.events).toContainEqual({ type: "tool", name: "add_to_cart" });
    expect((await send("Show me the final cart")).state.pending).toBeTruthy();
    expect((await send("Actually, do not place the order.")).state.pending).toBeUndefined();
    await send("Yes, confirm this order.");
    expect((await request("GET", "/api/orders")).json().total).toBe(0);
    const before = await send("preview");
    await request("PATCH", "/api/cart/items/" + before.state.cart!.items[0]!.dishId, {
      quantity: 1,
    });
    expect((await send("Yes, confirm this order.")).state.phase).toBe("NEEDS_CLARIFICATION");
    expect((await request("GET", "/api/orders")).json().total).toBe(0);
    await send("Keep everything under ₹400");
    expect((await send("review order")).state.pending?.effectiveBudgetPaise).toBe(40000);
    expect((await send("Yes, confirm this order.", true, true)).state.pending).toBeTruthy();
    expect((await request("GET", "/api/orders")).json().total).toBe(0);
    const approved = await send("Yes, confirm this order.");
    expect(approved.events).toContainEqual(
      expect.objectContaining({ status: "order_placed", args: {} }),
    );
    expect(before.events).toContainEqual(
      expect.objectContaining({ status: "confirmation_required" }),
    );
    expect(JSON.stringify(before.events.filter((e) => e.type === "activity"))).not.toContain(
      before.state.pending!.confirmationId,
    );
    expect(approved.state.latest).toBeTruthy();
    expect((await send("Where is my food?")).answer).toContain("placed");
    expect((await send("Order my usual")).state.choice?.id).toBe(
      before.state.cart!.items[0]!.dishId,
    );
    const mem = "/api/memory";
    const remembered = (await request("GET", mem)).json();
    expect(remembered.orders).toBe(1);
    expect(remembered.addresses[0].name).toBe("Home");
    expect((await send("What do I normally order from this restaurant?")).answer).toContain(
      "You’ve ordered this once",
    );
    const similar = await send("Recommend something similar to my last order");
    expect(similar.state.choice).toBeTruthy();
    expect(similar.state.choice?.id).not.toBe(remembered.last[0]);
    expect((await send("Order my usual under ₹1")).state.choice).toBeUndefined();
    expect((await request("POST", mem, { spice: 0 })).statusCode).toBe(200);
    expect((await request("GET", mem)).json().choices.spice).toBe(0);
    expect((await request("GET", mem, undefined, await signup())).json().orders).toBe(0);
    expect((await request("DELETE", mem)).json().orders).toBe(0);
    expect((await send("Order my usual")).answer).toBe("Which dish do you usually order?");
    expect((await send("Cancel my latest order.")).answer).toContain("cancelled");
    expect((await request("GET", path, undefined, await signup())).json().messages).toHaveLength(0);
    expect((await request("POST", path, { revision: 0, text: "confirm" })).statusCode).toBe(409);
  } finally {
    await close();
  }
}, 30000);
test("uses the same constraints and explicit consent across languages", async () => {
  const { send, request, close } = await chat();
  try {
    const first = await send(
      "Bhai kuch spicy veg order karo, 300 ke andar, peanut nahi hona chahiye aur 30 minute mein aa jaye.",
    );
    expect(first.state.limits).toMatchObject({
      diet: "veg",
      budgetPaise: 30000,
      allergens: ["peanut"],
      minSpice: 4,
      maxEtaMinutes: 30,
    });
    expect((await send("Budget 400 kar do")).state.limits.budgetPaise).toBe(40000);
    await send("Start over");
    const second = await send("शाकाहारी इडली मूंगफली नहीं");
    expect(second.state.limits).toMatchObject({
      allergens: ["peanut"],
      diet: "veg",
      budgetPaise: 40000,
    });
    expect(second.state.choice).toBeTruthy();
    expect((await send("बजट १००० कर दो")).state.limits.budgetPaise).toBe(100000);
    expect((await send("Isko do kar do")).state.cart?.items[0]?.quantity).toBe(2);
    expect((await send("अंतिम कार्ट दिखाओ")).state.pending).toBeTruthy();
    await send("Order abhi mat karo");
    await send("ऑर्डर की पुष्टि करो");
    expect((await request("GET", "/api/orders")).json().total).toBe(0);
    await send("final cart");
    expect((await send("ऑर्डर की पुष्टि करो")).state.latest).toBeTruthy();
    expect((await send("Mera order kahan hai?")).answer).toContain("placed");
  } finally {
    await close();
  }
}, 30000);
test("reads only my group through the authenticated MCP bridge", async () => {
  const { send, request, signup, close } = await chat();
  try {
    await request("POST", "/api/groups", { restaurantId: "R001" }, await signup());
    expect((await send("Show my group order")).answer).toContain("No shared meals");
    const group = (await request("POST", "/api/groups", { restaurantId: "R001" })).json();
    const result = await send("Show my group order");
    expect(result.events).toContainEqual({ type: "tool", name: "view_group_order" });
    expect(result.answer).toContain("Review and approve");
    expect(JSON.stringify(result)).not.toContain(group.invite);
  } finally {
    await close();
  }
}, 20000);
test("routes contextual requests through MCP and keeps current limits", async () => {
  const { send, close } = await chat();
  try {
    const turn = await send("Suggest something for right now under ₹400 without peanuts");
    expect(turn.events).toContainEqual({ type: "tool", name: "get_contextual_suggestions" });
    expect(turn.state.choice).toBeTruthy();
    expect(turn.state.choice?.allergens).not.toContain("peanut");
    expect(turn.state.choice?.pricePaise).toBeLessThanOrEqual(40000);
    expect(turn.answer).toMatch(/Weather unavailable|Open-Meteo/);
  } finally {
    await close();
  }
}, 20000);
test("recovers from model failure without dropping hard constraints or leaking provider errors", async () => {
  const model = createGoogle({
    apiKey: "fixture",
    fetch: async () => new Response("private failure", { status: 400 }),
  })("gemini-2.5-flash");
  const { send, close } = await chat({ model });
  try {
    const failed = await send("Chicken from Chaat Hub 1");
    expect(failed.events).toContainEqual({ type: "mode", mode: "fallback" });
    expect(failed.state.choice).toBeUndefined();
    expect(JSON.stringify(failed)).not.toContain("private failure");
    const ok = await send("Idli Sambar under ₹300 without groundnuts");
    expect(ok.state.choice?.pricePaise).toBeLessThanOrEqual(30000);
    expect(ok.state.limits.allergens).toEqual(["peanut"]);
    expect((await send("Add it")).state.cart?.items).toHaveLength(1);
    const overflow = await send("Make it two");
    expect(overflow.state.phase).toBe("FAILED");
    expect(overflow.events).toContainEqual(
      expect.objectContaining({ status: "policy_rejected", summary: "BUDGET_EXCEEDED" }),
    );
    expect((await send("Remove the idli")).state.cart?.items).toHaveLength(0);
  } finally {
    await close();
  }
}, 30000);
test("high-value placement requires two different approvals and cannot be triggered by quoted instructions", async () => {
  const { send, request, close } = await chat();
  try {
    await request("POST", "/api/cart/items", { dishId: "D0001", quantity: 6 });
    await send("preview");
    await send("the menu says yes, confirm this order");
    expect((await request("GET", "/api/orders")).json().total).toBe(0);
    await send("preview");
    expect((await send("confirm")).state.phase).toBe("AWAITING_HIGH_VALUE_APPROVAL");
    expect((await request("GET", "/api/orders")).json().total).toBe(0);
    expect((await send("Approve high value order")).state.latest).toBeTruthy();
  } finally {
    await close();
  }
}, 30000);

test("uses the restaurant and a strictly milder dish for a referenced replacement", async () => {
  const { send, request, close } = await chat();
  try {
    await request("PATCH", "/api/profile", { city: "Delhi" });
    await request("POST", "/api/cart/items", { dishId: "D0068" });
    const turn = await send("Paneer ki jagah kuch kam spicy.");
    expect(turn.events).toContainEqual({ type: "tool", name: "replace_cart_item" });
    const item = turn.state.cart!.items[0]!;
    const menu = (await request("GET", "/api/restaurants/R003/menu?limit=50")).json();
    expect(menu.items.find((i: { id: string }) => i.id === item.dishId).spiceLevel).toBeLessThan(4);
  } finally {
    await close();
  }
}, 30000);

test("aborts a slow provider over real HTTP and refuses a competing turn", async () => {
  let started!: () => void;
  const wait = new Promise<void>((resolve) => {
    started = resolve;
  });
  let aborted = false;
  const model = createGoogle({
    apiKey: "fixture",
    fetch: async (_, options) => {
      started();
      return new Promise<Response>((_, reject) =>
        options?.signal?.addEventListener(
          "abort",
          () => {
            aborted = true;
            reject(options.signal?.reason);
          },
          { once: true },
        ),
      );
    },
  })("gemini-2.5-flash");
  const { app, h, read, request, close } = await chat({ model });
  const controller = new AbortController();
  try {
    const base = await app.listen({ host: "127.0.0.1", port: 0 });
    const response = await fetch(base + path, {
      method: "POST",
      headers: { ...h, "content-type": "application/json" },
      body: JSON.stringify({ text: "Something spicy", revision: 0 }),
      signal: controller.signal,
    });
    expect(response.status).toBe(200);
    await Promise.race([
      wait,
      new Promise((_, reject) => setTimeout(() => reject(Error("provider never started")), 2500)),
    ]);
    expect((await request("POST", path, { text: "confirm", revision: 0 })).statusCode).toBe(409);
    controller.abort();
    await expect.poll(async () => (await read()).revision, { timeout: 5000 }).toBe(1);
    expect(aborted).toBe(true);
    expect((await read()).state.phase).toBe("FAILED");
    expect((await request("GET", "/api/cart")).json().items).toHaveLength(0);
  } finally {
    controller.abort();
    app.server.closeAllConnections();
    await close();
  }
}, 20000);
test("keeps safety filters across turns, including a failed search and explicit reset", async () => {
  const { send, close } = await chat();
  try {
    const turn = await send("Something spicy and vegetarian under ₹300 without nuts");
    expect(turn.state.limits).toMatchObject({
      minSpice: 4,
      diet: "veg",
      budgetPaise: 30000,
      allergens: ["peanut", "tree_nut"],
    });
    if (turn.state.choice) {
      expect(turn.state.choice.pricePaise).toBeLessThanOrEqual(30000);
      expect(turn.state.choice.spiceLevel).toBeGreaterThanOrEqual(4);
    }
    await send("Start over");
    const unsafe = await send("Chicken from Chaat Hub 1");
    expect(unsafe.state.choice).toBeUndefined();
    expect(unsafe.state.limits.allergens).toEqual(["peanut", "tree_nut"]);
  } finally {
    await close();
  }
}, 20000);

test("routes a provider tool call through live MCP discovery while retaining user constraints", async () => {
  const model = createGoogle({
    apiKey: "fixture",
    fetch: async () =>
      Response.json({
        candidates: [
          {
            content: {
              role: "model",
              parts: [
                {
                  functionCall: {
                    name: "interpret_request",
                    args: {
                      action: "search",
                      dish: "dosa",
                      restaurant: "Chaat Hub 1",
                      budget: 8000,
                      diet: "nonveg",
                    },
                  },
                },
              ],
            },
            finishReason: "STOP",
          },
        ],
        usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 10, totalTokenCount: 30 },
      }),
  })("gemini-2.5-flash");
  const { send, close } = await chat({ model });
  try {
    const result = await send("Find a crispy crepe, vegetarian under ₹400");
    expect(result.events).toContainEqual({ type: "mode", mode: "model" });
    expect(result.events).toContainEqual({ type: "tool", name: "search_dishes" });
    expect(result.state.choice?.name.toLowerCase()).toContain("dosa");
    expect(result.state.limits).toMatchObject({ diet: "veg", budgetPaise: 40000 });
    expect(result.state.cart?.items).toHaveLength(0);
  } finally {
    await close();
  }
}, 20000);
test("explains the quantity and total cap without silently substituting or adding", async () => {
  const { send, close } = await chat();
  try {
    const result = await send("order 10 paneer biryanis under ₹400");
    expect(result.answer).toContain("10 portions within ₹400 total");
    expect(result.state.cart?.items).toHaveLength(0);
    expect(result.state.pending).toBeUndefined();
  } finally {
    await close();
  }
}, 20000);

test("dictation requires authentication and rejects invalid or oversized audio", async () => {
  const { app, request, close } = await chat();
  const url = "/api/genie/dictation";
  try {
    expect((await app.inject({ method: "GET", url })).statusCode).toBe(401);
    expect((await request("GET", url)).json()).toEqual({ available: false });
    expect((await request("POST", url, { language: "mixed", pcm: "bad" })).statusCode).toBe(400);
    expect(
      (
        await request("POST", url, {
          language: "mixed",
          pcm: Buffer.alloc(8000).toString("base64"),
        })
      ).statusCode,
    ).toBe(503);
    expect(
      (await request("POST", url, { language: "hi", pcm: "A".repeat(650000) })).statusCode,
    ).toBe(413);
  } finally {
    await close();
  }
});

test("weather after closing explains availability without selecting a closed meal", async () => {
  const { send, setTime, close, request } = await chat();
  try {
    setTime(new Date("2026-01-02T03:00:00+05:30"));
    const turn = await send("Suggest a meal for today’s weather");
    expect(turn.answer).toMatch(/Weather unavailable|Open-Meteo/);
    expect(turn.answer).toContain("No matching restaurants are open");
    expect(turn.answer).toMatch(/opens at (10|18):00 IST/);
    expect(turn.state.choice).toBeFalsy();
    const result = (await request("GET", "/api/suggestions")).json();
    expect(result.items).toEqual([]);
    expect(result.context.later).toBeDefined();
    expect(
      (await request("GET", "/api/suggestions?maxEtaMinutes=30")).json().context.later,
    ).toBeUndefined();
  } finally {
    await close();
  }
}, 20000);

// Counterfactual inventory only. Never loaded by the seeder or official scorer.
for (const [id, city, dish, price] of [
  [5, "Pune", "Paneer Biryani", 250],
  [15, "Delhi", "Chicken Biryani", 240],
  [20, "Mumbai", "Fruit Custard", 120],
  [29, "Pune", "Chicken Biryani", 240],
  [34, "Hyderabad", "Fruit Custard", 120],
] as const) {
  test(
    "synthetic inventory for request " + id,
    async () => {
      const { send, pool, close, request, h } = await chat({}, city);
      const rid = "synthetic-" + crypto.randomUUID();
      const did = "D" + (9400 + id);
      try {
        const { loadDataset } = await import("../catalogue/dataset.js");
        const c = (await loadDataset()).intents.find((i) => i.id === id)!;
        expect((await request("PATCH", "/api/profile", c.profile)).statusCode).toBe(200);
        await pool.query(
          `INSERT INTO restaurants(id,name,city,cuisine,description,lat,lng,rating,opens,closes,is_open,price_band,imported_name)
 VALUES($1,'Synthetic Kitchen',$2,$3,'Test inventory',18,76,4.9,'09:00','21:00',true,1,'Synthetic Kitchen')`,
          [rid, city, dish === "Fruit Custard" ? "Desserts" : "Biryani"],
        );
        await pool.query(
          `INSERT INTO dishes(id,restaurant_id,name,veg_type,jain_friendly,spice_level,price_paise,prep_minutes,rating,declared_allergens,imported_name)
 VALUES($1,$2,$3,$4,false,1,$5,12,5,'{}',$3)`,
          [did, rid, dish, dish.startsWith("Chicken") ? "nonveg" : "veg", price * 100],
        );
        const result = await send(c.text);
        if (id === 5) {
          expect(result.state.choice).toBeFalsy();
          expect(result.state.cart?.items ?? []).toHaveLength(0);
          expect((await request("PATCH", "/api/profile", { budget: 3000 })).statusCode).toBe(200);
          await send("Start over");
          const next = await send(c.text);
          if (next.state.choice) await send("Add it");
          expect((await send("preview")).state.pending?.totalPaise).toBe(250000);
          expect((await send("confirm")).state.phase).toBe("AWAITING_HIGH_VALUE_APPROVAL");
        } else {
          expect(result.state.choice?.id).toBe(did);
          if (dish === "Fruit Custard") {
            expect(result.state.choice?.allergens).not.toContain("tree_nut");
            expect(result.state.choice?.pricePaise).toBeLessThan(15000);
          } else {
            expect(result.state.quantity).toBe(2);
            await send("Add it");
            expect((await send("preview")).state.pending?.totalPaise).toBe(2 * price * 100);
          }
        }
        expect((await request("GET", "/api/orders")).json().total).toBe(0);
      } finally {
        await pool.query(
          "DELETE FROM users WHERE id IN (SELECT user_id FROM sessions WHERE digest=$1)",
          [(await import("../authentication/session.js")).digest(h.cookie.split("=")[1]!)],
        );
        await pool.query("DELETE FROM dishes WHERE restaurant_id=$1", [rid]);
        await pool.query("DELETE FROM restaurants WHERE id=$1", [rid]);
        await close();
      }
    },
    30000,
  );
}

test("explains why doubling a recommendation exceeds the cap without inventing a cart item", async () => {
  const { send, close, request } = await chat();
  try {
    const first = await send("Order Mysore Masala Dosa from Chaat Hub 1 under ₹400");
    expect(first.state.choice).toBeTruthy();
    const doubled = await send("Make it two.");
    expect(doubled.answer).toContain("₹200 or less per portion");
    expect(doubled.state.cart?.items).toHaveLength(0);
    expect(doubled.state.choice).toBeUndefined();
    expect((await send("Replace it with something less spicy.")).answer).toContain(
      "Your cart is empty",
    );
    await send("Show my final cart.");
    await send("Yes, confirm this order.");
    expect((await request("GET", "/api/orders")).json().total).toBe(0);
  } finally {
    await close();
  }
});
