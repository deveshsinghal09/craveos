"use client";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { eventsView, orderView, cartView } from "@craveos/contracts";
import { useData, Wait, money, api, notify, problem } from "../../kit";
import { Title } from "../../shell";
export default function Track() {
  const path = "orders/" + encodeURIComponent(useParams<{ id: string }>().id);
  const order = useData(path, orderView.parse);
  const timeline = useData(path + "/events", eventsView.parse, 5000);
  const [busy, set] = useState(false);
  const router = useRouter();
  const o = order.value,
    t = timeline.value;
  if (!o || !t || timeline.error || order.error)
    return <Wait error={timeline.error || order.error} />;
  const state = t.events.at(-1)?.status ?? o.status;
  async function action(cancel: boolean) {
    set(true);
    try {
      if (cancel) {
        if (!confirm("Cancel this simulated order?")) return;
        await api(path + "/cancel", "POST", {});
        timeline.reload();
        notify("Order cancelled");
      } else {
        const cart = cartView.parse(await api("cart"));
        if (
          cart.items.length &&
          !confirm("Replace your current cart with these items at current prices?")
        )
          return;
        await api(path + "/reorder", "POST", {
          expectedVersion: cart.version,
          replaceCart: !!cart.items.length,
        });
        router.push("/cart");
      }
    } catch (e) {
      notify(problem(e));
      timeline.reload();
    } finally {
      set(false);
    }
  }
  return (
    <main className="max-w-3xl mx-auto stack">
      <Link href="/orders">← Order history</Link>
      <Title
        tag={"Delivery simulator · " + t.simulationRate + "×"}
        title={state.replaceAll("_", " ").toLowerCase()}
      />
      <section className="panel stack" aria-live="polite">
        <h2>Order timeline</h2>
        {t.events.map((e) => (
          <div key={e.status} className="between">
            <strong className="good">● {e.status.replaceAll("_", " ")}</strong>
            <time dateTime={e.occurredAt}>{new Date(e.occurredAt).toLocaleTimeString()}</time>
          </div>
        ))}
        <p className="hint">Updates every five seconds · No courier is dispatched.</p>
      </section>
      <section className="panel stack">
        <h2>Order details</h2>
        {o.snapshot?.items.map((i) => (
          <div className="between" key={i.dishId}>
            <span>
              {i.quantity} × {i.name}
            </span>
            <b>{money(i.totalPaise)}</b>
          </div>
        ))}
        <p>{o.snapshot?.delivery.addressLine}</p>
        <strong>Total {money(o.totalPaise)}</strong>
        {["PLACED", "ACCEPTED"].includes(state) ? (
          <button className="btn" disabled={busy} onClick={() => void action(true)}>
            Cancel order
          </button>
        ) : (
          <button disabled={busy} className="btn primary" onClick={() => void action(false)}>
            Rebuild cart at current prices
          </button>
        )}
      </section>
    </main>
  );
}
