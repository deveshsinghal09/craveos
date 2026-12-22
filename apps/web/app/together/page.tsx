"use client";
import { useState } from "react";
import {
  menuPage,
  restaurantsPage,
  savedAddress,
  previewView,
  orderView,
  type Cart,
} from "@craveos/contracts";
import { useRouter } from "next/navigation";
import { Title } from "../shell";
import { api, notify, problem, Wait, useData, money } from "../kit";
type Group = {
  owner: boolean;
  restaurantId: string;
  version: number;
  memberCount: number;
  completed: boolean;
  totalPaise: number;
  items: Cart["items"];
};
function Shared({ id }: { id: string }) {
  const { value: g, error, reload } = useData("groups/" + id, (v) => v as Group, 5000);
  if (!g || error) return <Wait error={error} />;
  return g.completed ? (
    <p>This group order has been submitted.</p>
  ) : (
    <Editor key={id} id={id} group={g} reload={reload} />
  );
}
function Editor({ id, group: g, reload }: { id: string; group: Group; reload: () => void }) {
  const router = useRouter();
  const menu = useData("restaurants/" + g.restaurantId + "/menu?limit=50", menuPage.parse);
  const addresses = useData("addresses", (v) => savedAddress.array().parse(v));
  const [quote, set] = useState<ReturnType<typeof previewView.parse>>(),
    [busy, wait] = useState(false),
    [high, approve] = useState(false);
  async function run(action: string, payload: object) {
    wait(true);
    try {
      if (action === "items") {
        await api("groups/" + id + "/items", "POST", payload);
        reload();
        notify("Contribution updated");
      }
      if (action === "review") {
        approve(false);
        set(
          previewView.parse(
            await api("groups/" + id + "/preview", "POST", {
              ...payload,
              expectedVersion: g.version,
            }),
          ),
        );
      }
      if (action === "approve" && quote) {
        const order = orderView.parse(
          await api("orders", "POST", {
            confirmationId: quote.confirmationId,
            confirm: true,
            confirmHighValue: high,
          }),
        );
        router.push("/orders/" + order.id);
      }
    } catch (e) {
      notify(problem(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel stack">
      <h2>{g.memberCount} in this group</h2>
      <p className="hint">Group ID {id} · Updated every five seconds</p>
      {g.items.map((i) => (
        <p key={i.dishId} className="between">
          {i.quantity} × {i.name}
          <strong>{money(i.totalPaise)}</strong>
        </p>
      ))}
      <h3>Total {money(g.totalPaise)}</h3>
      {quote ? (
        <>
          <p>
            {quote.delivery.addressLine} · {quote.estimatedEtaMinutes} min est. ·{" "}
            {money(quote.totalPaise)}
          </p>
          {g.version !== quote.cartVersion && (
            <p role="alert">The basket changed. Review the latest items.</p>
          )}
          {quote.requiresHighValueConfirmation && (
            <label>
              <input type="checkbox" checked={high} onChange={(e) => approve(e.target.checked)} />{" "}
              Approve spending above ₹2,000
            </label>
          )}
          <button
            disabled={
              busy ||
              g.version !== quote.cartVersion ||
              (quote.requiresHighValueConfirmation && !high)
            }
            className="btn primary"
            onClick={() => run("approve", {})}
          >
            Place simulated order
          </button>
          <button className="btn" disabled={busy} onClick={() => set(undefined)}>
            Back to basket
          </button>
        </>
      ) : (
        <>
          {!menu.value ? (
            <Wait error={menu.error} />
          ) : !menu.value.available ? (
            <p>Restaurant closed</p>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                void run("items", { dishId: d.get("dish"), quantity: Number(d.get("qty")) });
              }}
            >
              <label>
                Dish
                <select className="field" required name="dish">
                  {menu.value.items.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · {money(d.pricePaise)} · {d.id}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                My quantity (zero removes my contribution)
                <input
                  name="qty"
                  className="field"
                  type="number"
                  min={0}
                  max={99}
                  required
                  defaultValue={1}
                />
              </label>
              <button disabled={busy} className="btn solid">
                Set my quantity
              </button>
            </form>
          )}
          {g.owner &&
            g.items.length > 0 &&
            (addresses.value?.length ? (
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run("review", { addressId: new FormData(e.currentTarget).get("address") });
                }}
              >
                <select aria-label="Group delivery address" required name="address">
                  {addresses.value.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label} · {a.city}
                    </option>
                  ))}
                </select>
                <button disabled={busy} className="btn primary">
                  Review group order
                </button>
              </form>
            ) : (
              <p>Save a delivery address in your account to review.</p>
            ))}
        </>
      )}
    </section>
  );
}
export default function Together() {
  const groups = useData("groups", (v) => v as { id: string; name: string }[]);
  const restaurants = useData("restaurants?limit=50", restaurantsPage.parse);
  const [id, select] = useState(""),
    [invite, save] = useState(""),
    [busy, wait] = useState(false);
  async function start(form: HTMLFormElement, join = false) {
    wait(true);
    try {
      const d = new FormData(form);
      if (join) {
        const [group, key] = String(d.get("invite")).trim().split(".");
        if (!group || !key || !/^[-a-f0-9]{36}$/.test(group)) throw Error("Check the invitation.");
        await api("groups/" + group + "/join", "POST", { invite: key });
        select(group);
        save("");
        form.reset();
      } else {
        const g = await api("groups", "POST", { restaurantId: d.get("restaurant") });
        select(g.id);
        save(g.id + "." + g.invite);
      }
      groups.reload();
    } catch (e) {
      notify(problem(e));
    } finally {
      wait(false);
    }
  }
  return (
    <main className="stack">
      <Title title="Crave Together" tag="Shared ordering" />
      <p>
        One restaurant, one delivery address. Every member’s profile limits apply to the full order.
        Only the host can confirm.
      </p>
      {groups.error ? (
        <Wait error={groups.error} />
      ) : (
        <>
          <div className="tiles">
            <form
              className="panel stack"
              onSubmit={(e) => {
                e.preventDefault();
                void start(e.currentTarget);
              }}
            >
              <h2>Host a meal</h2>
              {!restaurants.value ? (
                <Wait error={restaurants.error} />
              ) : restaurants.value.items.length ? (
                <>
                  <label>
                    Open restaurant
                    <select name="restaurant" className="field">
                      {restaurants.value.items.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button disabled={busy} className="btn primary">
                    Create group
                  </button>
                </>
              ) : (
                <p>No eligible restaurants open in your city.</p>
              )}
            </form>
            <form
              className="panel stack"
              onSubmit={(e) => {
                e.preventDefault();
                void start(e.currentTarget, true);
              }}
            >
              <h2>Join friends</h2>
              <label>
                Private invite
                <input
                  className="field"
                  type="password"
                  name="invite"
                  autoComplete="off"
                  required
                />
              </label>
              <button disabled={busy} className="btn">
                Join group
              </button>
            </form>
          </div>
          {invite && (
            <div className="row">
              <button
                className="btn"
                onClick={() =>
                  navigator.clipboard.writeText(invite).then(
                    () => notify("Private invite copied"),
                    () => notify("Clipboard access denied"),
                  )
                }
              >
                Copy private invite
              </button>
              Copy now. This invitation is shown once.
            </div>
          )}
          <div className="row">
            {groups.value?.map((g) => (
              <button
                className="chip"
                key={g.id}
                aria-pressed={g.id === id}
                onClick={() => {
                  if (id !== g.id) save("");
                  select(g.id);
                }}
              >
                {g.name} · {g.id.slice(0, 5)}
              </button>
            ))}
          </div>
          {id && <Shared key={id} id={id} />}
        </>
      )}
    </main>
  );
}
