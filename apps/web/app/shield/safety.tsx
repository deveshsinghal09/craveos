"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { cartView } from "@craveos/contracts";
import { ShieldCheck } from "lucide-react";
import { Title } from "../shell";
import { money, useData, Wait, policyMessage } from "../kit";
export default function Safety({ children }: { children: ReactNode }) {
  const { value: c, error: e } = useData("cart", cartView.parse, 10000);
  return (
    <main className="stack">
      <Title title="Crave Shield" tag="Safety centre">
        <Link href="/account" className="btn">
          Edit preferences
        </Link>
      </Title>

      <div className="safety-layout">
        <section className="panel stack">
          <ShieldCheck size={34} className="good" />
          <h2>Current cart</h2>
          {!c || e ? (
            <Wait error={e} />
          ) : !c.items.length ? (
            <Link href="/explore">No items to check. Explore menus ↗</Link>
          ) : (
            <>
              <p>
                {c.blocked
                  ? policyMessage(c.blocked)
                  : "Your cart passed the saved diet, listed allergen and budget checks."}
              </p>
              <p>
                {money(c.totalPaise)} total ·{" "}
                {c.effectiveBudgetPaise
                  ? money(c.effectiveBudgetPaise) + " limit"
                  : "No budget set"}
              </p>
              <p>
                {c.available ? "Restaurant open" : "Checkout unavailable"} ·{" "}
                {c.pricesChanged ? "Price change detected" : "Prices unchanged"}
              </p>
              <Link className="btn" href="/cart">
                View cart
              </Link>
            </>
          )}
          <p className="hint">
            If you have an allergy, ask the restaurant about cross-contact before ordering.
          </p>
        </section>
        {children}
      </div>
    </main>
  );
}
