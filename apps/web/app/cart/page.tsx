import { Title } from "../shell";
import { Basket } from "../basket";
import Link from "next/link";
export default function Cart() {
  return (
    <main className="mx-auto max-w-2xl">
      <Title title="Your cart" tag="Personal order">
        <Link className="chip" href="/explore">
          Explore menus ↗
        </Link>
      </Title>
      <div className="panel">
        <Basket />
      </div>
    </main>
  );
}
