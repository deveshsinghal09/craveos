import { notFound } from "next/navigation";
import { connection } from "next/server";
import Workspace from "./workspace";

export default async function InternalPage() {
  await connection();
  if (process.env.CRAVEOS_INTERNAL_TOOLS !== "1") notFound();
  return <Workspace />;
}
