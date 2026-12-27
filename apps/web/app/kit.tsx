"use client";
import type { MenuPhoto } from "./menu-photos";
import { useEffect, useState, useRef, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Hamper, Courier } from "./illustrations";
import { X } from "lucide-react";
export function foodLabel(value: string) {
  const labels: Record<string, string> = {
    veg: "Vegetarian",
    nonveg: "Non-vegetarian",
    jain: "Jain",
    eggetarian: "Eggetarian",
    egg: "Egg",
  };
  return labels[value] ?? value.replaceAll("_", " ");
}
export const money = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
class CustomerError extends Error {}
const reasons = new Map<string, string>(
  Object.entries({
    ADDRESS_NOT_FOUND: "Choose another saved address.",
    ADDRESS_REQUIRED: "Choose a delivery address first.",
    APPROVAL_REQUIRED: "Review your cart before confirming.",
    BUDGET_CHANGE_REQUIRES_APPROVAL: "Confirm the new budget before continuing.",
    BUDGET_EXCEEDED: "That’s over budget. Try fewer items or a different dish.",
    CANCELLATION_CLOSED: "The kitchen has started cooking. It’s too late to cancel.",
    CITY_MISMATCH: "Choose a restaurant in your delivery city.",
    CONFIRM_CART_REPLACEMENT: "Review your cart before switching restaurants.",
    CONFIRM_HIGH_VALUE: "Confirm the higher total to continue.",
    CONFIRMATION_EXPIRED: "Your review expired. Check the cart again.",
    CONFIRMATION_NOT_FOUND: "Review your cart again before ordering.",
    CONSTRAINT_CONFLICT: "Try a different dish or delivery time.",
    DIET_OR_ALLERGEN_CONFLICT:
      "This dish doesn’t match your diet or allergy settings. Choose another.",
    DISH_NOT_FOUND: "This dish is no longer available.",
    EMPTY_CART: "Add a dish before checking out.",
    GROUP_NOT_FOUND: "This group is unavailable. Ask the host for a new invitation.",
    ITEM_ALREADY_IN_CART: "This dish is already in your cart. Adjust its quantity there.",
    ITEM_NOT_FOUND: "This item is no longer in your cart.",
    MEMBER_BUDGET_EXCEEDED: "This would exceed a group member’s budget.",
    ORDER_NOT_FOUND: "We couldn’t find this order. Check your order history.",
    PREVIEW_CHANGED: "Your order changed. Review the new details before confirming.",
    PRICE_CHANGED: "A price changed. Remove and add the affected dish again.",
    QUANTITY_LIMIT: "Choose a smaller quantity.",
    RESTAURANT_CLOSED: "This restaurant is closed. Choose another or try later.",
    RESTAURANT_NOT_FOUND: "We couldn’t find that restaurant. Try a different search.",
    STALE_CART: "Your cart changed. Check the latest items and try again.",
    STALE_CONVERSATION: "Your conversation changed. Refresh to see the latest messages.",
    INVALID_INPUT: "Check your entries and try again.",
  }),
);
export function policyMessage(
  code: unknown,
  fallback = "Check your cart and preferences before continuing.",
) {
  return typeof code === "string" ? (reasons.get(code) ?? fallback) : fallback;
}
export const problem = (e: unknown) =>
  e instanceof CustomerError ? e.message : "Something went wrong. Please try again.";
function responseError(status: number, code: unknown) {
  if (status === 401) return "Sign in to continue.";
  if (status === 429) return "Please wait a minute before trying again.";
  if (status >= 500) return "We couldn’t complete that request. Please try again shortly.";
  return policyMessage(
    code,
    status === 404
      ? "We couldn’t find that. Refresh and try again."
      : status === 409
        ? "Something changed. Refresh and check the latest details."
        : "Check your details and try again.",
  );
}
export async function api(path: string, method = "GET", payload?: object, signal?: AbortSignal) {
  const r = await fetch("/api/" + path, {
    method,
    cache: "no-store",
    headers: { "X-CraveOS": "1", ...(payload ? { "content-type": "application/json" } : {}) },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
    ...(signal ? { signal } : {}),
  });
  if (r.status === 204) return null;
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new CustomerError(responseError(r.status, data?.error?.code));
  return data;
}
export function useData<T>(path: string | null, parse: (data: unknown) => T, interval = 0) {
  const [value, set] = useState<T>(),
    [error, setError] = useState(""),
    [key, refresh] = useState(0);
  const parser = useRef(parse);
  parser.current = parse;
  useEffect(() => {
    const c = new AbortController();
    let running = false;
    set(undefined);
    setError("");
    if (path === null) return;
    const resource = path;
    async function load() {
      if (running) return;
      running = true;
      try {
        const timeout = AbortSignal.timeout(20000);
        const result = parser.current(
          await api(resource, "GET", undefined, AbortSignal.any([c.signal, timeout])),
        );
        if (!c.signal.aborted) {
          set(result);
          setError("");
        }
      } catch (e) {
        if (!c.signal.aborted)
          setError(
            e instanceof DOMException && e.name === "TimeoutError"
              ? "This is taking longer than expected. Please try again."
              : problem(e),
          );
      } finally {
        running = false;
      }
    }
    void load();
    const t = interval ? setInterval(load, interval) : undefined;
    return () => {
      clearInterval(t);
      c.abort();
    };
  }, [path, key, interval]);
  return { value, error, reload: () => refresh((k) => k + 1), set };
}
export function Wait({
  error,
  area,
  retry,
}: {
  error: string;
  retry?: () => void;
  area?: "cart" | "orders" | "memory" | undefined;
}) {
  if (area && error === "Sign in to continue.") {
    const titles = {
      cart: ["Your cart", "Sign in to check your items and delivery address."],
      orders: ["Track your orders", "Sign in to track deliveries and see past orders."],
      memory: ["Your favourites", "Sign in to manage your food preferences."],
    } as const;
    const [title, description] = titles[area];
    return (
      <section className={"join-us join-" + area}>
        {area === "orders" ? <Courier /> : <Hamper />}
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
          <div className="row">
            <Link href="/login" className="btn primary">
              Sign in
            </Link>
            <Link className="underline" href="/signup">
              Create an account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return error ? (
    <p role="alert">
      {error}{" "}
      {retry && !error.startsWith("Sign") && (
        <button type="button" className="chip" onClick={retry}>
          Try again
        </button>
      )}
      {error.startsWith("Sign") && (
        <Link className="underline" href="/login">
          Sign in
        </Link>
      )}
    </p>
  ) : (
    <div className="shimmer" role="status" aria-label="Loading" />
  );
}
export function notify(message: string) {
  window.dispatchEvent(new CustomEvent("crave-message", { detail: message }));
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const outside = useRef(false);
  function onBackdrop(target: EventTarget, x: number, y: number) {
    if (!ref.current || target !== ref.current) return false;
    const box = ref.current.getBoundingClientRect();
    return x < box.left || x >= box.right || y < box.top || y >= box.bottom;
  }
  useEffect(() => {
    const d = ref.current!;
    const opener = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onPointerDown={(e) => {
        outside.current = onBackdrop(e.target, e.clientX, e.clientY);
      }}
      onClick={(e) => {
        if (outside.current && onBackdrop(e.target, e.clientX, e.clientY)) close();
        outside.current = false;
      }}
    >
      <div className="between mb-5">
        <h2>{title}</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function foodPhoto(name: string) {
  if (/biryani/i.test(name)) return "hero.png";
  if (/paneer/i.test(name)) return "paneer.webp";
  const file = /dosa|idli|south indian|vada|upma/i.test(name)
    ? "dosa"
    : /seafood|fish|prawn/i.test(name)
      ? "seafood"
      : /dessert|ice cream|cake|sweet|gulab|kulfi|rasmalai|chikki|custard|brownie/i.test(name)
        ? "dessert"
        : /healthy|salad|greens/i.test(name)
          ? "greens"
          : /street|chaat|samosa/i.test(name)
            ? "street"
            : /chinese|noodle|manchurian|schezwan|momo/i.test(name)
              ? "noodles"
              : "curry";
  return file + ".jpg";
}
export function RestaurantPhoto({
  photo,
  cuisine,
}: {
  photo: MenuPhoto | undefined;
  cuisine: string;
}) {
  const [failed, setFailed] = useState<string>();
  if (!photo || failed === photo.slug)
    return (
      <div className="food grid place-items-center" role="img" aria-label={cuisine + " menu"}>
        <Hamper />
      </div>
    );
  return (
    <Image
      className="food"
      src={"/food/menu/" + photo.slug + ".jpg"}
      width={960}
      height={600}
      alt={photo.name}
      onErrorCapture={() => setFailed(photo.slug)}
      ref={(image) => {
        if (image?.complete && !image.naturalWidth) setFailed(photo.slug);
      }}
      unoptimized
    />
  );
}

export function Food({ name }: { name: string }) {
  return (
    <Image
      className="food"
      src={"/food/" + foodPhoto(name)}
      width={940}
      height={720}
      alt="Illustrative food photography"
      unoptimized
    />
  );
}
export const illustration = "Photos are illustrative.";
