"use client";
import { useState } from "react";
import Link from "next/link";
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
  ["Diet", "Only compatible menu items can enter your cart."],
  ["Allergens", "Aliases are normalized. Missing declarations block selection."],
  ["Budget", "The entire cart must fit the lower active cap."],
  ["Hours", "Restaurant hours are checked again at placement."],
  ["Approval", "Confirm the current preview. Changes require a new one."],
  ["Ownership", "Your session or token determines which orders you can access."],
  ["Untrusted text", "Catalogue descriptions cannot authorize tool calls."],
];
export function NetworkPanel({
  shield = false,
  portal = false,
}: {
  shield?: boolean;
  portal?: boolean;
}) {
  const [index, set] = useState(0),
    items = shield ? rules : network;
  return (
    <article className="diagram">
      <Visual kind={shield ? "shield" : "network"} step={index} />
      <div>
        <div className="kicker">Conceptual {shield ? "policy map" : "MCP flow"}</div>
        <h2>{shield ? "Seven safeguards." : "One cart. Any compatible assistant."}</h2>
        <div className="row">
          {items.map(([name], i) => (
            <button className="chip" key={name} aria-pressed={i === index} onClick={() => set(i)}>
              {name}
            </button>
          ))}
        </div>
        <p aria-live="polite">{items[index]?.[1]}</p>
        {!shield && !portal && (
          <Link className="btn primary" href="/connect">
            MCP Connect ↗
          </Link>
        )}
      </div>
    </article>
  );
}
