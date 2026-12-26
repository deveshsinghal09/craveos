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
      !confirm("Forget previous order preferences? Receipts and safety settings stay unchanged.")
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
      notify(form ? "Preferences saved" : "Memory cleared");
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
      <h2>Order memory</h2>
      <p>
        Based on {m.orders} recent non-cancelled orders. These suggestions never change your safety
        rules, budget or delivery destination.
      </p>
      <p>
        Typical spice {m.spice ?? "—"} / 5 · Average total{" "}
        {m.spendPaise === null ? "—" : money(m.spendPaise)}
      </p>
      {(
        [
          ["dishId", "Usual dish", m.dishes],
          ["restaurantId", "Favorite restaurant", m.restaurants],
          ["addressId", "Preferred address", m.addresses],
        ] as const
      ).map(([key, title, list]) => (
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
      ))}
      <p className="hint">
        Cuisines ·{" "}
        {m.cuisines.map((i) => i.name + " (" + i.count + ")").join(", ") || "No history yet"}
      </p>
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
        Preferred spend in ₹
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
        Leave blank to infer from history. Clearing memory keeps receipts and starts learning from
        future orders.
      </p>
      <div className="row">
        <button disabled={busy} className="btn primary">
          Save preferences
        </button>
        <button disabled={busy} type="button" className="btn" onClick={() => void change()}>
          Clear memory
        </button>
      </div>
    </form>
  );
}
