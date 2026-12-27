import { z } from "zod";
import {
  suggestionPage,
  tasteMemory,
  cartView,
  conversation,
  orderPage,
  orderView,
  previewView,
  dishesPage,
  savedAddress,
  status,
  type Conversation,
  type Message,
  type Phase,
  type Cart,
} from "@craveos/contracts";
import { command, type Intent } from "./intent.js";
import type { Call, Access } from "./connection.js";
import { money, rank, explain } from "./ranking.js";
import { reject } from "../policies/commerce.js";

export function authority(s: Conversation, m: Message, plan: Intent): Access {
  if (m.voice && ["approve", "high", "cancel"].includes(command(m.text) ?? "")) return {};
  const cmd = command(m.text);
  if (cmd === "cancel") return { cancel: "latest" };
  if (
    plan.action === "budget" &&
    plan.budget &&
    /^(keep|set|change|raise|lower|budget)\b/i.test(m.text) &&
    m.text.replaceAll(",", "").includes(String(plan.budget))
  )
    return { budget: plan.budget * 100 };
  const f = s.pending;
  if (
    !f ||
    f.confirmationId !== m.previewId ||
    (m.addressId && m.addressId !== f.delivery.addressId)
  )
    return {};
  if (cmd === "approve" && s.phase === "AWAITING_CONFIRMATION" && !f.requiresHighValueConfirmation)
    return { approve: f.confirmationId };
  if (
    cmd === "high" &&
    s.phase === "AWAITING_HIGH_VALUE_APPROVAL" &&
    f.requiresHighValueConfirmation
  )
    return { approve: f.confirmationId, high: true };
  return {};
}
const noMatch =
  "No eligible dish meets all of those limits. Which budget, delivery time or taste preference would you like to change?";
const summary = (cart: Cart) =>
  cart.items.length
    ? cart.items.map((i) => i.quantity + " × " + i.name).join(", ") +
      ". Total " +
      money(cart.totalPaise) +
      "." +
      (cart.blocked ? " This cart needs attention before checkout." : "")
    : "Your cart is empty.";
export async function run(
  s: Conversation,
  m: Message,
  plan: Intent,
  call: Call,
  notify: (phase: Phase) => void,
) {
  const acceptChoice = !!s.choice && !s.pending && /^yes[.!]?$/i.test(m.text);
  if (acceptChoice) plan = { action: "add" };
  const cmd = acceptChoice ? undefined : command(m.text),
    access = authority(s, m, plan),
    pending = s.pending,
    prior = s.phase;
  if (m.voice && ["approve", "high", "cancel"].includes(cmd ?? ""))
    return "Voice cannot confirm or cancel an order. Review the exact order and use the on-screen controls.";
  delete s.pending;
  function phase(value: Phase) {
    s.phase = value;
    notify(value);
  }
  function ask(text: string) {
    phase("NEEDS_CLARIFICATION");
    return text;
  }
  function completed(text: string) {
    phase("COMPLETED");
    return text;
  }
  if (cmd === "stop") delete s.choice;
  if (cmd === "stop")
    return completed("I discarded the pending approval. I haven’t placed a new order.");
  if (cmd === "reset") {
    const safety = {
      diet: s.limits.diet,
      allergens: s.limits.allergens,
      budgetPaise: s.limits.budgetPaise,
    };
    delete s.choice;
    delete s.taste;
    delete s.focus;
    Object.assign(s, conversation.parse({ limits: safety }));
    return completed(
      "I cleared your taste and timing preferences. Your cart, budget and safety restrictions stay in place.",
    );
  }
  if (plan.action === "group") {
    phase("TRACKING");
    const groupId = (await call("list_my_groups", {}, z.object({ items: z.array(z.uuid()) })))
      .items[0];
    if (!groupId) return completed("No shared meals yet. Create or join one in Crave Together.");
    const view = await call(
      "view_group_order",
      { groupId },
      z.object({
        owner: z.boolean(),
        blocked: z.boolean(),
        memberCount: z.int(),
        totalPaise: z.int(),
        status: status.nullable(),
      }),
    );
    return completed(
      view.status
        ? "Latest simulated group delivery · " + view.status.replaceAll("_", " ")
        : "Latest shared cart · " +
            view.memberCount +
            " diners · " +
            money(view.totalPaise) +
            (view.blocked
              ? " · Review restrictions in Crave Together."
              : view.owner
                ? " · Review and approve in Crave Together."
                : " · Only the host can approve."),
    );
  }
  const oldVersion = s.cart?.version;
  const cart = (s.cart = await call("view_cart", {}, cartView));
  const expectedVersion = cart.version;
  const history = async () => (await call("get_order_history", { limit: 10 }, orderPage)).items;
  if (cmd === "cancel" || plan.action === "track") {
    phase("TRACKING");
    const last = (await history())[0];
    if (!last) return ask("There’s no order to track. What would you like to eat?");
    const result = await call(
      cmd === "cancel" ? "cancel_order" : "track_order",
      { orderId: last.id },
      z.object({ status }),
    );
    s.latest = last.id;
    return completed(
      "Your latest simulated order is " + result.status.toLowerCase().replaceAll("_", " ") + ".",
    );
  }

  const limits = s.limits;
  const originalBudget = limits.budgetPaise ?? cart.budgetPaise;
  if (plan.diet) {
    const order = ["jain", "veg", "eggetarian", "nonveg"];
    if (!limits.diet || order.indexOf(plan.diet) < order.indexOf(limits.diet))
      limits.diet = plan.diet;
  }
  limits.allergens = [...new Set([...limits.allergens, ...(plan.allergens ?? [])])];
  if (plan.action === "cart") return completed(summary(cart));
  if (plan.budget) {
    const amount = plan.budget * 100;
    if (originalBudget != null && originalBudget !== amount && !access.budget)
      return ask(
        "Your spending cap is " + money(originalBudget) + ". Would you like to change your budget?",
      );
    if (cart.totalPaise > amount && plan.action === "budget") {
      limits.budgetPaise = amount;
      reject("BUDGET_EXCEEDED");
    }
    if (cart.id && cart.budgetPaise !== amount && access.budget) {
      phase("CART_EDITING");
      s.cart = await call(
        "change_cart_budget",
        { expectedVersion, budgetPaise: amount, confirm: true },
        cartView,
      );
    }
    limits.budgetPaise = amount;
  }
  if (plan.action === "budget" && limits.budgetPaise) {
    const cap = Math.min(limits.budgetPaise, s.cart.effectiveBudgetPaise ?? Infinity);
    return completed("I’ll keep the total within " + money(cap) + ".");
  }
  if (plan.minutes) limits.maxEtaMinutes = plan.minutes;
  if (plan.cuisine) limits.cuisine = plan.cuisine;
  if (plan.restaurant && plan.restaurant !== "this restaurant")
    limits.restaurantName = plan.restaurant;
  if (plan.spice === "spicy") {
    limits.minSpice = 4;
    delete limits.maxSpice;
  }
  if (plan.spice === "mild") {
    limits.maxSpice = 2;
    delete limits.minSpice;
  }
  if (plan.action === "clarify" && !cmd) {
    delete s.choice;
    return ask(
      "Which dish or cuisine should I look for? I can only check restrictions listed in the menu data.",
    );
  }
  const locations = await call(
    "list_delivery_locations",
    {},
    z.object({ items: z.array(savedAddress.omit({ addressLine: true })) }),
  );
  const loc =
    locations.items.find((a) => a.id === (m.addressId ?? s.addressId)) ??
    (locations.items.length === 1 && !m.addressId ? locations.items[0] : undefined);
  if (loc) s.addressId = loc.id;
  if (!loc && (m.addressId || limits.maxEtaMinutes || plan.action === "preview" || cmd))
    return ask("Which saved delivery address should I use? Add one in your account if needed.");
  const { budgetPaise, ...rest } = limits;
  const filters = {
    ...rest,
    ...(cart.restaurantId ? { venueId: cart.restaurantId } : {}),
    ...(loc ? { lat: loc.lat, lng: loc.lng } : {}),
    limit: 50,
  };
  const budget = Math.min(budgetPaise ?? Infinity, cart.effectiveBudgetPaise ?? Infinity);
  const lookup = async (extra: object) =>
    (await call("search_dishes", { ...filters, ...extra }, dishesPage)).items;
  async function verify(ids: string[]) {
    if (!ids.length) return;
    const eligible = await lookup({ dishIds: ids });
    if (ids.some((id) => !eligible.some((i) => i.id === id))) reject("CONSTRAINT_CONFLICT");
  }
  if (cmd === "approve" || cmd === "high") {
    if (
      !pending ||
      pending.confirmationId !== m.previewId ||
      pending.cartVersion !== cart.version ||
      pending.delivery.addressId !== loc?.id
    )
      return ask("There’s no matching current preview. Would you like to review the cart?");
    if (
      pending.requiresHighValueConfirmation &&
      cmd === "approve" &&
      prior === "AWAITING_CONFIRMATION"
    ) {
      s.pending = pending;
      phase("AWAITING_HIGH_VALUE_APPROVAL");
      return "This order is over ₹2,000. Please approve the total separately.";
    }
    if (!access.approve) return ask("Please review the current cart before approving.");
    await verify(cart.items.map((i) => i.dishId));
    if (cart.totalPaise > budget) reject("BUDGET_EXCEEDED");
    phase("PLACING_ORDER");
    const order = await call(
      "place_order",
      { confirmationId: access.approve, confirm: true, confirmHighValue: !!access.high },
      orderView,
    );
    s.latest = order.id;
    delete s.cart;
    delete s.choice;
    delete s.focus;
    s.limits = { diet: limits.diet, allergens: limits.allergens };
    return completed(
      "Simulated order placed for " + money(order.totalPaise) + ". You can ask me to track it.",
    );
  }
  if (plan.action === "preview") {
    if (!cart.items.length) return ask("Your cart is empty. What would you like to add?");
    await verify(cart.items.map((i) => i.dishId));
    if (cart.budgetPaise != null && budgetPaise != null && cart.budgetPaise !== budgetPaise)
      return ask(
        "Please set the cart budget again after reducing the total. What cap should I apply?",
      );
    if (cart.totalPaise > budget) reject("BUDGET_EXCEEDED");
    const quote = await call(
      "preview_order",
      { addressId: loc?.id, expectedVersion, budgetPaise },
      previewView,
    );
    if (quote.estimatedEtaMinutes > (limits.maxEtaMinutes ?? Infinity))
      reject("CONSTRAINT_CONFLICT");
    s.cart = await call("view_cart", {}, cartView);
    if (s.cart.version !== quote.cartVersion) reject("STALE_CART");
    s.pending = quote;
    phase("AWAITING_CONFIRMATION");
    return (
      summary(cart) +
      " Estimated delivery in " +
      quote.estimatedEtaMinutes +
      " min to " +
      loc?.label +
      ". Please review before confirming."
    );
  }
  const reference = plan.reference?.toLowerCase();
  const matches = cart.items.filter((i) =>
    reference
      ? reference === "drink"
        ? /coffee|tea|juice|lassi|drink|shake|soda/i.test(i.name)
        : i.name.toLowerCase().includes(reference)
      : cart.items.length === 1 || i.dishId === s.focus,
  );
  const target = matches.length === 1 ? matches[0] : undefined;
  const selected = s.choice;
  const edit = async (name: string, args: object) => {
    phase("CART_EDITING");
    const updated = (s.cart = await call(name, { expectedVersion, ...args }, cartView));
    delete s.choice;
    return completed(summary(updated));
  };
  if (
    oldVersion !== undefined &&
    oldVersion !== cart.version &&
    ["replace", "remove", "quantity", "add"].includes(plan.action)
  )
    return ask("Your cart changed. Which item do you want to edit?");
  if (plan.action === "remove") {
    if (!target) return ask("Which cart item should I remove?");
    delete s.focus;
    return edit("remove_from_cart", { dishId: target.dishId });
  }
  if (plan.action === "quantity" && !selected) {
    if (!target || !plan.quantity) return ask("Which item and quantity should I use?");
    await verify(cart.items.map((i) => i.dishId));
    if (cart.totalPaise - target.totalPaise + target.unitPaise * plan.quantity > budget)
      reject("BUDGET_EXCEEDED");
    return edit("update_cart_item", { dishId: target.dishId, quantity: plan.quantity });
  }
  const replacement = plan.action === "replace";
  if (replacement && !target) {
    if (!cart.items.length)
      return ask("Your cart is empty. Which dish should I find an alternative to?");
    return ask("Which cart item should I replace?");
  }
  const keep = cart.items.filter((i) => !replacement || i !== target);
  await verify(keep.map((i) => i.dishId));
  const spent = keep.reduce((sum, i) => sum + i.totalPaise, 0);
  if (plan.action === "context") {
    phase("SEARCHING");
    delete s.choice;
    const qty = plan.quantity ?? 1;
    const limit = Math.floor((budget - spent) / qty);
    if (limit <= 0) reject("BUDGET_EXCEEDED");
    const page = await call(
      "get_contextual_suggestions",
      {
        ...filters,
        ...(plan.dish ? { q: plan.dish } : {}),
        ...(Number.isFinite(limit) ? { maxPricePaise: limit } : {}),
      },
      suggestionPage,
    );
    const best = page.items[0];
    const { city, period, weather, later } = page.context;
    const conditions =
      city +
      " · " +
      period +
      " (IST) · " +
      (weather
        ? weather.temperatureC + "°C, " + weather.precipitationMm + " mm precipitation (Open-Meteo)"
        : "Weather unavailable, using time and preferences") +
      ". ";
    if (!best) {
      if (later)
        return completed(
          conditions +
            "No matching restaurants are open right now. For later, try " +
            later.dish +
            " at " +
            later.restaurant +
            ". It opens at " +
            later.opens +
            " IST.",
        );
      return ask(
        conditions +
          "I couldn’t find an open restaurant matching your request. Would you like to browse other dishes?",
      );
    }
    s.choice = best;
    s.quantity = qty;
    return ask(conditions + explain(best, qty) + " Add this to your cart?");
  }
  const memory = await call("recall_preferences", {}, tasteMemory);
  const regular = plan.action === "regular";
  const similar = plan.action === "similar";
  const usual = plan.action === "usual" || regular;
  const venue = cart.restaurantId ?? selected?.restaurantId;
  if (regular && !limits.restaurantName && !venue) return ask("Which restaurant do you mean?");
  const candidates = memory.dishes.filter(
    (d) =>
      (!limits.restaurantName ||
        d.restaurant.toLowerCase().includes(limits.restaurantName.toLowerCase())) &&
      (!(cart.restaurantId || (regular && !limits.restaurantName)) || d.restaurantId === venue),
  );
  const first = candidates.find((d) => d.id === memory.choices.dishId) ?? candidates[0];

  const last = memory.dishes.find((d) => d.id === memory.last[0]);
  if (similar && !last) return ask("I couldn’t find a past order. Which cuisine would you like?");
  if (usual && !first) delete s.choice;
  if (usual && !first) return ask("Which dish do you usually order?");
  const useChoice = (plan.action === "add" || plan.action === "quantity") && !plan.dish;
  if (useChoice && !selected) return ask("Which dish would you like to add?");
  if (plan.action === "quantity" && !plan.quantity) return ask("How many would you like?");
  const qty =
    plan.quantity ??
    (useChoice ? s.quantity : replacement ? target!.quantity : usual ? first!.quantity : 1);
  const maxPricePaise = Math.floor((budget - spent) / qty);
  if (maxPricePaise <= 0) reject("BUDGET_EXCEEDED");
  let maxSpice = limits.maxSpice;
  if (replacement && plan.spice === "less") {
    const original = (await call("search_dishes", { dishIds: [target!.dishId] }, dishesPage))
      .items[0];
    if (!original || !original.spiceLevel) return ask(noMatch);
    maxSpice = original.spiceLevel - 1;
  }
  phase("SEARCHING");
  const desired = useChoice ? selected!.id : usual ? first!.id : undefined;
  const q = desired ? undefined : plan.dish;
  if (plan.spice === "less" && !replacement && !selected)
    return ask("Which dish should be less spicy?");
  if (plan.spice === "less" && !replacement && selected) {
    if (selected.spiceLevel === 0) return ask(noMatch);
    maxSpice = selected.spiceLevel - 1;
    delete limits.minSpice;
    limits.maxSpice = maxSpice;
  }
  const options = await lookup({
    ...(desired ? { dishIds: [desired] } : {}),
    ...(q ? { q } : {}),
    maxSpice,
    ...(plan.spice === "less" ? { minSpice: 0 } : {}),
    ...(Number.isFinite(maxPricePaise) ? { maxPricePaise } : {}),
    sort: "rating",
  });
  const ranked = rank(
    options.filter(
      (d) =>
        (!cart.restaurantId || cart.restaurantId === d.restaurantId) &&
        (!similar || !memory.last.includes(d.id)) &&
        (!replacement || target?.dishId !== d.id) &&
        (!q || d.name.toLowerCase().includes(q.toLowerCase())),
    ),
    similar ? undefined : (q ?? s.taste),
    memory,
    similar ? last : undefined,
  );
  const best = ranked[0];
  if (!best) {
    delete s.choice;
    if (useChoice && selected && qty > 1 && selected.pricePaise > maxPricePaise) {
      return ask(
        "At the last quoted price, " +
          qty +
          " portions would cost " +
          money(qty * selected.pricePaise) +
          ". You have " +
          money(budget - spent) +
          " left. Nothing was added. Would you like a different dish for " +
          money(maxPricePaise) +
          " or less per portion?",
      );
    }
    if (plan.action === "search" && (q || limits.cuisine)) {
      const count = qty > 1 ? " for " + qty + " portions" : "";
      const cap = Number.isFinite(budget) ? " within " + money(budget) + " total" : "";
      return ask(
        "No eligible dish matches that request" +
          count +
          cap +
          ". No items were added. Which other dish would you like me to check with the same safety limits?",
      );
    }
    return ask(noMatch);
  }
  s.taste = q ?? s.taste;
  s.quantity = qty;
  if (replacement || useChoice || (plan.action === "add" && ranked.length === 1)) {
    s.focus = best.id;
    if (replacement) {
      const result = await edit("replace_cart_item", {
        dishId: target!.dishId,
        newDishId: best.id,
        quantity: qty,
      });
      if (plan.spice === "less") delete limits.minSpice;
      return result;
    }
    return edit("add_to_cart", { dishId: best.id, quantity: qty, budgetPaise });
  }
  s.choice = best;
  return ask(
    (regular && first
      ? "You’ve ordered this " + (first.count === 1 ? "once" : first.count + " times") + ". "
      : similar && last
        ? "Compared with your last order (spice " + last.spice + "/5). "
        : "") +
      explain(best, qty) +
      " Add this to your cart?",
  );
}
