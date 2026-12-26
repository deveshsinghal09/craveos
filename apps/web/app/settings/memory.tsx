"use client";
import { useState } from "react";
import { tasteMemory } from "@craveos/contracts";
import { useData, api, notify, problem, money, Wait } from "../kit";
export default function Memory() {
  const { value: m, error, set } = useData("memory", tasteMemory.parse);
  const [busy, lock] = useState(false);
  if (!m) return <Wait area="memory" error={error} />;
  const p = m.choices;
  async function change(form?: HTMLFormElement) {
    if (
      !form &&
      !confirm(
        "Clear food preferences? Your receipts, diet and allergy settings will stay the same.",
      )
    )
      return;
    lock(true);
    try {
      const values: Record<string, string | number> = {};
      if (form)
        for (const [key, raw] of new FormData(form)) {
          const v = String(raw).trim();
          if (v)
            values[key] =
              key === "spice" ? Number(v) : key === "spendPaise" ? Math.round(Number(v) * 100) : v;
        }
      set(
        tasteMemory.parse(await api("memory", form ? "POST" : "DELETE", form ? values : undefined)),
      );
      notify(form ? "Preferences saved" : "Preferences cleared");
    } catch (e) {
      notify(problem(e));
    } finally {
      lock(false);
    }
  }
  return (
    <form
      className="panel stack"
      key={JSON.stringify(p) + m.orders}
      onSubmit={(e) => {
        e.preventDefault();
        void change(e.currentTarget);
      }}
    >
      <h2>Your favourites</h2>
      <p>
        {m.orders
          ? "Based on your recent orders. Cancelled orders are excluded."
          : "Choose your favourites or let Genie learn from future orders."}
      </p>
      {(m.spice != null || m.spendPaise != null) && (
        <p>
          {[
            m.spice != null && "Usual spice level " + m.spice + "/5",
            m.spendPaise != null && "Average order " + money(m.spendPaise),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {(
        [
          ["dishId", "Usual dish", m.dishes],
          ["restaurantId", "Favourite restaurant", m.restaurants],
          ["addressId", "Preferred address", m.addresses],
        ] as const
      ).map(([key, title, list]) =>
        !list.length && !p[key] ? null : (
          <label key={key}>
            {title}
            <select className="field" name={key} defaultValue={p[key] ?? ""}>
              <option value="">Automatic {list[0]?.name}</option>
              {list.map((i) => (
                <option value={i.id} key={i.id}>
                  {i.name} ({i.count})
                </option>
              ))}
            </select>
          </label>
        ),
      )}
      {m.cuisines.length > 0 && (
        <p className="hint">
          Cuisines · {m.cuisines.map((i) => i.name + " (" + i.count + ")").join(", ")}
        </p>
      )}
      <label>
        Preferred cuisine
        <input className="field" maxLength={100} name="cuisine" defaultValue={p.cuisine} />
      </label>
      <label>
        Spice level
        <input
          className="field"
          type="number"
          min={0}
          max={5}
          name="spice"
          defaultValue={p.spice}
        />
      </label>
      <label>
        Usual spend (₹)
        <input
          className="field"
          type="number"
          min={0.01}
          step="0.01"
          name="spendPaise"
          defaultValue={p.spendPaise ? p.spendPaise / 100 : ""}
        />
      </label>
      <p className="hint">
        Genie uses your order history for blank fields. Clearing preferences keeps your receipts.
      </p>
      <div className="row">
        <button disabled={busy} className="btn primary">
          Save preferences
        </button>
        <button disabled={busy} type="button" className="btn" onClick={() => void change()}>
          Clear preferences
        </button>
      </div>
    </form>
  );
}
