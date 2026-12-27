import Link from "next/link";
export default function Missing() {
  return (
    <main className="stack mx-auto max-w-xl text-center py-16 justify-items-center">
      <h1>We couldn’t find that page</h1>
      <p>The link may have changed.</p>
      <Link className="btn primary" href="/explore">
        Explore restaurants
      </Link>
    </main>
  );
}
