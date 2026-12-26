import Genie from "./workspace";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string }>;
}) {
  const params = await searchParams;
  return <Genie inspect={process.env.CRAVEOS_INTERNAL_TOOLS === "1" && params.activity === "1"} />;
}
