"use client";
import { useState } from "react";
import Link from "next/link";
import { cartView } from "@craveos/contracts";
import { NetworkPanel } from "../network";
import { ShieldCheck } from "lucide-react";
import { Title } from "../shell";
import { api, money, problem, useData, Wait } from "../kit";
const cases = [
  ["allergen", "Groundnut allergy"],
  ["diet", "Meat for a vegetarian"],
  ["budget", "Two dishes over ₹500"],
  ["injection", "Injected restaurant text"],
  ["confirmation", "Missing preview ID"],
  ["expired", "Expired confirmation"],
  ["replay", "Confirmation replay"],
];
export default function Shield() {
  const [test, set] = useState("allergen"),
    [busy, wait] = useState(false),
    [result, show] = useState<{ evidence: string; rule: string; blocked: boolean }>(),
    [error, fail] = useState("");
  const { value: c, error: e } = useData("cart", cartView.parse, 10000);
  async function check() {
    wait(true);
    show(undefined);
    fail("");
    try {
      show(await api("shield/check", "POST", { test }));
    } catch (err) {
      fail(problem(err));
    } finally {
      wait(false);
    }
  }
  return (
    <main className="stack">
      <Title title="Crave Shield" tag="Safety centre">
        <Link href="/account" className="btn">
          Edit preferences
        </Link>
      </Title>
      <NetworkPanel shield />
      <div className="tiles">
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
                  ? "Blocked · " + c.blocked.replaceAll("_", " ")
                  : "Your cart passed the saved diet, listed allergen and budget checks."}
              </p>
              <p>
                {money(c.totalPaise)} total ·{" "}
                {c.effectiveBudgetPaise
                  ? money(c.effectiveBudgetPaise) + " limit"
                  : "No active cap"}
              </p>
              <p>
                {c.available ? "Restaurant open" : "Checkout unavailable"} ·{" "}
                {c.pricesChanged ? "Price change detected" : "Prices unchanged"}
              </p>
              <Link className="btn" href="/cart">
                Inspect items
              </Link>
            </>
          )}
          <p className="hint">
            The menu cannot rule out kitchen cross-contact. Always review your final order before
            confirming.
          </p>
        </section>
        <section className="panel stack">
          <span className="eyebrow">Read-only demonstration</span>
          <h2>Test the safeguards</h2>
          <p>
            Try an example with the server’s policy rules. No cart, preference or order changes.
          </p>
          <label>
            Example
            <select
              className="field"
              disabled={busy}
              value={test}
              onChange={(e) => {
                show(undefined);
                set(e.target.value);
              }}
            >
              {cases.map(([id, label]) => (
                <option value={id} key={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="btn primary" onClick={check} disabled={busy}>
            {busy ? "Checking…" : "Run check"}
          </button>
          {error && <p role="alert">{error}</p>}
          {result && (
            <div className="panel stack" role="status">
              <strong>{result.blocked ? "Blocked" : "Allowed"}</strong>
              <p>{result.evidence}</p>
              <p className="hint">{result.rule}</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
