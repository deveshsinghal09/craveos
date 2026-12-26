import Memory from "./memory";
import Link from "next/link";
import { Theme, Title } from "../shell";
export default function Settings() {
  return (
    <main>
      <Title tag="Preferences" title="Settings" />
      <div className="stack settingsList">
        <section className="panel between">
          <div>
            <h2>Appearance</h2>
            <p className="muted">Switch light and dark mode on this device.</p>
          </div>
          <Theme />
        </section>

        <Link className="panel stack" href="/account">
          <h2>Food preferences ↗</h2>
          <p>Edit your diet, allergens and budget.</p>
        </Link>
        <Link className="panel stack" href="/account#addresses">
          <h2>Delivery addresses ↗</h2>
          <p>Add or edit a delivery address.</p>
        </Link>
        <Memory />
      </div>
    </main>
  );
}
