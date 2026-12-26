import { Menu } from "../../catalog";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ city?: string; dish?: string }>;
}) {
  return (
    <Menu
      dish={(await searchParams).dish}
      id={(await params).id}
      town={(await searchParams).city ?? ""}
    />
  );
}
