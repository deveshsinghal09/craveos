"use client";

import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import { Search, UserRound, Menu, X, Pause, Play, ArrowLeft, ArrowRight } from "lucide-react";
import "./store.css";

const shop = "https://www.graza.co";
const media = "/graza-local/";
const menu = [
  ["The Trio", "/products/the-trio"],
  ["The Duo Glass", "/products/duo-glass"],
  ["Mayo", "/products/original-mayo"],
  ["The Starter Kit", "/products/the-starter-kit"],
  ["Frizzle", "/products/frizzle-squeeze"],
  ["Refill Cans", "/products/duo-refill-can"],
  ["Gift Cards", "/products/graza-gift-card"],
  ["Olive Oil", "/collections/olive-oil"],
  ["Chips", "/products/potato-chips"],
  ["Shop All", "/collections/all"],
] as const;
const featuredLinks = [
  ["“Original” Mayo", "original-mayo"],
  ["“Fancy” Mayo", "fancy-mayo"],
  ["“Garlic” Aioli", "garlic-aioli"],
  ["“The Trio”", "the-trio"],
  ["“The Duo” Glass", "duo-glass"],
] as const;
const pages = [
  ["About Us", "/pages/about-us"],
  ["Glog", "/pages/glog"],
  ["FAQs", "/pages/faqs"],
  ["Corporate Gifting", "/pages/corporate-gifting"],
  ["Wholesale", "/pages/wholesale"],
  ["Store Locator", "/pages/store-locator"],
  ["Subscribe", "/pages/subscribe"],
  ["Accessibility", "/pages/accessibility-statement"],
] as const;
const features = [
  {
    art: "chips",
    label: "Not your average chip",
    name: "New E.V.O.O. Potato Chips",
    text: "Brand new homestyle potato chips, cooked in 100% Extra Virgin Olive Oil.",
    link: "potato-chips",
    cta: "Find chips",
    bg: "#b2f9e9",
  },
  {
    art: "glass",
    label: "You asked for it",
    name: "Graza in Glass",
    text: "Same oil you know and love. Now in glass.",
    link: "duo-glass",
    cta: "Shop now",
    bg: "#9eee85",
  },
  {
    art: "trio",
    label: "The do-it-all set",
    name: "Get The Trio",
    text: "Three oils for all your cooking, baking, frying, and dressing.",
    link: "the-trio",
    cta: "Shop the Trio",
    bg: "#d1e030",
  },
];
const oils = [
  [
    "drizzle",
    "Drizzle",
    "Finishing Oil",
    "$21",
    "Punchy",
    "500 mL",
    "Made for eating, never heating.",
  ],
  ["sizzle", "Sizzle", "Cooking Oil", "$16", "Mellow", "750 mL", "Use it every day, in every way."],
  [
    "frizzle",
    "Frizzle",
    "High Heat Cooking Oil",
    "$14",
    "Neutral",
    "750 mL",
    "Your new high heat kitchen hero.",
  ],
] as const;
const facts = [
  "Olives are actually a fruit, and olive oil is their juice. Fresh is best!",
  "Picual trees can be over a thousand years old. They're called Grandfathers. Respect.",
  "Vegetable oil doesn't come from vegetables. Sneaky!",
  "It takes about 5,000 (!) olives just to make one bottle of “Drizzle”.",
  "A chicken can live for MONTHS with its head cut off. Isn't that crazy??!",
];
const dishes = [
  ["Sear", "Vermouth Braised Beef with Herb Relish", "vermouth-braised-beef"],
  ["Fry", "Beer Battered Cod", "battered-cod"],
  ["Grill", "Sizzle Strip Steak", "sizzle-strip-steak"],
  ["Roast", "Winter Pot Roast", "winter-pot-roast"],
  ["Bake", "Chocolate Chip Cookies", "chocolate-chip-cookies"],
  ["Garnish", "Green Chicken Soup", "green-chicken-soup"],
  ["Knead", "Pumpkin Focaccia", "pumpkin-focaccia"],
] as const;

function Photo({ name, alt = "" }: { name: string; alt?: string }) {
  return (
    <Image
      unoptimized
      width={800}
      height={800}
      src={media + name + (["fresh", "happy", "nav3"].includes(name) ? ".png" : ".jpg")}
      alt={alt}
    />
  );
}
function Logo() {
  return <a href="#start" className="g-logo" aria-label="Graza home" />;
}
function Arrows({ name, move }: { name: string; move: (n: number) => void }) {
  return (
    <div className="g-arrows">
      {[-1, 1].map((n) => (
        <button
          key={n}
          aria-label={(n === 1 ? "Next " : "Previous ") + name}
          onClick={() => move(n)}
        >
          {n === 1 ? <ArrowRight /> : <ArrowLeft />}
        </button>
      ))}
    </div>
  );
}
function ShopMenu() {
  const [expanded, show] = useState(false);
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
    >
      <button
        ref={trigger}
        aria-expanded={expanded}
        aria-controls="g-aisles"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") show(true);
        }}
        onClick={(e) =>
          show(
            e.detail && e.currentTarget.matches(":hover") && matchMedia("(hover: hover)").matches
              ? true
              : !expanded,
          )
        }
      >
        Shop
      </button>
      <div id="g-aisles" hidden={!expanded}>
        <div>
          <strong>Shop Olive Oil</strong>
          <a href={shop + "/products/duo-glass"}>“The Duo” Glass</a>
          <a href={shop + "/products/the-trio"}>“The Trio”</a>
          <a href={shop + "/products/the-starter-kit"}>The “Starter Kit”</a>
          <a href={shop + "/pages/subscribe"}>Subscribe &amp; Save</a>
        </div>
        <div>
          <strong>Shop by Collection</strong>
          {([menu[7], menu[2], menu[8], menu[9]] as const).map(([name, url]) => (
            <a key={name} href={shop + url}>
              {name}
            </a>
          ))}
        </div>
        <div>
          <strong>Featured</strong>
          <div className="g-five">
            {featuredLinks.map(([name, id], i) => (
              <a key={id} href={shop + "/products/" + id}>
                <Photo name={"nav" + i} />
                {name}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
function Header() {
  const [scrolled, setScrolled] = useState(false),
    [panel, setPanel] = useState<"shop" | "search" | "cart" | null>(null),
    [query, setQuery] = useState("");
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 40);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  useEffect(() => {
    if (panel) {
      box.current?.showModal();
      if (panel === "search") box.current?.querySelector("input")?.focus();
    }
  }, [panel]);
  const results = [
    ...menu,
    ...pages,
    ...featuredLinks.slice(1, 3).map(([name, id]) => [name, "/products/" + id] as const),
    ...oils.map(
      ([id, title, type]) =>
        [title + " " + type, "/products/" + (id === "frizzle" ? "frizzle-squeeze" : id)] as const,
    ),
  ].filter(([name]) => name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <header className={"g-top" + (scrolled ? " g-solid" : "")}>
        <button className="g-mobile" aria-label="Menu" onClick={() => setPanel("shop")}>
          <Menu />
        </button>
        <Logo />
        <nav>
          <ShopMenu />
          <a href={shop + "/products/duo-refill-can"}>Get Refills</a>
          <a href={shop + "/pages/about-us"}>About</a>
          <a href={shop + "/pages/glog"}>Glog</a>
        </nav>
        <button className="g-round" aria-label="Search" onClick={() => setPanel("search")}>
          <Search />
        </button>
        <a className="g-round g-account" aria-label="Account on graza.co" href={shop + "/account"}>
          <UserRound />
        </a>
        <button className="g-cart" aria-label="Cart" onClick={() => setPanel("cart")}>
          <span>Cart </span>[0]
        </button>
      </header>
      <dialog
        ref={box}
        aria-labelledby="g-panel-heading"
        className={"g-dialog g-" + panel}
        onClose={() => {
          setPanel(null);
          setQuery("");
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.close();
          }
        }}
        onClick={(e) => {
          if (e.target === box.current) box.current?.close();
        }}
      >
        <section>
          <div className="g-row">
            <h2 id="g-panel-heading">
              {panel === "cart" ? "Cart (0)" : panel === "search" ? "Search" : "Shop"}
            </h2>
            <button aria-label="Close" onClick={() => box.current?.close()}>
              <X />
            </button>
          </div>
          {panel === "cart" ? (
            <div className="g-empty">
              <div className="g-olive" />
              <p>0 items in this local preview.</p>
              <a className="g-btn" href={shop + "/cart"}>
                View cart on Graza
              </a>
              <a href={shop + "/collections/olive-oil"}>Shop Olive Oil</a>
            </div>
          ) : panel === "search" ? (
            <>
              <input
                type="search"
                aria-label="Search products"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products"
              />
              <div className="g-links">
                {results.map(([name, url]) => (
                  <a key={name} href={shop + url}>
                    {name}
                  </a>
                ))}
                {!results.length && <p>No matching products.</p>}
              </div>
            </>
          ) : (
            <>
              <div className="g-links">
                {menu.map(([name, url]) => (
                  <a key={url} href={shop + url}>
                    {name}
                  </a>
                ))}
                <a href={shop + "/pages/about-us"}>About</a>
                <a href={shop + "/pages/glog"}>Glog</a>
                <a href={shop + "/account"}>Account</a>
              </div>
              <div className="g-picks">
                {features.map((f) => (
                  <a key={f.link} href={shop + "/products/" + f.link}>
                    <Photo name={f.art} alt={f.name} />
                    {f.name}
                  </a>
                ))}
              </div>
            </>
          )}
        </section>
      </dialog>
    </>
  );
}
function Film({ id, playing }: { id: number; playing: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!playing) {
      el.pause();
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void el.play().catch(() => {});
      else el.pause();
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.pause();
    };
  }, [playing]);
  return (
    <video
      aria-hidden="true"
      ref={ref}
      onPlaying={(e) => {
        e.currentTarget.dataset.running = "1";
      }}
      onPause={(e) => {
        delete e.currentTarget.dataset.running;
      }}
      playsInline
      muted
      loop
      preload={id ? "none" : "metadata"}
      poster={id ? undefined : media + "cover.jpg"}
      src={media + "film" + id + ".mp4"}
    />
  );
}
function Feature({ playing }: { playing: boolean }) {
  const [pos, select] = useState(0),
    [hold, pause] = useState(false);
  const item = features[pos]!;
  const start = useRef(0);
  useEffect(() => {
    if (!playing || hold) return;
    const t = setInterval(() => select((i) => (i + 1) % features.length), 3000);
    return () => clearInterval(t);
  }, [playing, hold]);
  const move = (n: number) => select((i) => (i + n + features.length) % features.length);
  return (
    <section
      aria-label="Featured products"
      className="g-feature"
      style={{ background: item.bg }}
      onMouseEnter={() => pause(true)}
      onMouseLeave={() => pause(false)}
      onFocus={() => pause(true)}
      onBlur={() => pause(false)}
      onTouchStart={(e) => {
        start.current = e.touches[0]!.clientX;
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0]!.clientX - start.current;
        if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1);
      }}
    >
      <div className="g-center">
        <div className="g-eyebrow">☼&emsp; {item.label}&emsp; ☼</div>
        <h2>{item.name}</h2>
        <p>{item.text}</p>
        <a className="g-btn" href={shop + "/products/" + item.link}>
          {item.cta}
        </a>
        <Arrows name="feature" move={move} />
      </div>
      <a href={shop + "/products/" + item.link}>
        <Photo name={item.art} alt={item.name} />
      </a>
    </section>
  );
}
function Products({ playing }: { playing: boolean }) {
  const [active, highlight] = useState(-1);
  return (
    <section className="g-products">
      <Logo />
      <h2>Olive oil the way it should be.</h2>
      <div className="g-cards">
        {oils.map(([id, name, type, price, note, volume, caption], i) => (
          <a
            key={id}
            href={shop + "/products/" + (i === 2 ? "frizzle-squeeze" : id)}
            onMouseEnter={() => highlight(i)}
            onMouseLeave={() => highlight(-1)}
            onFocus={() => highlight(i)}
            onBlur={() => highlight(-1)}
          >
            <div className="g-photo">
              <Photo name={id} alt={name} />
              <Film id={i + 1} playing={playing && active === i} />
              <div className="g-row">
                <span>{type}</span>
                {price}
              </div>
            </div>
            <div className="g-notes">
              {note}&emsp;&emsp; {volume}
            </div>
            <h3>
              “{name}”<br />
              {i === 2 ? type : "Extra Virgin Olive Oil"}
            </h3>
            <p>{caption}</p>
          </a>
        ))}
      </div>
      <a className="g-btn" href={shop + "/collections/all"}>
        Shop All ➛
      </a>
    </section>
  );
}
function Recipes() {
  const [index, set] = useState(0),
    [fact, change] = useState(0);
  const dish = dishes[index]!;
  return (
    <>
      <section className="g-facts">
        <div>
          <h2>Fun facts</h2>
          <div className="g-olive" />
        </div>
        <div>
          <p aria-live="polite">{facts[fact]}</p>
          <Arrows name="fact" move={(n) => change((fact + n + facts.length) % facts.length)} />
        </div>
      </section>
      <div className="g-strip">{"SO MANY WAYS TO GRAZA\u2003\u2003 ".repeat(14)}</div>
      <section className="g-recipes">
        <div>
          <div>
            {dishes.map(([name], i) => (
              <button
                key={name}
                onMouseEnter={() => set(i)}
                onClick={() => set(i)}
                aria-pressed={i === index}
              >
                {name}
              </button>
            ))}
          </div>
          <a className="g-btn" href={shop + "/blogs/recipes"}>
            More Recipes On The Glog
          </a>
        </div>
        <a href={shop + "/blogs/recipes/" + dish[2]}>
          <Photo name={"recipe" + index} alt={dish[1]} />
          <p>Recipe: {dish[1]}</p>
          <span>MAKE THIS DISH ➛</span>
        </a>
      </section>
    </>
  );
}
function Footer() {
  return (
    <footer>
      <div className="g-row">
        <h3>See what else we’re cooking up:</h3>
        <a href="https://www.instagram.com/getgraza/">FOLLOW US ↗</a>
      </div>
      <div className="g-feed">
        {Array.from({ length: 22 }, (_, i) => (
          <a key={i} href="https://www.instagram.com/getgraza/">
            <Photo name={"social" + i} alt="Graza Instagram post" />
          </a>
        ))}
      </div>
      <div className="g-footerLinks">
        <div>
          <h3>Friends let friends know about fresh products and content.</h3>
          <a href={shop + "/pages/subscribe"} className="g-btn">
            Subscribe on Graza ↗
          </a>
        </div>
        {[menu, pages].map((links, i) => (
          <div key={i}>
            {links.map(([text, path]) => (
              <a key={path} href={shop + path}>
                {text}
              </a>
            ))}
          </div>
        ))}
        <div>
          <a href="https://www.instagram.com/getgraza/">Instagram</a>
          <a href="https://www.tiktok.com/@getgraza">TikTok</a>
          <a href="https://www.facebook.com/getgraza/">Facebook</a>
          <a href="mailto:hello@graza.co">Contact</a>
        </div>
      </div>
      <div className="g-row g-legal">
        <span>Local preview · Product links open graza.co</span>
        <a href={shop + "/pages/privacy-policy"}>Privacy Policy</a>
        <a href={shop + "/pages/terms-of-service"}>Terms of Service</a>
      </div>
      <Logo />
    </footer>
  );
}
export default function Store() {
  const [playing, play] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => play(!media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return (
    <div className="graza" id="start">
      <Header />
      <main>
        <section className="g-hero">
          <Film id={0} playing={playing} />
          <div>
            <h1>Extra Virgin Olive Oil makes everything better.</h1>
            <a className="g-btn" href={shop + "/collections/all"}>
              Shop now
            </a>
          </div>
        </section>
        <div className="g-announcement">
          <span>Now Serving Olives from: Andalusia, Spain</span>
          <span>Harvesting Season: October - January</span>
        </div>
        <Feature playing={playing} />
        <section className="g-story">
          <div className="g-olive" />
          <h2>
            Olive oil so fresh,
            <br />
            <span>you can taste it.</span>
          </h2>
          <div className="g-grow">
            <article>
              <Photo name="happy" />
              <strong>HAPPY OLIVES, HAPPY OIL</strong>
              <p>
                The best olives make the best oil. We particularly love varietals with peppery,
                fruity tasting notes!
              </p>
            </article>
            <article>
              <Photo name="fresh" />
              <strong>FRESH IS BEST</strong>
              <p>
                Our olives are picked from a really big field — then bottled and shipped directly to
                your door.
              </p>
            </article>
          </div>
        </section>
        <Products playing={playing} />
        <Recipes />
        <section className="g-hero g-trees">
          <Photo name="trees" />
          <div>
            <h2>Made by people who take olives very seriously.</h2>
            <a href={shop + "/pages/about-us"} className="g-btn">
              Learn More About Us
            </a>
          </div>
          <aside>
            NOW SERVING OLIVES FROM<p>Alentejo, Portugal</p>Harvesting Season
            <br />
            October – January
          </aside>
        </section>
      </main>
      <Footer />
      <button
        className="g-motion"
        aria-label={playing ? "Pause animations" : "Play animations"}
        onClick={() => play(!playing)}
      >
        {playing ? <Pause /> : <Play />}
      </button>
    </div>
  );
}
