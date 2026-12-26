"use client";
import { useState } from "react";

import { Visual } from "./visual";
const network = [
  ["Client", "Genie and compatible external clients discover the same tools through tools/list."],
  ["MCP server", "A bearer token identifies the user for Streamable HTTP requests to /mcp."],
  [
    "Commerce",
    "view_cart reads the shared cart. preview_order returns the price and confirmation ID.",
  ],
  ["Policy", "place_order rechecks eligibility and the exact preview before committing."],
  [
    "PostgreSQL",
    "Cart versions, approval consumption and order creation are stored transactionally.",
  ],
];
const rules = [
  ["Diet", "We check the dishes in your cart against your saved diet."],
  [
    "Allergens",
    "We exclude listed allergens and block dishes with missing allergen information when you have an allergy.",
  ],
  [
    "Budget",
    "Your whole cart must fit both your saved budget and any lower limit you set for this meal.",
  ],
  ["Hours", "We check that the restaurant is still open when you confirm."],
  ["Prices", "If a price changes, you’ll need to review the new total."],
  ["Approval", "Only you can confirm your order. Changes to the cart require a fresh review."],
  ["Group orders", "Only the host can confirm the shared order."],
];
export function NetworkPanel({ shield = false }: { shield?: boolean }) {
  const [index, set] = useState(0),
    items = shield ? rules : network;
  return (
    <article className="diagram">
      <Visual kind={shield ? "shield" : "network"} step={index} />
      <div>
        <div className="kicker">{shield ? "Your order" : "MCP flow"}</div>
        <h2>{shield ? "How we check your order" : "One cart. Any compatible assistant."}</h2>
        <div className="row">
          {items.map(([name], i) => (
            <button className="chip" key={name} aria-pressed={i === index} onClick={() => set(i)}>
              {name}
            </button>
          ))}
        </div>
        <p aria-live="polite">{items[index]?.[1]}</p>
      </div>
    </article>
  );
}
