"use client";
import Link from "next/link";
export default function PageError({ reset }: { reset: () => void }) {
  return (
    <main className="stack">
      <h1>This page couldn’t load</h1>
      <p role="alert">If you just placed an order, check your order history before trying again.</p>
      <div className="row">
        <button className="btn primary" onClick={reset}>
          Try again
        </button>
        <Link href="/orders">My orders</Link>
      </div>
    </main>
  );
}
