"use client";
import Link from "next/link";
import Image from "next/image";
import { chickenCourses } from "./courses";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Moon, Sun, Menu, Search, UserRound, ArrowRight } from "lucide-react";
import { cartView } from "@craveos/contracts";
import { LiveProvider, useLive, useProfile, useFoodDiscovery } from "./live";
import { Basket } from "./basket";
import { Modal, useData, Food } from "./kit";
import "./shell.css";

export const browse = [
  ["/explore", "All restaurants"],
  ["/genie", "Ask Genie"],
  ["/together", "Crave Together"],
  ["/orders", "My orders"],
  ["/cart", "View cart"],
] as const;
export const resources = [
  ["/shield", "Crave Shield"],
  ["/settings", "Preferences"],
] as const;
const picks = ["South Indian", "Chinese", "Street Food", "Healthy", "Desserts"];
function MenuPicks() {
  const { meat, seafood } = useFoodDiscovery();
  return (
    <>
      <strong>Browse the menu</strong>
      <div className="menu-grid">
        {picks.map((label) => (
          <a key={label} href={"/explore?q=" + encodeURIComponent(label)}>
            <Food name={label} />
            {label}
          </a>
        ))}
      </div>
      {meat && (
        <div className="menu-meat">
          <strong>Non-veg</strong>
          <div className="menu-grid">
            {chickenCourses.map(({ name, q, photo }) => (
              <a key={name} href={"/explore?q=" + encodeURIComponent(q)}>
                <Image unoptimized src={"/food/" + photo} alt="" width={180} height={110} />
                {name === "Chicken tikka" ? "Tikka & more chicken" : name}
              </a>
            ))}
            <a href="/explore?q=Mutton%20Biryani">
              <Food name="Mutton Biryani" />
              Mutton biryani
            </a>
            {seafood && (
              <a href="/explore?q=Seafood">
                <Food name="Seafood" />
                Seafood
              </a>
            )}
          </div>
        </div>
      )}
    </>
  );
}
export function Brand() {
  return (
    <Link className="g-logo" href="/" aria-label="CraveOS home">
      <svg viewBox="0 0 562 104" aria-hidden="true" fill="currentColor" fillRule="evenodd">
        <path d="M69 10Q59 1 40 1C13 1 1 23 1 52S15 103 40 103Q62 103 72 84C79 70 65 62 58 76C49 94 26 95 26 52C26 10 44 7 53 22L59 34Q65 43 72 37Q75 34 73 21Z" />
        <path d="M83 3H125C159 3 163 43 137 53Q147 57 150 71L154 84C157 94 167 87 167 96Q167 101 160 101H141Q134 101 131 91L124 69Q122 61 116 61H110V81C110 94 122 87 122 96Q122 101 116 101H83C74 101 74 92 81 90Q87 88 87 81V23C87 11 76 18 76 9Q76 3 83 3ZM110 23V47H117C138 47 137 17 119 17H115Q110 17 110 23Z" />
        <path d="M169 101Q158 101 161 94C163 88 171 94 175 79L192 25C195 11 184 17 184 9Q184 3 191 3H223Q229 3 231 10L252 82C255 93 264 88 264 96Q264 101 257 101H221C213 101 212 92 219 90Q226 88 223 79L221 73H192L190 81C187 93 199 87 199 96Q199 101 193 101ZM197 58H217L207 24Z" />
        <path d="M244 3H277C286 3 285 13 279 14Q272 15 275 25L291 78L306 25C310 11 297 18 297 9Q297 3 303 3H329Q335 3 335 9C335 16 327 11 323 24L301 94Q299 101 292 101H280Q274 101 271 93L248 22C245 12 237 17 237 9Q237 3 244 3Z" />
        <path d="M342 3H396Q402 3 403 10L405 29C406 38 395 39 392 31Q388 17 377 17H371Q368 17 368 23V44H372C381 44 377 33 385 33Q390 33 390 40V64C390 73 381 73 379 66Q378 58 372 58H368V79Q368 87 374 87H379Q390 87 394 72C397 64 407 65 406 74L404 94Q403 101 397 101H342C334 101 334 92 340 90Q345 88 345 81V23C345 12 335 17 335 9Q335 3 342 3Z" />
        <path d="M448 1C396 1 396 103 448 103S500 1 448 1ZM448 15C466 15 467 89 448 89S430 15 448 15Z" />
        <path d="M556 10Q553 2 533 1C492 -2 479 39 507 56C520 65 539 66 539 78C539 93 517 92 508 78L502 68C498 62 489 64 490 72L493 92Q498 102 522 103C563 106 574 63 546 45C533 37 514 35 514 24C514 11 533 11 541 26L546 34C551 40 559 38 558 30Z" />
      </svg>
    </Link>
  );
}
function MenuLinks({ group }: { group: readonly (readonly [string, string])[] }) {
  const path = usePathname();
  return (
    <div>
      {group.map(([href, name]) => (
        <Link href={href} key={href} aria-current={href === path ? "page" : undefined}>
          {name}
        </Link>
      ))}
    </div>
  );
}
function Browse() {
  const [open, show] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="g-browse"
      onMouseLeave={() => show(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          show(false);
          trigger.current?.focus();
        }
      }}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) show(false);
      }}
    >
      <button
        ref={trigger}
        aria-controls="g-aisles"
        aria-expanded={open}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") show(true);
        }}
        onClick={(e) => show(e.detail && matchMedia("(hover:hover)").matches ? true : !open)}
      >
        Explore
      </button>
      <div id="g-aisles" hidden={!open}>
        <div>
          <strong>Order food</strong>
          <MenuLinks group={browse} />
        </div>
        <div>
          <strong>CraveOS</strong>
          <MenuLinks group={resources} />
        </div>
        <div>
          <MenuPicks />
        </div>
      </div>
    </div>
  );
}
function Count({ version }: { version: number }) {
  const signal = useLive()?.cart;
  const { value, reload } = useData("cart", cartView.parse, 15000);
  useEffect(() => {
    if (version || signal !== undefined) reload();
  }, [version, signal]);
  return <>{value ? "[" + value.items.reduce((n, i) => n + i.quantity, 0) + "]" : "[…]"}</>;
}
function Navigation({ path }: { path: string }) {
  const { meat, seafood } = useFoodDiscovery();
  const [scrolled, set] = useState(false),
    [panel, open] = useState<"Search" | "Your cart" | "Navigation" | null>(null),
    [version, update] = useState(0);
  const user = useProfile();
  useEffect(() => {
    const scroll = () => set(window.scrollY > 40);
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
    };
  }, []);
  return (
    <>
      <header className={"g-top" + (scrolled || path !== "/" ? " g-solid" : "")}>
        <button
          className="g-mobile"
          aria-label="Open navigation"
          onClick={() => open("Navigation")}
        >
          <Menu />
        </button>
        <Brand />
        <nav aria-label="Main">
          <Browse />
          <Link href="/genie">Genie</Link>
          <Link href="/together">Together</Link>
          <Link href="/orders">Orders</Link>
        </nav>
        <button className="g-round" aria-label="Search" onClick={() => open("Search")}>
          <Search />
        </button>
        <Link
          className="g-round g-account"
          href={user ? "/account" : "/login"}
          aria-label={user ? "Account" : "Sign in"}
        >
          <UserRound />
        </Link>
        {path !== "/settings" && <Theme />}
        <Link
          className="g-cart"
          href="/cart"
          aria-label="Cart"
          onClick={(e) => {
            if (
              !e.metaKey &&
              !e.ctrlKey &&
              !e.shiftKey &&
              !e.altKey &&
              path !== "/cart" &&
              !path.startsWith("/genie")
            ) {
              e.preventDefault();
              open("Your cart");
            }
          }}
        >
          <span>Cart</span>
          {user ? <Count version={version} /> : "[0]"}
        </Link>
      </header>
      {panel && (
        <div
          className="shop-drawer"
          onKeyDown={(e) => {
            if (e.key === "Escape" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              open(null);
            }
          }}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) open(null);
          }}
        >
          <Modal title={panel} close={() => open(null)}>
            {panel === "Navigation" ? (
              <>
                <div className="g-links">
                  <MenuLinks group={browse} />
                  <MenuLinks group={resources} />
                </div>
                <div className="g-picks">
                  <MenuPicks />
                </div>
              </>
            ) : panel === "Search" ? (
              <>
                <form action="/explore" method="get" className="find-meal">
                  <input
                    autoFocus
                    type="search"
                    aria-label="Dish or restaurant"
                    name="q"
                    placeholder="Dish or restaurant"
                    required
                    maxLength={100}
                    className="field"
                  />
                  <button className="btn primary" aria-label="Search menus">
                    <ArrowRight />
                  </button>
                </form>
                <div className="g-links">
                  {[
                    ...picks,
                    ...(meat ? ["Chicken", "Chicken Biryani", "Mutton Biryani"] : []),
                    ...(seafood ? ["Seafood"] : []),
                  ].map((name) => (
                    <a href={"/explore?q=" + encodeURIComponent(name)} key={name}>
                      {name}
                    </a>
                  ))}
                  <Link href="/explore">All restaurants</Link>
                </div>
              </>
            ) : user ? (
              <>
                <Basket changed={() => update((x) => x + 1)} />
                <Link className="btn mt-5" href="/cart">
                  View full cart
                </Link>
              </>
            ) : (
              <div className="g-empty">
                <p>Sign in to see your cart.</p>
                <Link href="/login" className="btn primary">
                  Sign in
                </Link>
                <Link href="/signup">Create account</Link>
              </div>
            )}
          </Modal>
        </div>
      )}
    </>
  );
}
export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(),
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
  return (
    <LiveProvider>
      <a href="#content" className="skip">
        Skip to content
      </a>
      <Navigation path={path} key={path} />
      <div
        id="content"
        tabIndex={-1}
        className={path === "/" ? "" : path === "/genie" ? "chatspace" : "canvas"}
      >
        {children}
      </div>
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </LiveProvider>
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
export function Title({
  title,
  tag,
  children,
}: {
  title: string;
  tag?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <header className="between title">
      <div>
        {tag && <span className="eyebrow">{tag}</span>}
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}
