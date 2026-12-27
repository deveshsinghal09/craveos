"use client";

import { foodLabel } from "../kit";
import { History, SquarePen } from "lucide-react";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bowl } from "../bowl";
import { ArrowUp, Check, ChefHat, MapPin, ShieldCheck, Square, ShoppingBag } from "lucide-react";
import {
  savedAddress,
  streamEvent,
  transcript,
  type Address,
  type ActivityEvent,
} from "@craveos/contracts";
import { useProfile, useLive } from "../live";
import { activityName } from "./timeline";
import Voice from "./voice";
import { Basket } from "../basket";
import { DishCard, Venue } from "../catalog";
import { tasteMemory, restaurantsPage } from "@craveos/contracts";
import { Modal, useData } from "../kit";
import "./genie.css";

function RestaurantOption({ id, city }: { id: string; city: string }) {
  const { value } = useData(
    "restaurants?" + new URLSearchParams({ venueId: id, city, availability: "all" }),
    restaurantsPage.parse,
  );
  const restaurant = value?.items.find((r) => r.id === id);
  return restaurant ? (
    <details>
      <summary className="cursor-pointer">About {restaurant.name}</summary>
      <Venue r={restaurant} />
    </details>
  ) : null;
}
type Chat = ReturnType<typeof transcript.parse>;
const price = (amount: number) => "₹" + (amount / 100).toFixed(2);
function cleanReply(text: string) {
  return text
    .replace("Latest simulated group delivery ·", "Group order ·")
    .replace(/mm precipitation \(Open-Meteo\)/g, "mm precipitation");
}
function replyText(text: string) {
  const match = /(-?\d+(?:\.\d+)?°C), [\d.]+ mm precipitation \(Open-Meteo\)/.exec(text);
  if (!match) return cleanReply(text).replace(/(mm precipitation) \([A-Za-z-]*$/, "$1");
  const temperature = match[1]!;
  return (
    <>
      {text.slice(0, match.index)}
      <a
        className="underline"
        href="https://open-meteo.com/"
        title="Open-Meteo"
        target="_blank"
        rel="noreferrer"
      >
        {temperature}
      </a>
      {cleanReply(text.slice(match.index + temperature.length))}
    </>
  );
}
const endpoint = "/api/genie/chat";
const suggestions = [
  "Something spicy under ₹300",
  "Suggest a meal for today’s weather",
  "Show my group order",
];
export default function Genie({ inspect }: { inspect: boolean }) {
  const [trace, record] = useState<ActivityEvent[]>([]);
  const live = useLive();
  const person = useProfile();
  const [history, openHistory] = useState(false);

  const latest = live?.orders[0];
  const [mobile, isMobile] = useState(false),
    [drawer, setDrawer] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("sample") === "spicy") setDraft(suggestions[0]!);
    const media = matchMedia("(max-width:1000px)");
    const update = () => isMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [chat, setChat] = useState<Chat>();
  const { value: preferences } = useData("memory", tasteMemory.parse);
  const [locations, setLocations] = useState<Address[]>([]);
  const [address, setAddress] = useState("");
  const [spoken, dictated] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [activity, setActivity] = useState("");
  const [mode, setMode] = useState("");
  const [answer, setAnswer] = useState("");
  const [request, setRequest] = useState("");
  const cancel = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const state = chat?.state,
    quote = state?.pending,
    cart = state?.cart;
  const stale = !!quote && live !== undefined && live.cart !== cart?.id + ":" + quote.cartVersion;
  const high = state?.phase === "AWAITING_HIGH_VALUE_APPROVAL";
  const cap = cart?.effectiveBudgetPaise ?? state?.limits.budgetPaise;
  async function reload() {
    const [r, a] = await Promise.all([
      fetch(endpoint, { cache: "no-store", signal: AbortSignal.timeout(20000) }),
      fetch("/api/addresses", { cache: "no-store", signal: AbortSignal.timeout(20000) }),
    ]);
    if (!r.ok || !a.ok) {
      setChat(undefined);
      setNotice(
        r.status === 401 ? "Sign in to start a conversation." : "Could not load your conversation.",
      );
      return;
    }
    const data = transcript.parse(await r.json()),
      list = savedAddress.array().parse(await a.json());
    setLocations(list);
    setAddress(
      list.find((i) => i.id === data.state.addressId)?.id ?? (list.length === 1 ? list[0]!.id : ""),
    );
    setChat(data);
  }
  useEffect(() => {
    void reload().catch(() => setNotice("Unable to connect. Please reload."));
    return () => cancel.current?.abort();
  }, []);
  useEffect(() => {
    if (log.current && follow.current)
      log.current.scrollTop = log.current.querySelector(".welcome") ? 0 : log.current.scrollHeight;
  }, [chat, answer, request, activity]);
  async function send(text: string, voice = false) {
    if (!chat || busy || cancel.current || !text.trim()) return;
    const c = new AbortController();
    cancel.current = c;
    follow.current = true;
    setBusy(true);
    setRequest(text);
    setNotice("");
    setDraft("");
    dictated(false);
    setAnswer("");
    record([]);
    setActivity("Reading your request");
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CraveOS": "1" },
        signal: AbortSignal.any([c.signal, AbortSignal.timeout(90000)]),
        body: JSON.stringify({
          revision: chat.revision,
          text,
          addressId: address || undefined,
          previewId: voice ? undefined : quote?.confirmationId,
          voice,
        }),
      });
      if (!r.ok || !r.body) throw Error();
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "",
        response = "",
        finished = false;
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += chunk.value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line) continue;
          const event = streamEvent.parse(JSON.parse(line));
          if (inspect && event.type === "activity") record((rows) => [...rows, event]);
          if (event.type === "tool") {
            setActivity(activityName(event.name));
          }
          if (event.type === "phase")
            setActivity(event.phase === "SEARCHING" ? "Finding dishes" : "Checking your request");
          if (event.type === "mode" && event.mode !== "command")
            setMode(event.mode === "model" ? "" : "Guided ordering");
          if (event.type === "text") {
            response += event.delta;
            setAnswer(response);
          }
          if (event.type === "done") {
            finished = true;
            setDrawer(!!event.state.pending);
            const messages: Chat["messages"] = [
              ...chat.messages,
              { role: "user", content: text },
              { role: "assistant", content: response },
            ];
            setChat({
              revision: event.revision,
              state: event.state,
              messages: messages.slice(-40),
            });
          }
        }
      }
      if (!finished) throw Error();
    } catch {
      setNotice(
        c.signal.aborted
          ? "Stopped. Check your cart before retrying."
          : "Check your cart and recent messages before trying again.",
      );
      await reload().catch(() => setChat(undefined));
    } finally {
      setRequest("");
      setAnswer("");
      setActivity("");
      setBusy(false);
      cancel.current = null;
    }
  }
  const cut =
    chat?.messages.reduce(
      (i, m, k) => (m.role === "user" && m.content === "Start over" ? k + 2 : i),
      0,
    ) ?? 0;
  const recent = chat?.messages.slice(cut) ?? [];
  const thread = chat && (
    <div className="threadTools">
      <button
        disabled={busy || !!quote || !recent.length}
        className="chip"
        title="Keep your cart, budget, diet and allergens. Reset taste and timing."
        onClick={() => void send("Start over")}
      >
        <SquarePen size={16} /> New conversation
      </button>
      <button className="chip" onClick={() => openHistory(true)}>
        <History size={16} /> Recent messages
      </button>
    </div>
  );
  const receipt = (
    <aside className="cartSide">
      <div className="receipt">
        <h2>{quote ? "Check your order" : "Your cart"}</h2>
        {chat && (
          <label>
            <MapPin size={17} />
            {locations.length ? (
              <select
                aria-label="Delivery address"
                value={address}
                disabled={busy || !!quote}
                onChange={(e) => setAddress(e.target.value)}
              >
                <option value="">Choose delivery address</option>
                {locations.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} · {a.city}
                    {a.id === (preferences?.choices.addressId ?? preferences?.addresses[0]?.id)
                      ? " (preferred)"
                      : ""}
                  </option>
                ))}
              </select>
            ) : (
              <Link href="/account">Save a delivery address</Link>
            )}
          </label>
        )}
        {quote ? (
          <div className="stack">
            {quote.items.map((i) => (
              <div className="between" key={i.dishId}>
                <span>
                  {i.quantity} × {i.name}
                </span>
                <b>{price(i.totalPaise)}</b>
              </div>
            ))}
            <h3>Total {price(quote.totalPaise)}</h3>
          </div>
        ) : chat ? (
          <Basket locked={busy} refresh={chat.revision} changed={() => void send("Show my cart")} />
        ) : (
          <Link className="btn" href="/account">
            Sign in to order
          </Link>
        )}{" "}
        {quote && (
          <>
            <p>
              {quote.delivery.addressLine}, {quote.delivery.city}
            </p>
            <p>
              Estimated {quote.estimatedEtaMinutes} min · Review by{" "}
              {new Date(quote.expiresAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
            {stale && (
              <p role="alert">Your cart changed. Select “Do not place” and review it again.</p>
            )}
            <button
              className="confirm"
              disabled={busy || stale}
              onClick={() =>
                void send(high ? "Approve high value order" : "Yes, confirm this order")
              }
            >
              <Check size={18} />
              {high
                ? "Approve order over ₹2,000"
                : quote.requiresHighValueConfirmation
                  ? "Confirm total"
                  : "Place simulated order"}
            </button>
            <button disabled={busy} onClick={() => void send("Do not place the order")}>
              Do not place
            </button>
          </>
        )}
      </div>
      <p className="shield">
        <ShieldCheck size={22} />
        Menu allergens are checked against your preferences. Cross-contact is possible.
      </p>
    </aside>
  );
  return (
    <main className="genie">
      {history && chat && (
        <Modal title="Conversation history" close={() => openHistory(false)}>
          <p className="hint">Starting over keeps your cart, budget, diet and allergies.</p>
          {chat.messages.map((m, i) => (
            <p className="historyRow" key={i}>
              <strong>{m.role === "user" ? "You" : "Genie"}</strong>{" "}
              {m.role === "assistant" ? replyText(m.content) : m.content}
            </p>
          ))}
        </Modal>
      )}
      <div className="desk">
        <section className="dialog">
          <div className="heading">
            <span className="mark">
              <ChefHat size={30} />
            </span>
            <h1>Genie</h1>
            {!mobile && thread}
            <small>{mode || "Food assistant"}</small>
            {mobile && (
              <button className="icon" aria-label="Open cart" onClick={() => setDrawer(true)}>
                <ShoppingBag size={18} />
              </button>
            )}
          </div>
          {mobile && thread}
          {chat && (
            <div className="filters">
              <button
                disabled={busy}
                onClick={() => {
                  const amount = prompt(
                    "Set the total budget in rupees",
                    String((cap ?? 50000) / 100),
                  );
                  if (amount && /^[1-9]\d{0,6}$/.test(amount)) void send("Set budget ₹" + amount);
                  else if (amount) setNotice("Enter a positive whole rupee amount.");
                }}
              >
                {cap ? "Budget " + price(cap) : "+ Budget"}
              </button>
              <Link href="/account">
                {foodLabel(state?.limits.diet ?? person?.diet ?? "Diet & allergens")} · Safety ↗
              </Link>
              {[...new Set([...(person?.allergens ?? []), ...(state?.limits.allergens ?? [])])].map(
                (a) => (
                  <Link key={a} href="/account" title="Manage safety preferences">
                    No {a.replace("_", " ")} ↗
                  </Link>
                ),
              )}
              <button
                disabled={busy}
                onClick={() =>
                  void send(state?.limits.minSpice ? "Something mild" : "Something spicy")
                }
              >
                {state?.limits.minSpice
                  ? "Spicy · change"
                  : state?.limits.maxSpice != null
                    ? "Mild · change"
                    : "+ Spice"}
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  const n = prompt("Delivery limit in minutes");
                  if (n && /^[1-9]\d{0,2}$/.test(n)) void send("Within " + n + " minutes");
                  else if (n) setNotice("Enter 1 to 999 minutes.");
                }}
              >
                {state?.limits.maxEtaMinutes ? state.limits.maxEtaMinutes + " min" : "+ ETA"}
              </button>
            </div>
          )}
          <div
            className="scroll"
            ref={log}
            onScroll={({ currentTarget: el }) => {
              follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
            }}
            role="log"
            aria-label="Conversation"
          >
            {chat && !recent.length && !request && (
              <div className="welcome">
                <div className="welcomeBowl">
                  <Bowl />
                </div>
                <h2>What sounds good?</h2>
                <p>Tell me what you’re craving, what to avoid and your budget.</p>
                {[
                  ...suggestions,
                  ...(person?.diet === "nonveg" ? ["Find chicken biryani"] : []),
                  ...(preferences?.orders ? ["Order my usual"] : []),
                  ...(latest ? ["Where is my food?"] : []),
                ].map((s) => (
                  <button key={s} onClick={() => void send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            {recent.map((m, i) => (
              <p key={i} className={m.role}>
                {m.role === "assistant" ? replyText(m.content) : m.content}
              </p>
            ))}
            {request && <p className="user">{request}</p>}
            {answer && <p className="assistant">{replyText(answer)}</p>}
            {state?.choice && !busy && (
              <div className="option stack">
                <DishCard d={state.choice} available={state.choice.available}>
                  <Link
                    className="btn"
                    href={"/menu/" + state.choice.restaurantId + "?city=" + state.choice.city}
                  >
                    {state.choice.restaurantName} · Menu ↗
                  </Link>
                  <small className="hint">Illustrative photo</small>
                </DishCard>
                <RestaurantOption id={state.choice.restaurantId} city={state.choice.city} />
              </div>
            )}
            {!chat && !notice && (
              <div className="shimmer" role="status">
                Loading Genie…
              </div>
            )}
            {!chat && notice === "Sign in to start a conversation." && (
              <div className="welcome">
                <div className="welcomeBowl">
                  <Bowl />
                </div>
                <h2>What sounds good?</h2>
                <p>Find meals matched to your preferences.</p>
                <div className="row justify-center">
                  <Link className="btn primary" href="/login">
                    Sign in
                  </Link>
                  <Link className="btn" href="/signup">
                    Create an account
                  </Link>
                </div>
              </div>
            )}
            {latest && chat && (
              <Link className="chip" aria-live="polite" href={"/orders/" + latest.orderId}>
                Order status · {latest.events.at(-1)?.status.replaceAll("_", " ")} ↗
              </Link>
            )}
            {busy && <small role="status">{activity}…</small>}
          </div>
          {inspect && trace.length > 0 && (
            <details style={{ maxHeight: "28vh", overflow: "auto", overflowWrap: "anywhere" }}>
              <summary>Tool activity · latest request</summary>
              <ol>
                {trace.map((row, index) => (
                  <li key={index}>
                    <strong>{row.name}</strong> · {row.status.replaceAll("_", " ")} ·{" "}
                    {row.durationMs} ms
                    <br />
                    {row.summary}{" "}
                    {Object.entries(row.args).map(([k, v]) => (
                      <span key={k}>
                        {" "}
                        · {k} {v}
                      </span>
                    ))}
                  </li>
                ))}
              </ol>
            </details>
          )}
          {notice && notice !== "Sign in to start a conversation." && (
            <p role="alert">
              {notice} {!chat && <Link href="/account">My account</Link>}
            </p>
          )}
          {chat && !quote && (
            <div className="actions">
              {state?.phase === "NEEDS_CLARIFICATION" && !state.choice && (
                <button disabled={busy} onClick={() => void send("Start over")}>
                  Clear taste and time filters
                </button>
              )}
              {state?.choice && !quote && (
                <button disabled={busy} onClick={() => void send("Add it")}>
                  Add this dish
                </button>
              )}
              {!!cart?.items.length && !quote && (
                <button disabled={busy} onClick={() => void send("Show me the final cart")}>
                  Review order
                </button>
              )}
              <button disabled={busy} onClick={() => void send("Show my cart")}>
                View cart
              </button>
              {state?.latest && (
                <button disabled={busy} onClick={() => void send("Where is my food?")}>
                  Track order
                </button>
              )}
            </div>
          )}
          {chat && (
            <>
              {" "}
              <Voice
                answer={cleanReply(
                  chat?.messages.filter((m) => m.role === "assistant").at(-1)?.content ?? "",
                )}
                write={(s) => {
                  setDraft((current) =>
                    [current.trim(), s].filter(Boolean).join(" ").slice(0, 1000),
                  );
                  dictated(true);
                }}
                disabled={busy || !chat}
              />
              {spoken && (
                <small>Check your message before sending. Confirm orders at checkout.</small>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!busy) void send(draft, spoken);
                }}
              >
                <textarea
                  rows={1}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  aria-label="Message Genie"
                  autoComplete="off"
                  maxLength={1000}
                  placeholder="Ask Genie…"
                  disabled={!chat || busy}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />

                {busy ? (
                  <button
                    type="button"
                    aria-label="Stop response"
                    onClick={() => cancel.current?.abort()}
                  >
                    <Square size={18} />
                  </button>
                ) : (
                  <button aria-label="Send message" disabled={!draft.trim() || !chat}>
                    <ArrowUp />
                  </button>
                )}
              </form>
            </>
          )}
        </section>
        {mobile
          ? drawer && (
              <Modal title="Cart and checkout" close={() => setDrawer(false)}>
                {receipt}
              </Modal>
            )
          : receipt}
      </div>
    </main>
  );
}
