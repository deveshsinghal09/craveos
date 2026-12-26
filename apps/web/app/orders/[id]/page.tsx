"use client";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useLive } from "../../live";
import { useState } from "react";
import { eventsView, orderView, cartView } from "@craveos/contracts";
import { useData, Wait, money, api, notify, problem } from "../../kit";
import { DeliveryMap } from "../../map";
import { Visual } from "../../visual";
import { Title } from "../../shell";
export default function Track() {
  const path = "orders/" + encodeURIComponent(useParams<{ id: string }>().id);
  const order = useData(path, orderView.parse);
  const live = useLive()?.orders.find((r) => r.orderId === order.value?.id);
  const timeline = useData(path + "/events", eventsView.parse, live ? 0 : 5000);
  const [busy, set] = useState(false);
  const router = useRouter();
  const o = order.value,
    t = live && live.events.length >= (timeline.value?.events.length ?? 0) ? live : timeline.value;
  if (!o || !t || order.error)
    return (
      <main className="stack">
        <Link href="/orders">← Order history</Link>
        <h1>Order details</h1>
        <Wait error={timeline.error || order.error} />
      </main>
    );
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
        title={
          state === "OUT_FOR_DELIVERY"
            ? "Out for delivery"
            : state === "PREPARING"
              ? "Preparing your food"
              : "Order " + state.toLowerCase()
        }
      />
      <section className="panel stack" aria-live="polite">
        <div className="between">
          <h2>Order timeline</h2>
          <span className="hint">
            {new Date(o.createdAt).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </span>
        </div>
        {state !== "CANCELLED" && (
          <>
            {o.snapshot?.origin ? (
              <DeliveryMap
                snapshot={o.snapshot}
                state={state}
                start={o.createdAt}
                rate={t.simulationRate}
              />
            ) : (
              <div className="deliveryArt">
                <Visual
                  kind="city"
                  step={[
                    "PLACED",
                    "ACCEPTED",
                    "PREPARING",
                    "OUT_FOR_DELIVERY",
                    "DELIVERED",
                  ].indexOf(state)}
                />
              </div>
            )}
            <p className="hint">
              {o.snapshot &&
                state !== "DELIVERED" &&
                "Estimated arrival " +
                  new Date(
                    Date.parse(o.createdAt) +
                      (o.snapshot.estimatedEtaMinutes * 60000) / t.simulationRate,
                  ).toLocaleTimeString()}
            </p>
          </>
        )}
        {t.events.map((e) => (
          <div key={e.status} className="between">
            <strong className="good">● {e.status.replaceAll("_", " ")}</strong>
            <time dateTime={e.occurredAt}>{new Date(e.occurredAt).toLocaleTimeString()}</time>
          </div>
        ))}
        {state !== "CANCELLED" &&
          ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]
            .slice(t.events.length)
            .map((next) => (
              <span key={next} className="muted">
                ○ {next.replaceAll("_", " ")} · upcoming
              </span>
            ))}
        <p className="hint">
          {live ? "Live updates" : "Checking for updates"} · No courier is dispatched.
        </p>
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
            Reorder at current prices
          </button>
        )}
      </section>
    </main>
  );
}
