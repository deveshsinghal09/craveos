import { Explore } from "../catalog";
export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const term = ((Array.isArray(q) ? q[0] : q) ?? "").slice(0, 100);
  return <Explore key={term} initialQuery={term} />;
}
