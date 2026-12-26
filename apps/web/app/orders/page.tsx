"use client";
import Link from "next/link";
import { useState } from "react";
import { orderPage } from "@craveos/contracts";
import { money, useData, Wait } from "../kit";
import { Courier } from "../illustrations";
import { Title } from "../shell";
export default function History() {
  const [page, set] = useState(1);
  const { value, error } = useData("orders?limit=10&page=" + page, orderPage.parse, 15000);
  return (
    <main>
      <Title tag="Simulated delivery" title="Order history">
        <Link className="btn primary" href="/explore">
          Explore menus
        </Link>
      </Title>
      {!value || error ? (
        <Wait area="orders" error={error} />
      ) : !value.total ? (
        <div className="panel emptyHistory">
          <Courier />
          <h2>No orders yet.</h2>

          <Link className="btn primary" href="/genie">
            Find a meal with Genie ↗
          </Link>
        </div>
      ) : (
        <div className="stack">
          {value.items.map((o) => (
            <Link key={o.id} href={"/orders/" + o.id} className="panel between">
              <div>
                <span className="eyebrow">{o.status.replaceAll("_", " ")}</span>
                <h3 className="my-3">
                  {o.snapshot?.items.map((i) => i.name).join(", ") || "View order details"}
                </h3>
                <p className="hint">
                  {new Date(o.createdAt).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
              </div>
              <strong>{money(o.totalPaise)} ↗</strong>
            </Link>
          ))}
          {value.total > 10 && (
            <div className="between">
              <button className="btn" disabled={page <= 1} onClick={() => set(page - 1)}>
                Previous
              </button>
              <button
                className="btn"
                disabled={page * 10 >= value.total}
                onClick={() => set(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
