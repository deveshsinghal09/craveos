"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
export const money = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const problem = (e: unknown) => (e instanceof Error ? e.message : "Please try again.");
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
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "Sign in to continue."
        : String(data?.error?.code ?? "Request failed")
            .replaceAll("_", " ")
            .toLowerCase(),
    );
  return data;
}
export function useData<T>(path: string, parse: (data: unknown) => T, interval = 0) {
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
    async function load() {
      if (running) return;
      running = true;
      try {
        const result = parser.current(await api(path, "GET", undefined, c.signal));
        if (!c.signal.aborted) {
          set(result);
          setError("");
        }
      } catch (e) {
        if (!c.signal.aborted) setError(problem(e));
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
export function Wait({ error }: { error: string }) {
  return error ? (
    <p role="alert">
      {error}{" "}
      {error.startsWith("Sign") && (
        <Link className="underline" href="/account">
          My account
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
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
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
export function Food({ name }: { name: string }) {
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
  return (
    <Image
      className="food"
      src={"/food/" + file + ".jpg"}
      width={940}
      height={720}
      alt="Illustrative food photography"
      unoptimized
    />
  );
}
export const illustration = "Illustrative images only. Actual dishes and presentation may vary.";
