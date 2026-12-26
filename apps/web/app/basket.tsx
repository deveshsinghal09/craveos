"use client";
import { Hamper } from "./illustrations";
import { useLive } from "./live";
import Link from "next/link";
import { Minus, Plus, ShieldCheck, Trash2, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { cartView } from "@craveos/contracts";
import { api, notify, policyMessage, problem, useData, Wait, Food, money } from "./kit";
import "./basket.css";
export function Basket({
  refresh = 0,
  locked = false,
  review,
  changed,
}: {
  refresh?: number;
  locked?: boolean;
  review?: () => void;
  changed?: () => void;
}) {
  const versionSignal = useLive()?.cart;
  const data = useData("cart", cartView.parse, 10000);
  useEffect(() => {
    if (versionSignal !== undefined) data.reload();
  }, [versionSignal]);
  const [busy, set] = useState(false);
  const c = data.value;
  useEffect(() => {
    if (refresh) data.reload();
  }, [refresh]);
  if (!c || data.error) return <Wait area={review ? undefined : "cart"} error={data.error} />;
  const version = c.version;
  async function edit(id: string, quantity: number) {
    set(true);
    try {
      const path = "cart/items/" + encodeURIComponent(id);
      const next = cartView.parse(
        await (quantity
          ? api(path, "PATCH", { quantity, expectedVersion: version })
          : api(path + "?expectedVersion=" + version, "DELETE")),
      );
      data.set(next);
      changed?.();
      notify("Cart updated");
    } catch (e) {
      notify(problem(e));
      data.reload();
    } finally {
      set(false);
    }
  }
  if (!c.items.length)
    return (
      <div className="stack emptyBasket py-6">
        <Hamper />
        <p>Your cart is empty.</p>
        <Link className="btn primary" href="/explore">
          Find something good ↗
        </Link>
      </div>
    );
  const cap = c.effectiveBudgetPaise;
  return (
    <div className="basket stack" aria-busy={busy}>
      {c.items.map((i) => (
        <div key={i.dishId} className="basketline">
          <Food name={i.name} />
          <div>
            <strong>{i.name}</strong>
            <p className="hint">{money(i.unitPaise)} each</p>
            <div className="stepper">
              <button
                disabled={busy || locked}
                aria-label={"Decrease " + i.name}
                onClick={() => void edit(i.dishId, i.quantity - 1)}
              >
                <Minus size={15} />
              </button>
              <span key={i.quantity} className="tick" role="status">
                {i.quantity}
              </span>
              <button
                aria-label={"Increase " + i.name}
                disabled={busy || locked || i.quantity >= 99}
                onClick={() => void edit(i.dishId, i.quantity + 1)}
              >
                <Plus size={15} />
              </button>
              <button
                disabled={busy || locked}
                aria-label={"Remove " + i.name}
                onClick={() => void edit(i.dishId, 0)}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
          <b>{money(i.totalPaise)}</b>
        </div>
      ))}
      <div>
        <p className="between muted">
          Items <span>{money(c.totalPaise)}</span>
        </p>
        <p className="between muted">
          Fees <span>{money(0)}</span>
        </p>
        <h3 className="between my-3">
          Total{" "}
          <span aria-live="polite" className="tick" key={c.totalPaise}>
            {money(c.totalPaise)}
          </span>
        </h3>
        {cap != null ? (
          <>
            <progress aria-label="Budget used" value={Math.min(c.totalPaise, cap)} max={cap} />
            <p className="hint">
              {money(cap)} budget · {money(Math.abs(cap - c.totalPaise))}{" "}
              {cap >= c.totalPaise ? "left" : "over"}
            </p>
          </>
        ) : (
          <Link className="underline hint" href="/account">
            Set a default budget
          </Link>
        )}
      </div>
      {c.estimatedEtaMinutes != null && (
        <div className="row">
          <Clock size={17} />
          {c.estimatedEtaMinutes} min est. · City centre
        </div>
      )}
      <div className="checks">
        <Link className="row font-bold" href="/shield">
          <ShieldCheck size={18} /> Crave Shield
        </Link>
        {c.blocked ? (
          <p role="alert">{policyMessage(c.blocked)}</p>
        ) : (
          <>
            <p>Saved diet and listed allergens checked.</p>
            <p>{c.available ? "Restaurant open" : "Restaurant unavailable"}</p>
          </>
        )}
        <small>Kitchen cross-contact is unknown.</small>
      </div>
      {c.pricesChanged && (
        <p role="alert">Menu prices changed. Remove and add affected items again.</p>
      )}
      {review ? (
        <button
          className="btn primary"
          disabled={locked || busy || !c.available || !!c.blocked || c.pricesChanged}
          onClick={review}
        >
          Review order
        </button>
      ) : c.available && !c.blocked && !c.pricesChanged ? (
        <Link className="btn solid" href="/genie/checkout">
          Review checkout ↗
        </Link>
      ) : null}
      <small className="hint">Illustrative images · Simulated delivery</small>
    </div>
  );
}
