"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Food, Wait } from "../../kit";
import { Button } from "@craveos/ui";
import {
  cartView,
  geniePreview,
  orderView,
  savedAddress,
  type Address,
  type Cart,
} from "@craveos/contracts";

const amount = (paise: number) => "₹" + (paise / 100).toFixed(2);
async function send(path: string, body?: object) {
  const res = await fetch("/api/" + path, {
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-CraveOS": "1" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}
export default function Checkout() {
  const [cart, setCart] = useState<Cart>();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddress] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof geniePreview.parse>>();
  const [order, setOrder] = useState<string>();
  const [extra, setExtra] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function load() {
    try {
      const [basket, list] = await Promise.all([send("cart"), send("addresses")]);
      setCart(cartView.parse(basket));
      setAddresses(savedAddress.array().parse(list));
    } catch (error) {
      setMessage(
        error instanceof Error && error.message === "401"
          ? "Sign in to continue."
          : "Could not load your cart. Check your connection and reload.",
      );
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function review() {
    setBusy(true);
    setExtra(false);
    setMessage("");
    try {
      setPreview(
        geniePreview.parse(
          await send("genie/preview", { addressId, expectedVersion: cart?.version }),
        ),
      );
    } catch {
      setMessage("We could not verify this cart. Check your items, budget and address.");
      await load();
    } finally {
      setBusy(false);
    }
  }
  async function approve() {
    if (!preview || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const placed = orderView.parse(
        await send("genie/approve", {
          confirmationId: preview.confirmationId,
          approvalKey: preview.approvalKey,
          confirm: true,
          confirmHighValue: extra,
        }),
      );
      setOrder(placed.id);
      setPreview(undefined);
    } catch (e) {
      if (e instanceof Error && ["400", "401", "403", "404", "409"].includes(e.message)) {
        setPreview(undefined);
        setMessage("Approval expired or the order changed. Review the latest cart.");
        await load();
      } else setMessage("Order status unknown. Retry this same approval to check it safely.");
    } finally {
      setBusy(false);
    }
  }
  const current = preview ?? cart;
  return (
    <main className="account panel mx-auto max-w-xl">
      <div className="flex justify-between">
        <Link className="underline" href="/cart">
          ← Edit cart
        </Link>
        <span className="flex gap-2 font-bold">
          <ShieldCheck />
          Crave Shield
        </span>
      </div>
      <p className="mt-12 text-sm font-bold uppercase tracking-widest text-sea">
        Genie · Simulated delivery
      </p>
      <h1 className="my-4 font-display text-4xl">
        {order ? "Order placed" : preview ? "Check your order" : "Your cart"}
      </h1>
      {message === "Sign in to continue." ? (
        <Wait area="cart" error={message} />
      ) : (
        message && (
          <p role="alert" className="my-4 font-bold">
            {message}
          </p>
        )
      )}
      {order ? (
        <div className="stack">
          <p className="wrap-anywhere">Simulation reference {order}. No payment was taken.</p>
          <Link className="btn primary" href={"/orders/" + order}>
            Track delivery ↗
          </Link>
        </div>
      ) : !current ? (
        !message && <p>Loading cart…</p>
      ) : !current.items.length ? (
        <Link className="btn primary" href="/explore">
          Cart empty · Explore restaurants
        </Link>
      ) : (
        <>
          <section className="my-6 rounded-2xl bg-mint p-6 tabular-nums">
            {current.items.map((i) => (
              <div className="mb-3 flex justify-between gap-4" key={i.dishId}>
                <div className="size-12 shrink-0">
                  <Food name={i.name} />
                </div>
                <span className="wrap-anywhere flex-1">
                  {i.quantity} × {i.name}
                </span>
                <span>{amount(i.totalPaise)}</span>
              </div>
            ))}
            <strong className="flex justify-between border-t border-dashed border-sea pt-4 text-xl">
              <span>Total</span>
              <span>{amount(current.totalPaise)}</span>
            </strong>
            {current.effectiveBudgetPaise != null && (
              <p className="mt-2 text-sm">Budget {amount(current.effectiveBudgetPaise)}</p>
            )}
          </section>
          <p className="mb-5 text-sm">
            Images are illustrative. Checks use the restaurant’s allergen list. Kitchen
            cross-contact is unknown.
          </p>
          {preview ? (
            <div className="grid gap-4">
              <p className="wrap-anywhere">
                {preview.delivery.addressLine}, {preview.delivery.city}
              </p>
              <p>
                Estimated arrival in {preview.estimatedEtaMinutes} minutes. Review expires at{" "}
                {new Date(preview.expiresAt).toLocaleTimeString()}.
              </p>
              {preview.requiresHighValueConfirmation && (
                <label>
                  <input
                    type="checkbox"
                    checked={extra}
                    onChange={(e) => setExtra(e.target.checked)}
                  />{" "}
                  I separately approve spending more than ₹2,000.
                </label>
              )}
              <Button
                disabled={busy || (preview.requiresHighValueConfirmation && !extra)}
                onClick={approve}
              >
                Place simulated order · {amount(preview.totalPaise)}
              </Button>
              <Button
                variant="choice"
                disabled={busy}
                onClick={() => {
                  setPreview(undefined);
                  void load();
                }}
              >
                Back to cart
              </Button>
            </div>
          ) : (
            <div className="grid gap-4">
              {cart?.blocked || !cart?.available ? (
                <p role="alert">
                  Checkout paused. Check restaurant hours, item prices and your saved preferences.
                </p>
              ) : !addresses.length ? (
                <Link href="/account" className="underline">
                  Add a delivery address
                </Link>
              ) : (
                <>
                  <label>
                    Deliver to
                    <select value={addressId} onChange={(e) => setAddress(e.target.value)}>
                      <option value="">Choose a saved address</option>
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label} · {a.addressLine}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button disabled={!addressId || busy} onClick={review}>
                    Review order
                  </Button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}
