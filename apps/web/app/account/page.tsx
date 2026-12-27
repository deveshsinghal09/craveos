"use client";
import { FoodMap, type Point } from "../map";
import { foodLabel } from "../kit";
import { useEffect, useRef, useState, type FormEvent } from "react";
import "./account.css";
import { Mail, Eye, EyeOff } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  city,
  centers,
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
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-3">
        <City value={user?.city} />
        <label>
          Diet
          <select name="diet" defaultValue={user?.diet}>
            {diet.options.map((d) => (
              <option key={d} value={d}>
                {foodLabel(d)}
              </option>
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
  const [methods, setMethods] = useState({ google: false, email: false });
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const pending = useRef<Record<string, FormDataEntryValue> | null>(null);
  const [mode, choose] = useState<"password" | "email" | "setup" | "forgot" | "reset" | "register">(
    "password",
  );
  const [target, setTarget] = useState<{ email: string }>();
  const [show, toggle] = useState(false);
  const external = methods.google || methods.email;
  async function register(details: Record<string, FormDataEntryValue>) {
    const response = (await request("auth/signup", "POST", details)) as {
      verificationRequired?: boolean;
    };
    if (response.verificationRequired) {
      pending.current = details;
      setTarget({ email: String(details.email) });
      choose("register");
      return;
    }
    pending.current = null;
    setVerifiedEmail("");
    setTarget(undefined);
    choose("password");
    await load();
  }
  async function verify(data: object) {
    const result = (await request("auth/verify", "POST", data)) as {
      setup?: boolean;
      reset?: boolean;
      verifiedEmail?: string;
      passwordUnavailable?: boolean;
    };
    if (result.verifiedEmail) {
      const details = pending.current;
      pending.current = null;
      setTarget(undefined);
      setSignup(true);
      setVerifiedEmail(result.verifiedEmail);
      choose("password");
      if (details && String(details.email).toLowerCase() === result.verifiedEmail)
        await register(details);
      return;
    }
    if (result.reset || result.passwordUnavailable) {
      setTarget(undefined);
      setSignup(false);
      choose(result.reset ? "reset" : "password");
      if (result.passwordUnavailable) throw Error("no-password");
      return;
    }
    if (result.setup) {
      choose("setup");
      setTarget(undefined);
    } else {
      await load();
      router.replace("/genie");
    }
  }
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
        code === "no-password"
          ? "No password account found. Try Google or email sign-in."
          : code === "cancelled"
            ? "Sign-in was interrupted. Please try again."
            : code === "401" && (mode !== "password" || (path === "/login" && initializing))
              ? "Verification failed or expired. Start again or request another code."
              : code === "503"
                ? "Sign-in service unavailable. Please try again later."
                : code === "401"
                  ? user
                    ? "Your session expired. Sign in again."
                    : "Email or password is incorrect. Try again."
                  : code === "429"
                    ? "Too many attempts. Try again in a minute."
                    : code === "409"
                      ? "This account already exists. Try signing in."
                      : "Check your details and connection, then try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(location.search);
    const code = path === "/login" ? params.get("code") : null;
    const cancelled = path === "/login" && params.has("error");
    if (code || cancelled) history.replaceState(history.state, "", "/login");
    void run(async () => {
      setMethods(
        (await request("auth/providers").catch(() => ({
          google: false,
          email: false,
        }))) as typeof methods,
      );
      if (code) return verify({ code });
      if (cancelled) throw Error("cancelled");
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
              Your cravings.
              <br />
              Your rules.
            </h2>
            <small>Illustrative photography</small>
          </div>
        </div>
      )}
      <div className="account-inner">
        <div className="between">
          <span className="eyebrow">{user ? "Your account" : "CraveOS"}</span>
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
                  toggle(false);
                  setVerifiedEmail("");
                  setSignup(false);
                })
              }
            >
              Sign out
            </Button>
          )}
        </div>
        <h1 className="my-7 font-display text-5xl">
          {user
            ? "Your preferences"
            : mode === "reset"
              ? "Choose a new password"
              : mode === "forgot" && !target
                ? "Reset password"
                : mode === "setup"
                  ? "Finish your profile"
                  : target
                    ? "Check your inbox"
                    : signup
                      ? "Create account"
                      : "Sign in"}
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
        ) : mode === "forgot" && !target ? (
          <p>Enter the email you used to create your password account.</p>
        ) : mode === "reset" ? (
          <p>
            Changing your password signs you out on all devices and revokes your personal assistant
            tokens.
          </p>
        ) : verifiedEmail && signup && !target ? (
          <p>Email verified. Finish creating your account.</p>
        ) : mode === "setup" ? (
          <p>Choose your delivery city and diet.</p>
        ) : target ? (
          <p role="status">
            Within 10 minutes, open the link in this browser or enter the code we emailed you.
          </p>
        ) : null}
        {!user &&
          external &&
          !target &&
          (mode === "password" || mode === "email") &&
          !verifiedEmail && (
            <div className="login-options">
              {methods.google && (
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const res = (await request("auth/google", "POST")) as { redirect: string };
                      location.assign(res.redirect);
                    })
                  }
                >
                  <strong aria-hidden="true">G</strong> Continue with Google
                </button>
              )}
              {methods.email && (
                <button
                  aria-pressed={mode === "email"}
                  disabled={busy}
                  onClick={() => {
                    choose(mode === "email" ? "password" : "email");
                    setMessage("");
                  }}
                >
                  <Mail size={18} />
                  Email sign-in
                </button>
              )}
              {mode !== "password" && (
                <button
                  disabled={busy}
                  onClick={() => {
                    choose("password");
                    setMessage("");
                  }}
                >
                  Use a password
                </button>
              )}
            </div>
          )}
        <p role="status" className="bg-transparent py-2 font-bold">
          {busy ? "Working…" : message}
        </p>
        {!user && mode === "reset" ? (
          <form
            onSubmit={(e) => {
              const data = form(e);
              if (data.get("password") !== data.get("repeat")) {
                setMessage("Passwords don’t match. Try again.");
                return;
              }
              void run(async () => {
                await request("auth/reset-password", "POST", { password: data.get("password") });
                choose("password");
                toggle(false);
                window.dispatchEvent(new Event("crave-session"));
              }, "Password changed. Sign in with your new password.");
            }}
          >
            <label>
              New password (12–128 characters)
              <input
                required
                name="password"
                type="password"
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
              />
            </label>
            <label>
              Confirm new password
              <input
                required
                name="repeat"
                type="password"
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
              />
            </label>
            <Button disabled={busy}>Save new password</Button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                choose("password");
                setMessage("");
              }}
            >
              Back to sign in
            </button>
          </form>
        ) : !user && mode !== "password" ? (
          <form
            key={mode + String(!!target)}
            onSubmit={(e) => {
              const data = form(e);
              void run(async () => {
                if (mode === "setup") {
                  await request("auth/finish", "POST", Object.fromEntries(data));
                  choose("password");
                  await load();
                  return;
                }
                if (target) return verify({ destination: target, token: data.get("token") });
                const address = { email: String(data.get("email")).trim() };
                await request(
                  mode === "forgot" ? "auth/forgot-password" : "auth/code",
                  "POST",
                  address,
                );
                setTarget(address);
              });
            }}
          >
            {mode === "setup" ? (
              <Personal user={null} />
            ) : target ? (
              <label>
                Verification code
                <input
                  required
                  name="token"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6,10}"
                />
              </label>
            ) : (
              <label>
                Email
                <input type="email" required name="email" autoComplete="email" />
              </label>
            )}
            <Button disabled={busy}>
              {mode === "setup"
                ? "Save profile"
                : target
                  ? "Verify code"
                  : mode === "forgot"
                    ? "Send reset email"
                    : "Send sign-in email"}
            </Button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                pending.current = null;
                setSignup(false);
                choose("password");
                setTarget(undefined);
                setMessage("");
              }}
            >
              Back to sign in
            </button>
          </form>
        ) : !user ? (
          <form
            key={String(signup) + verifiedEmail}
            onSubmit={(e) => {
              const data = form(e);
              void run(async () => {
                if (signup) return register(Object.fromEntries(data));
                await request("auth/login", "POST", Object.fromEntries(data));
                await load();
                if (!signup && path === "/login") router.replace("/genie");
              }, "");
            }}
          >
            <label>
              Email
              <input
                name="email"
                required
                type="email"
                autoComplete="email"
                defaultValue={signup ? verifiedEmail : ""}
                readOnly={signup && !!verifiedEmail}
              />
            </label>
            <label>
              Password (12–128 characters)
              <span className="pass-field">
                <input
                  required
                  name="password"
                  type={show ? "text" : "password"}
                  minLength={12}
                  maxLength={128}
                  autoComplete={signup ? "new-password" : "current-password"}
                />
              </span>
            </label>
            <button
              type="button"
              className="peek"
              aria-pressed={show}
              onClick={() => toggle(!show)}
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}{" "}
              {show ? "Hide password" : "Show password"}
            </button>
            {!signup && (
              <button
                className="cursor-pointer underline"
                type="button"
                disabled={busy}
                onClick={() => {
                  choose("forgot");
                  toggle(false);
                  setMessage("");
                }}
              >
                Forgot password?
              </button>
            )}
            {signup && <Personal user={null} />}
            <Button disabled={busy}>{signup ? "Create account" : "Sign in"}</Button>
            <button
              type="button"
              className="cursor-pointer underline"
              onClick={() => {
                toggle(false);
                setVerifiedEmail("");
                setSignup(!signup);
                setMessage("");
              }}
            >
              {signup ? "Already have an account? Sign in" : "Create an account"}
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
                Address label
                <input
                  required
                  maxLength={60}
                  name="label"
                  placeholder="Home or work"
                  defaultValue={editing?.label}
                />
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
              <AddressPin initial={editing} home={user.city} />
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

function AddressPin({ initial, home }: { initial: Address | undefined; home: Profile["city"] }) {
  const [town, setTown] = useState(initial?.city ?? home);
  return (
    <>
      <label>
        City
        <select name="city" value={town} onChange={(e) => setTown(city.parse(e.target.value))}>
          {city.options.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <LocationButton
        key={town}
        town={town}
        initial={town === initial?.city ? initial : undefined}
      />
    </>
  );
}
function LocationButton({
  town,
  initial,
}: {
  town: Profile["city"];
  initial: Address | undefined;
}) {
  const [open, show] = useState(false);
  const [lat, setLat] = useState(initial?.lat.toString() ?? "");
  const [lng, setLng] = useState(initial?.lng.toString() ?? "");
  const revision = useRef(0);
  const [status, setStatus] = useState("");
  const [locating, setLocating] = useState(false);
  function pin(p: Point) {
    revision.current++;
    setLat(p.lat.toFixed(6));
    setLng(p.lng.toFixed(6));
    setStatus("Delivery pin selected. Check the street address before saving.");
  }
  const valid =
    lat !== "" && lng !== "" && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180;
  return (
    <>
      <button type="button" className="btn" aria-expanded={open} onClick={() => show(!open)}>
        {open ? "Hide map" : "Choose on map"}
      </button>
      {open && (
        <div className="min-w-0">
          <p>Tap the map to set your delivery pin in {town}.</p>
          <FoodMap
            center={centers[town]}
            pick={pin}
            location={valid ? { lat: Number(lat), lng: Number(lng) } : undefined}
          />
        </div>
      )}
      <button
        type="button"
        className="btn"
        disabled={locating}
        onClick={() => {
          const request = revision.current;
          function fail() {
            setLocating(false);
            if (request === revision.current)
              setStatus("Location unavailable. Choose on the map or enter coordinates below.");
          }
          if (!navigator.geolocation) return fail();
          setLocating(true);
          navigator.geolocation.getCurrentPosition(
            ({ coords }) => {
              setLocating(false);
              if (request === revision.current)
                pin({ lat: coords.latitude, lng: coords.longitude });
            },
            fail,
            { timeout: 10000 },
          );
        }}
      >
        {locating ? "Finding your location…" : "Use my current location"}
      </button>
      {status && <p role="status">{status}</p>}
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
            value={lat}
            onChange={(e) => {
              revision.current++;
              setStatus("");
              setLat(e.target.value);
            }}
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
            value={lng}
            onChange={(e) => {
              revision.current++;
              setStatus("");
              setLng(e.target.value);
            }}
          />
        </label>
      </div>
    </>
  );
}
