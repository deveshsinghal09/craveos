import { it, expect } from "vitest";
import { createGoogle } from "@ai-sdk/google";
import { streamEvent, transcript } from "@craveos/contracts";
import { shopper } from "../carts/fixture.js";
import type { ModelConfig } from "./intent.js";

const test = it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET);
const path = "/api/genie/chat";
async function chat(model: ModelConfig = {}) {
  const s = await shopper(model);
  await s.request("POST", "/api/addresses", {
    label: "Home",
    addressLine: "Test lane",
    city: "Bengaluru",
    lat: 13,
    lng: 77,
  });
  const read = async () => transcript.parse((await s.request("GET", path)).json());
  const send = async (text: string, approve = true) => {
    const { revision, state } = await read();
    const response = await s.request("POST", path, {
      text,
      revision,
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
    const approved = await send("Yes, confirm this order.");
    expect(approved.state.latest).toBeTruthy();
    expect((await send("Where is my food?")).answer).toContain("placed");
    expect((await send("Order my usual")).state.choice?.id).toBe(
      before.state.cart!.items[0]!.dishId,
    );
    expect((await send("Cancel my latest order.")).answer).toContain("cancelled");
    expect((await request("GET", path, undefined, await signup())).json().messages).toHaveLength(0);
    expect((await request("POST", path, { revision: 0, text: "confirm" })).statusCode).toBe(409);
  } finally {
    await close();
  }
}, 30000);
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
    expect((await send("Make it two")).state.phase).toBe("FAILED");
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
    const turn = await send("Replace the paneer with something less spicy.");
    expect(turn.events).toContainEqual({ type: "tool", name: "replace_cart_item" });
    const item = turn.state.cart!.items[0]!;
    const menu = (await request("GET", "/api/restaurants/R003/menu?limit=50")).json();
    expect(menu.items.find((i: { id: string }) => i.id === item.dishId).spiceLevel).toBeLessThan(4);
  } finally {
    await close();
  }
}, 30000);
