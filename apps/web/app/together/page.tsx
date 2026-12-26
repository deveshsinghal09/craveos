"use client";
import Link from "next/link";
import { DeliveryAddress } from "../delivery-address";
import { Tiffin } from "./tiffin";
import "./together.css";
import { useProfile, useLive } from "../live";
import { useState, useEffect, useRef } from "react";
import { menuPage, restaurantsPage, previewView, orderView, type Cart } from "@craveos/contracts";
import { useRouter } from "next/navigation";

import { api, notify, problem, Wait, useData, money } from "../kit";
type Group = {
  name: string;
  status: string | null;
  blocked: boolean;
  budgetPaise: number | null;
  inviteUntil: string | null;
  contributions: {
    member: string;
    mine: boolean;
    dishId: string;
    name: string;
    quantity: number;
  }[];
  feed: { member: string; action: string; at: string }[];
  owner: boolean;
  restaurantId: string;
  version: number;
  memberCount: number;
  completed: boolean;
  available: boolean;
  totalPaise: number;
  items: Cart["items"];
};
function Shared({ id, save }: { id: string; save: (s: string) => void }) {
  const revision = useLive()?.groups[id];
  const {
    value: g,
    error,
    reload,
  } = useData("groups/" + id, (v) => v as Group, revision ? 30000 : 5000);
  useEffect(() => {
    if (revision) reload();
  }, [revision]);
  if (!g || error) return <Wait error={error} />;
  return g.completed ? (
    <section className="panel stack" aria-live="polite">
      <h2>{g.name}</h2>
      <p>Group order · {g.status?.replaceAll("_", " ") ?? "Submitted"}</p>
    </section>
  ) : (
    <>
      {g.owner && (
        <div className="row">
          <small>
            {g.inviteUntil
              ? "Invite expires " + new Date(g.inviteUntil).toLocaleString()
              : "Invitation inactive"}
          </small>
          {[true, false].map((renew) => (
            <button
              key={String(renew)}
              className="chip"
              onClick={async () => {
                try {
                  const result = await api("groups/" + id + "/invitation", "POST", { renew });
                  save(result.invite ? id + "." + result.invite : "");
                  reload();
                  notify(renew ? "New invitation ready" : "Invitation revoked");
                } catch (e) {
                  notify(problem(e));
                }
              }}
            >
              {renew ? "Renew invite" : "Revoke invite"}
            </button>
          ))}
        </div>
      )}
      <Editor key={id} id={id} group={g} reload={reload} />
    </>
  );
}
function Editor({ id, group: g, reload }: { id: string; group: Group; reload: () => void }) {
  const router = useRouter();
  const me = useProfile();
  const people = [
    ...new Set([...g.contributions.map((i) => i.member), ...g.feed.map((i) => i.member)]),
  ];
  const mine = g.contributions.filter((i) => i.mine);
  const personal = mine.every((i) => g.items.some((row) => row.dishId === i.dishId))
    ? mine.reduce(
        (sum, i) => sum + i.quantity * g.items.find((row) => row.dishId === i.dishId)!.unitPaise,
        0,
      )
    : null;
  const menu = useData("restaurants/" + g.restaurantId + "/menu?limit=50", menuPage.parse);

  const [quote, set] = useState<ReturnType<typeof previewView.parse>>(),
    [busy, wait] = useState(false),
    [high, approve] = useState(false);
  async function run(action: string, payload: object) {
    wait(true);
    try {
      if (action === "items") {
        await api("groups/" + id + "/items", "POST", { ...payload, expectedVersion: g.version });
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
      if (action === "approve") {
        set(undefined);
        approve(false);
        reload();
      }
      notify(problem(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel stack">
      <div className="between">
        <h2>{g.memberCount} in this group</h2>
        <div className="row">
          {people.map((name, i) => (
            <span
              className="memberAvatar"
              style={{ background: ["#d9fa78", "#ffd59c", "#a6ded1", "#f9b7a0"][i % 4] }}
              title={name}
              key={name}
            >
              {name
                .split(" ")
                .map((part) => part.slice(0, 1))
                .join("")
                .slice(-3)}
            </span>
          ))}
        </div>
      </div>
      <h3>
        {g.name} · {g.owner ? "Host" : "Participant"}
      </h3>
      <p className="hint">
        {g.budgetPaise ? "Shared budget " + money(g.budgetPaise) : "No shared budget"} · Your
        personal budget applies to your items.
      </p>
      <div className="personal">
        <span>Your share</span>
        <strong>{personal === null ? "Review required" : money(personal)}</strong>
        {me?.budget && <small>My spending limit {money(me.budget * 100)}</small>}
      </div>
      {g.budgetPaise && (
        <progress
          className="w-full"
          aria-label="Shared budget used"
          value={g.totalPaise}
          max={g.budgetPaise}
        />
      )}
      {g.blocked && (
        <p role="alert">
          Menu or member restrictions changed. Review contributions before checkout.
        </p>
      )}
      {g.contributions.map((i) => (
        <div className="between memberLine" key={i.member + i.dishId + i.quantity}>
          <span>
            {i.member} {i.mine ? "(you)" : ""} · {i.quantity} × {i.name}
          </span>
          {i.mine && !quote && (
            <button
              className="chip"
              disabled={busy}
              onClick={() => run("items", { dishId: i.dishId, quantity: 0 })}
            >
              Remove {i.name}
            </button>
          )}
        </div>
      ))}
      <details>
        <summary>Activity</summary>
        {g.feed.map((a, i) => (
          <p key={i}>
            {a.member} · {a.action} · {new Date(a.at).toLocaleTimeString()}
          </p>
        ))}
      </details>
      <h3>Group cart</h3>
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
          <p>Confirm by {new Date(quote.expiresAt).toLocaleTimeString()}.</p>
          {g.version !== quote.cartVersion && (
            <p role="alert">The group cart changed. Review it again.</p>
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
              !g.available ||
              g.blocked ||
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
          {g.items.length > 0 &&
            (g.owner ? (
              !g.available ? (
                <p>Checkout opens when the restaurant reopens.</p>
              ) : (
                <DeliveryAddress
                  group
                  disabled={busy || g.blocked}
                  onReview={(addressId) => void run("review", { addressId })}
                />
              )
            ) : (
              <p>Only the host can place the group order.</p>
            ))}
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
                      {d.name} · {money(d.pricePaise)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                My quantity (set to 0 to remove)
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
        </>
      )}
    </section>
  );
}
export default function Together() {
  const groups = useData("groups", (v) => v as { id: string; name: string }[]);
  const restaurants = useData("restaurants?limit=50", restaurantsPage.parse);
  const [preferred, prefer] = useState("");
  const [incoming, setIncoming] = useState("");
  const [joining, setJoining] = useState(false);
  const table = useRef<HTMLElement>(null);
  useEffect(() => {
    prefer(new URLSearchParams(location.search).get("restaurant") ?? "");
    const value = location.hash.slice(1);
    if (/^[-a-f0-9]{36}\.[a-zA-Z0-9_-]{43}$/.test(value)) {
      setIncoming(value);
      setJoining(true);
    }
  }, []);
  const [id, select] = useState(""),
    [invite, save] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (id) table.current?.focus();
  }, [id]);
  async function start(form: HTMLFormElement, join = false) {
    wait(true);
    try {
      const d = new FormData(form);
      if (join) {
        const [group, key] = String(d.get("invite")).trim().split(".");
        if (!group || !key || !/^[-a-f0-9]{36}$/.test(group)) {
          notify("Check the invitation link or ask the host for a new one.");
          return;
        }
        await api("groups/" + group + "/join", "POST", { invite: key });
        setIncoming("");
        history.replaceState(null, "", location.pathname);
        select(group);
        save("");
        form.reset();
      } else {
        const g = await api("groups", "POST", {
          restaurantId: d.get("restaurant"),
          name: d.get("name"),
          ...(d.get("budget") ? { budgetPaise: Math.round(Number(d.get("budget")) * 100) } : {}),
        });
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
  const guest = groups.error === "Sign in to continue.";
  return (
    <main className="together">
      <section className="tiffin-spread" aria-labelledby="together-title">
        <div className="tiffin-intro">
          <span className="g-eyebrow">
            <span aria-hidden="true">☼</span> Group ordering <span aria-hidden="true">☼</span>
          </span>
          <h1 id="together-title">Crave Together</h1>
        </div>
        <Tiffin />
        <div className="tiffin-actions">
          {guest ? (
            <>
              <p>
                {incoming
                  ? "You have a private invitation. Sign in, then reopen your link to join the group."
                  : "Choose a restaurant, invite your friends and build one shared cart. Everyone picks their own dishes."}
              </p>
              <div className="tiffin-links">
                <Link className="g-btn" href="/login">
                  Sign in to order
                </Link>
                <Link href="/signup">Create an account ↗</Link>
              </div>
            </>
          ) : groups.error || (!groups.value && !id) ? (
            <Wait error={groups.error} />
          ) : (
            <>
              <div className="meal-switch" role="group" aria-label="Group ordering options">
                <button
                  type="button"
                  aria-controls="host-meal"
                  aria-pressed={!joining}
                  onClick={() => setJoining(false)}
                >
                  Host a meal
                </button>
                <button
                  type="button"
                  aria-controls="join-meal"
                  aria-pressed={joining}
                  onClick={() => setJoining(true)}
                >
                  Join friends
                </button>
              </div>
              <div className="meal-forms">
                <form
                  id="host-meal"
                  hidden={joining}
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void start(e.currentTarget);
                  }}
                >
                  <label>
                    Group name
                    <input
                      className="field"
                      name="name"
                      required
                      maxLength={60}
                      defaultValue="Shared meal"
                    />
                  </label>
                  <label>
                    Shared budget in ₹ (optional)
                    <input type="number" min="1" max="21474836" className="field" name="budget" />
                  </label>
                  {!restaurants.value ? (
                    <Wait error={restaurants.error} />
                  ) : restaurants.value.items.length ? (
                    <>
                      <label>
                        Open restaurant
                        <select
                          name="restaurant"
                          className="field"
                          key={preferred}
                          required
                          defaultValue={preferred}
                        >
                          <option value="">Choose a restaurant</option>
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
                    <p>No matching restaurants are open in your city.</p>
                  )}
                </form>
                <form
                  id="join-meal"
                  hidden={!joining}
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void start(e.currentTarget, true);
                  }}
                >
                  <p>Paste the private invitation link from your host.</p>
                  <label>
                    Private invite
                    <input
                      className="field"
                      type="password"
                      name="invite"
                      value={incoming}
                      onChange={(e) => setIncoming(e.target.value.split("#").at(-1) ?? "")}
                      autoComplete="off"
                      required
                    />
                  </label>
                  <button disabled={busy} className="btn primary">
                    Join group
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </section>
      {!groups.error && (id || !!groups.value?.length) && (
        <section ref={table} tabIndex={-1} aria-label="Your groups" className="shared-table stack">
          <h2>Your groups</h2>
          {invite && (
            <div className="row">
              <button
                className="btn"
                onClick={() =>
                  navigator.clipboard.writeText(location.origin + "/together#" + invite).then(
                    () => notify("Private invite copied"),
                    () => notify("Clipboard access denied"),
                  )
                }
              >
                Copy invitation link
              </button>
              Private link · Expires after 30 minutes.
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
                {g.name}
              </button>
            ))}
          </div>
          {id && <Shared save={save} key={id} id={id} />}
        </section>
      )}
      <section className="meal-rules" aria-label="How group orders work">
        <div>
          <h2>One kitchen</h2>
          <p>Pick one restaurant and a single delivery address for the group.</p>
        </div>
        <div>
          <h2>Diet and allergies</h2>
          <p>All dishes must meet everyone’s dietary and allergy needs.</p>
        </div>
        <div>
          <h2>One checkout</h2>
          <p>Only the host can confirm the simulated order.</p>
        </div>
      </section>
    </main>
  );
}
