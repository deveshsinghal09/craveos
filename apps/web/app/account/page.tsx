"use client";
import { useEffect, useState, type FormEvent } from "react";
import "./account.css";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  city,
  diet,
  allergen,
  profile,
  savedAddress,
  type Address,
  type Profile,
} from "@craveos/contracts";
import { Button } from "@craveos/ui";

async function request(path: string, method = "GET", body?: object): Promise<unknown> {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "x-craveos": "1", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw Error(String(response.status));
  return response.status === 204 ? null : response.json();
}
function City({ value }: { value: string | undefined }) {
  return (
    <label>
      City
      <select name="city" defaultValue={value}>
        {city.options.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </label>
  );
}
function Personal({ user }: { user: Profile | null }) {
  return (
    <>
      <label>
        Display name
        <input required maxLength={80} name="displayName" defaultValue={user?.displayName} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <City value={user?.city} />
        <label>
          Diet
          <select name="diet" defaultValue={user?.diet}>
            {diet.options.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}
function form(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return new FormData(e.currentTarget);
}
export default function Account() {
  const [user, setUser] = useState<Profile | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [editing, setEditing] = useState<Address>();
  const path = usePathname();
  const router = useRouter();
  const [signup, setSignup] = useState(path === "/signup");
  const [message, setMessage] = useState("");
  const [initializing, setInitializing] = useState(true);
  const [busy, setBusy] = useState(true);
  async function load() {
    const current = profile.parse(await request("profile"));
    const list = savedAddress.array().parse(await request("addresses"));
    setUser(current);
    window.dispatchEvent(new Event("crave-session"));
    setAddresses(list);
    setEditing(undefined);
  }
  async function run(work: () => Promise<void>, success = "") {
    setBusy(true);
    setMessage("");
    try {
      await work();
      setMessage(success);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (code === "401") {
        setUser(null);
        setAddresses([]);
        setEditing(undefined);
      }
      setMessage(
        code === "401"
          ? user
            ? "Your session expired. Sign in again."
            : "Email or password is incorrect. Try again or create an account."
          : code === "429"
            ? "Too many attempts. Try again in a minute."
            : code === "409"
              ? "This account already exists. Try signing in."
              : "Could not save or load your details. Check your entries and connection.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void run(async () => {
      try {
        await load();
      } catch (e) {
        if (!(e instanceof Error && e.message === "401")) throw e;
      }
    }).finally(() => setInitializing(false));
  }, []);
  if (initializing)
    return (
      <main className="account profile-page">
        <div className="shimmer" role="status" aria-label="Loading account" />
      </main>
    );
  return (
    <main className={user ? "account profile-page" : "account access-page"}>
      {!user && (
        <div className="access-photo">
          <div>
            <span>POWERED BY TWIGGY</span>
            <h2>
              Good food.
              <br />
              On your terms.
            </h2>
            <small>Illustrative photography</small>
          </div>
        </div>
      )}
      <div className="account-inner">
        <div className="between">
          <span className="eyebrow">{user ? "Your account" : "Welcome to CraveOS"}</span>
          {user && (
            <Button
              disabled={busy}
              variant="choice"
              onClick={() =>
                run(async () => {
                  await request("auth/logout", "POST");
                  window.dispatchEvent(new Event("crave-session"));
                  setUser(null);
                  setEditing(undefined);
                  setAddresses([]);
                  setSignup(false);
                })
              }
            >
              Sign out
            </Button>
          )}
        </div>
        <h1 className="my-7 font-display text-5xl">
          {user ? "Your preferences" : signup ? "Create account" : "Sign in"}
        </h1>
        {user ? (
          <div className="row">
            <Link className="chip" href="/genie">
              Open Genie ↗
            </Link>
            <a href="#addresses" className="chip">
              Delivery addresses
            </a>
          </div>
        ) : (
          <p className="muted">
            {signup
              ? "Set up your city and diet, then choose allergens and a budget."
              : "Sign in to order with Genie and manage your food preferences."}
          </p>
        )}
        <p role="status" className="bg-transparent py-2 font-bold">
          {busy ? "Working…" : message}
        </p>
        {!user ? (
          <form
            key={String(signup)}
            onSubmit={(e) => {
              const data = form(e);
              void run(
                async () => {
                  await request(
                    signup ? "auth/signup" : "auth/login",
                    "POST",
                    Object.fromEntries(data),
                  );
                  await load();
                  if (!signup && path === "/login") router.replace("/genie");
                },
                signup ? "Next, set your budget, allergens and delivery address." : "",
              );
            }}
          >
            <label>
              Email
              <input name="email" required type="email" autoComplete="email" />
            </label>
            <label>
              Password (12–128 characters)
              <input
                required
                name="password"
                type="password"
                minLength={12}
                maxLength={128}
                autoComplete={signup ? "new-password" : "current-password"}
              />
            </label>
            {signup && <Personal user={null} />}
            <Button disabled={busy}>{signup ? "Create account" : "Sign in"}</Button>
            <button
              type="button"
              className="cursor-pointer underline"
              onClick={() => {
                setSignup(!signup);
                setMessage("");
              }}
            >
              {signup ? "Already registered? Sign in" : "Create an account"}
            </button>
          </form>
        ) : (
          <>
            <form
              onSubmit={(e) => {
                const data = form(e);
                void run(async () => {
                  setUser(
                    profile.parse(
                      await request("profile", "PATCH", {
                        ...Object.fromEntries(data),
                        allergens: data.getAll("allergens"),
                        budget: data.get("budget") ? Number(data.get("budget")) : null,
                      }),
                    ),
                  );
                  window.dispatchEvent(new Event("crave-session"));
                }, "Preferences saved.");
              }}
            >
              <Personal user={user} />
              <label>
                Default budget in ₹ (optional)
                <input
                  name="budget"
                  type="number"
                  min={1}
                  max={21474836}
                  defaultValue={user.budget ?? ""}
                />
              </label>
              <fieldset>
                <legend>Allergens to avoid</legend>
                <div className="flex flex-wrap gap-3 py-2">
                  {allergen.options.map((a) => (
                    <label key={a}>
                      <input
                        type="checkbox"
                        name="allergens"
                        value={a}
                        defaultChecked={user.allergens.includes(a)}
                      />{" "}
                      {a.replace("_", " ")}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Button disabled={busy}>Save preferences</Button>
            </form>
            <h2 id="addresses" className="my-6 font-display text-3xl">
              Delivery addresses
            </h2>
            {addresses.map((a) => (
              <div key={a.id} className="mb-4 rounded-xl bg-mint p-4 wrap-anywhere">
                <strong>{a.label}</strong>
                <p>
                  {a.addressLine}, {a.city}
                </p>
                <div className="mt-2 flex gap-2">
                  <Button variant="choice" disabled={busy} onClick={() => setEditing(a)}>
                    Edit
                  </Button>
                  <Button
                    variant="choice"
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Remove this address?"))
                        void run(async () => {
                          await request("addresses/" + a.id, "DELETE");
                          await load();
                        }, "Address removed.");
                    }}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
            <form
              key={editing?.id ?? addresses.length}
              onSubmit={(e) => {
                const data = form(e);
                void run(async () => {
                  await request(
                    editing ? "addresses/" + editing.id : "addresses",
                    editing ? "PUT" : "POST",
                    {
                      ...Object.fromEntries(data),
                      lat: Number(data.get("lat")),
                      lng: Number(data.get("lng")),
                    },
                  );
                  await load();
                }, "Address saved.");
              }}
            >
              <label>
                Label
                <input required maxLength={60} name="label" defaultValue={editing?.label} />
              </label>
              <label>
                Street address
                <input
                  required
                  maxLength={300}
                  name="addressLine"
                  defaultValue={editing?.addressLine}
                />
              </label>
              <City value={editing?.city ?? user.city} />
              <div className="grid grid-cols-2 gap-3">
                <label>
                  Latitude
                  <input
                    required
                    name="lat"
                    type="number"
                    min="-90"
                    max="90"
                    step="any"
                    defaultValue={editing?.lat}
                  />
                </label>
                <label>
                  Longitude
                  <input
                    required
                    name="lng"
                    type="number"
                    min="-180"
                    max="180"
                    step="any"
                    defaultValue={editing?.lng}
                  />
                </label>
              </div>
              <Button disabled={busy}>{editing ? "Update address" : "Add address"}</Button>
              {editing && (
                <Button variant="choice" type="button" onClick={() => setEditing(undefined)}>
                  Cancel
                </Button>
              )}
            </form>
          </>
        )}
      </div>
    </main>
  );
}
