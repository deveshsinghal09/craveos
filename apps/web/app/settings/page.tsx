import Memory from "./memory";
import Link from "next/link";
import { Theme, Title } from "../shell";
export default function Settings() {
  return (
    <main>
      <Title title="Settings" />
      <div className="stack settingsList">
        <section className="panel between">
          <div>
            <h2>Appearance</h2>
          </div>
          <Theme />
        </section>

        <Link className="panel stack" href="/account">
          <h2>Food preferences ↗</h2>
          <p>Edit your diet, allergens and budget.</p>
        </Link>
        <Link className="panel stack" href="/account#addresses">
          <h2>Delivery addresses ↗</h2>
        </Link>
        <Memory />
      </div>
    </main>
  );
}
