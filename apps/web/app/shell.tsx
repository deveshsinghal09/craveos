"use client";
import { LiveProvider } from "./live";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Sparkles,
  Compass,
  ShoppingBag,
  ReceiptText,
  Users,
  ShieldCheck,
  Unplug,
  ChartNoAxesCombined,
  Settings,
  Menu,
  Moon,
  Sun,
  UserRound,
} from "lucide-react";
import { cartView } from "@craveos/contracts";
import { Modal, useData } from "./kit";
import "./shell.css";
const items = [
  ["/genie", "Genie", Sparkles],
  ["/explore", "Explore", Compass],
  ["/cart", "Cart", ShoppingBag],
  ["/orders", "Orders", ReceiptText],
  ["/together", "Crave Together", Users],
  ["/shield", "Crave Shield", ShieldCheck],
  ["/connect", "MCP Connect", Unplug],
  ["/evaluations", "Evaluations", ChartNoAxesCombined],
  ["/settings", "Settings", Settings],
  ["/account", "My account", UserRound],
] as const;
export function Brand() {
  return (
    <Link className="wordmark" href="/">
      <span className="brandType">CraveOS</span>
      <small>Powered by Twiggy</small>
    </Link>
  );
}
export function Theme() {
  const [dark, set] = useState(false);
  useEffect(() => {
    const sync = () => set(document.documentElement.dataset.theme === "dark");
    sync();
    window.addEventListener("theme-change", sync);
    return () => window.removeEventListener("theme-change", sync);
  }, []);
  return (
    <button
      className="icon"
      aria-label={dark ? "Light theme" : "Dark theme"}
      onClick={() => {
        const theme = dark ? "light" : "dark";
        document.documentElement.dataset.theme = theme;
        window.dispatchEvent(new Event("theme-change"));
        try {
          localStorage.setItem("crave-theme", theme);
        } catch {
          /* Private browsing may disable storage. */
        }
      }}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
function CartLink() {
  const { value } = useData("cart", cartView.parse, 15000);
  const quantity = value?.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <Link href="/cart" className="cartPill">
      Cart {quantity !== undefined && <span>[{quantity}]</span>}
    </Link>
  );
}
function AccountLink() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let request: AbortController | undefined;
    const check = () => {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      void fetch("/api/profile", { cache: "no-store", signal: controller.signal })
        .then((res) => {
          if (!controller.signal.aborted) setSignedIn(res.ok);
        })
        .catch(() => {
          if (!controller.signal.aborted) setSignedIn(false);
        });
    };
    check();
    window.addEventListener("focus", check);
    return () => {
      request?.abort();
      window.removeEventListener("focus", check);
    };
  }, []);
  return (
    <>
      <Link className="signin" href={signedIn ? "/account" : "/login"}>
        {signedIn ? "Account" : "Sign in"}
      </Link>
      {signedIn ? (
        <CartLink />
      ) : (
        <Link className="cartPill" href="/cart">
          Cart
        </Link>
      )}
    </>
  );
}
export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(),
    [opened, open] = useState(false),
    [toast, show] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      show((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => show(""), 4200);
    };
    window.addEventListener("crave-message", on);
    return () => {
      window.removeEventListener("crave-message", on);
      clearTimeout(timer);
    };
  }, []);
  if (path === "/" && process.env.NEXT_PUBLIC_LOCAL_STORE === "1") return <>{children}</>;
  const nav = (
    <nav aria-label="Main" className="links">
      {items.map(([href, label, Icon]) => (
        <Link
          key={href}
          href={href}
          onClick={() => open(false)}
          aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}
        >
          <Icon size={18} />
          {label}
        </Link>
      ))}
    </nav>
  );
  const menu = (
    <button className="icon compact" aria-label="Open navigation" onClick={() => open(true)}>
      <Menu size={20} />
    </button>
  );
  return (
    <>
      <a href="#content" className="skip">
        Skip to content
      </a>
      {path === "/" ? (
        <>
          <header className="topline">
            <Brand />
            <nav>
              <Link href="/explore">Explore</Link>
              <a href="#how">How it works</a>
              <Link href="/genie">Genie</Link>
              <Link href="/connect">MCP Connect</Link>
            </nav>
            <div className="row">
              <Theme />
              <AccountLink />

              {menu}
            </div>
          </header>
          <div id="content" tabIndex={-1}>
            <LiveProvider>{children}</LiveProvider>
          </div>
        </>
      ) : (
        <div className="workspace">
          <aside className="rail">
            <Brand />
            {nav}
            <div id="threadSlot" />
            <div className="row mt-auto">
              <Theme />
              <span className="hint">Appearance</span>
            </div>
          </aside>
          <header className="mobilebar">
            <Brand />
            <div className="row">
              <Theme />
              {menu}
            </div>
          </header>
          {path !== "/genie" && (
            <nav className="dock" aria-label="Quick navigation">
              {items.slice(0, 4).map(([href, label, Icon]) => (
                <Link key={href} aria-current={path === href ? "page" : undefined} href={href}>
                  <Icon size={18} />
                  {label}
                </Link>
              ))}
            </nav>
          )}
          <div id="content" tabIndex={-1} className={path === "/genie" ? "chatspace" : "canvas"}>
            <LiveProvider>{children}</LiveProvider>
          </div>
        </div>
      )}
      {opened && (
        <Modal title="Navigation" close={() => open(false)}>
          {nav}
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </>
  );
}
export function Title({
  title,
  tag,
  children,
}: {
  title: string;
  tag: string;
  children?: ReactNode;
}) {
  return (
    <header className="between title">
      <div>
        <span className="eyebrow">{tag}</span>
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}
