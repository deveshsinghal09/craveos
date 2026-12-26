import { NetworkPanel } from "../network";
import { connection } from "next/server";
import Safety from "./safety";
import Checks from "./checks";
export default async function Shield() {
  await connection();
  return (
    <Safety>
      {process.env.CRAVEOS_INTERNAL_TOOLS === "1" ? <Checks /> : <NetworkPanel shield />}
    </Safety>
  );
}
