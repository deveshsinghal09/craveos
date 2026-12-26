"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { restaurantsPage } from "@craveos/contracts";
import { Brand, browse, resources } from "./shell";
import { Food, useData, money, illustration } from "./kit";
import { Bowl } from "./bowl";
import { Hamper, Courier } from "./illustrations";
import { Discovery } from "./discovery";
import Draft from "./draft";

const hasPlate = process.env.NEXT_PUBLIC_DOSA_PLATE === "1";
const features = [
  ...(process.env.NEXT_PUBLIC_BURGER_FILM === "1"
    ? [
        {
          name: "Paneer, stacked high",
          art: "burger-poster",
          film: "burger",
          caption: "Illustrative burger",
          label: "Paneer special",
          text: "Love paneer? Try it charred in a tandoor or simmered in a rich tomato gravy.",
          cta: "Explore paneer dishes",
          link: "/explore?q=Paneer",
          bg: "#f9dd79",
        },
      ]
    : []),
  {
    name: "The dosa spread",
    art: hasPlate ? "dosa-plate-poster" : "dosa",
    film: hasPlate ? "dosa-plate" : undefined,
    caption: hasPlate ? "Illustrative dosa" : undefined,
    label: "South Indian",
    text: "Crisp edges, a soft potato centre and a little of every chutney.",
    cta: "Explore South Indian",
    link: "/explore?q=South%20Indian",
    bg: hasPlate ? "#e2edb3" : "#b2f9e9",
  },
  {
    name: "One table, one cart",
    art: "pizza",
    label: "Crave Together",
    text: "Share an invitation, choose your own dishes and review the total together.",
    cta: "Start a group order",
    link: "/together",
    bg: "#a2ed86",
  },
  {
    name: "Save room for dessert",
    art: "dessert",
    label: "Something sweet",
    text: "From a warm gulab jamun to a cold scoop of kulfi, find a sweet finish nearby.",
    cta: "Find desserts",
    link: "/explore?q=Desserts",
    bg: "#f7c5aa",
  },
] as const;
const facts = [
  "Tell Genie your budget once. It checks the entire cart, even when you ask for one more.",
  "Changing a dish after your preview means you’ll need to review the new total before ordering.",
  "In a shared cart, everyone chooses their own food. Only the host can confirm the order.",
  "Crave Shield checks listed allergens. For cross-contact questions, contact the kitchen.",
];
const dishes = [
  ["Curry", "North Indian"],
  ["Noodles", "Chinese"],
  ["Dosa", "South Indian"],
  ["Salad", "Healthy"],
  ["Samosas", "Street Food"],
  ["Sweets", "Desserts"],
  ["Fish", "Seafood"],
] as const;
function Photo({ name, alt = "" }: { name: string; alt?: string }) {
  return <Image unoptimized width={940} height={720} alt={alt} src={"/food/" + name + ".jpg"} />;
}
function Hero({ playing }: { playing: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, fail] = useState(false);
  const video = process.env.NEXT_PUBLIC_FOOD_FILM === "1" && !failed;
  useEffect(() => {
    const el = ref.current;
    if (!el || !playing) return;
    let active = true;
    const obs = new IntersectionObserver(([entry]) => {
      if (!active) return;
      if (entry?.isIntersecting)
        void el.play().catch((error: unknown) => {
          // A quick pause or scroll can interrupt play while the video is buffering.
          if (active && !(error instanceof DOMException && error.name === "AbortError")) fail(true);
        });
      else el.pause();
    });
    obs.observe(el);
    return () => {
      active = false;
      obs.disconnect();
      el.pause();
    };
  }, [playing, video]);
  return (
    <section className="g-hero">
      {video ? (
        <video
          muted
          playsInline
          loop
          preload="metadata"
          poster={process.env.NEXT_PUBLIC_FOOD_POSTER}
          ref={ref}
          src="/food/craveos.mp4"
          onError={() => fail(true)}
          aria-hidden="true"
        />
      ) : (
        <div className="food-reel" aria-hidden="true">
          {["dosa", "noodles", "curry"].map((name, i) => (
            <Image
              unoptimized
              key={name}
              priority={!i}
              width={940}
              height={720}
              alt=""
              src={"/food/" + name + ".jpg"}
            />
          ))}
        </div>
      )}
      <div>
        <h1>
          Your cravings. Your rules.
          <br />
          Any assistant.
        </h1>
        <Link className="g-btn" href="/genie">
          Order with Genie
        </Link>
      </div>
    </section>
  );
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
function Feature({ playing }: { playing: boolean }) {
  const [pos, select] = useState(0),
    [hold, pause] = useState(false);
  const item = features[pos]!;
  const start = useRef(0);
  const media = useRef<HTMLAnchorElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  const video = "film" in item && !failed ? item.film : undefined;

  useEffect(() => {
    const target = media.current;
    if (!target) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible((entry?.intersectionRatio ?? 0) >= 0.35);
      },
      { threshold: 0.35 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = film.current;
    if (!el || !video || ended || !playing || !visible) return;
    void el.play().catch((error: unknown) => {
      if (film.current === el && !(error instanceof DOMException && error.name === "AbortError"))
        setFailed(true);
    });
    return () => el.pause();
  }, [playing, visible, video, ended]);

  const move = (n: number) => {
    setEnded(false);
    setFailed(false);
    select((i) => (i + n + features.length) % features.length);
  };
  useEffect(() => {
    if (!playing || !visible || hold || (video && !ended)) return;
    // Hold the final frame briefly before the next feature.
    const t = setTimeout(() => move(1), ended ? 1000 : 3000);
    return () => clearTimeout(t);
  }, [playing, visible, hold, video, ended, pos]);
  return (
    <section
      id="featured"
      aria-label="Featured meals"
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
        <a className="g-btn" href={item.link}>
          {item.cta}
        </a>
        <Arrows name="feature" move={move} />
      </div>
      <a ref={media} className="g-feature-art" href={item.link} aria-label={item.name}>
        {video ? (
          <video
            key={video}
            ref={film}
            src={`/food/${video}.mp4`}
            poster={`/food/${item.art}.jpg`}
            muted
            playsInline
            preload="none"
            aria-hidden="true"
            onEnded={() => setEnded(true)}
            onError={() => setFailed(true)}
          />
        ) : (
          <Photo name={item.art} alt={item.name} />
        )}
        {"caption" in item && item.caption && <span>{item.caption}</span>}
      </a>
    </section>
  );
}
function Restaurants() {
  const { value, error } = useData(
    "restaurants?availability=open&sort=rating&limit=3&page=1",
    restaurantsPage.parse,
    60000,
  );
  return (
    <section className="g-products">
      <Brand />
      <h2>Open for orders</h2>
      <div className="g-cards">
        {value?.items.map((r) => (
          <Link
            href={"/menu/" + encodeURIComponent(r.id) + "?city=" + encodeURIComponent(r.city)}
            key={r.id}
          >
            <div className="g-photo">
              <Food name={r.cuisine} />
              <div className="g-row">
                <span>{r.cuisine}</span>
                <span>From {money(r.minPricePaise)}</span>
              </div>
            </div>
            <div className="g-notes">
              {r.city} · {r.rating} ★
            </div>
            <h3>{r.name}</h3>
            <p>{r.estimatedEtaMinutes} min estimated delivery</p>
          </Link>
        ))}
      </div>
      {error ? (
        <p role="alert">Couldn’t load open restaurants. Try Explore for the full menu.</p>
      ) : !value ? (
        <div className="shimmer" aria-label="Loading restaurants" role="status" />
      ) : !value.items.length ? (
        <p>No matching restaurants are open right now.</p>
      ) : (
        <small>{illustration}</small>
      )}
      <Link className="g-btn" href="/explore">
        All restaurants →
      </Link>
    </section>
  );
}
function Facts() {
  const [fact, change] = useState(0),
    [index, set] = useState(0);
  const dish = dishes[index]!;
  return (
    <>
      <section className="g-facts">
        <div>
          <h2>Good to know</h2>
          <div className="g-art">
            <Bowl />
          </div>
        </div>
        <div>
          <p aria-live="polite">{facts[fact]}</p>
          <Arrows name="fact" move={(n) => change((fact + n + facts.length) % facts.length)} />
        </div>
      </section>
      <div className="g-strip" aria-hidden="true">
        <span>{"WHAT ARE YOU CRAVING?\u2003\u2003".repeat(16)}</span>
      </div>
      <section className="g-recipes">
        <div>
          <div>
            {dishes.map(([name], i) => (
              <button
                key={name}
                aria-pressed={i === index}
                onMouseEnter={() => set(i)}
                onClick={() => set(i)}
              >
                {name}
              </button>
            ))}
          </div>
          <Link className="g-btn" href="/explore">
            Browse every cuisine
          </Link>
        </div>
        <a href={"/explore?q=" + encodeURIComponent(dish[1])}>
          <Food name={dish[1]} />
          <p>{dish[1]}</p>
          <span>FIND RESTAURANTS →</span>
        </a>
      </section>
    </>
  );
}
function Footer() {
  return (
    <footer>
      <div className="g-row">
        <h3>Pick your next meal</h3>
        <Link href="/explore">EXPLORE ↗</Link>
      </div>
      <div className="g-feed">
        {dishes.map(([name, q]) => (
          <a key={q} href={"/explore?q=" + encodeURIComponent(q)} aria-label={"Find " + name}>
            <Food name={q} />
          </a>
        ))}
      </div>
      <div className="g-footerLinks">
        <div>
          <h3>Speak to Genie in English, Hindi or Hinglish.</h3>
          <Link className="g-btn" href="/genie">
            Try voice ordering
          </Link>
        </div>
        {[browse, resources].map((group) => (
          <div key={group[0][0]}>
            {group.map(([url, label]) => (
              <Link key={url} href={url}>
                {label}
              </Link>
            ))}
          </div>
        ))}
        <div>
          <Link href="/account">My account</Link>
          <a href="https://github.com/deveshsinghal09/craveos">GitHub ↗</a>
          <Link href="/connect">MCP setup</Link>
        </div>
      </div>
      <div className="g-row g-legal">
        <span>CraveOS · Powered by Twiggy</span>
        <span>Illustrative photography · Simulated delivery</span>
        <a href="#start">Back to top ↑</a>
      </div>
      <Brand />
    </footer>
  );
}
export default function Store() {
  const [playing, play] = useState(false);
  useEffect(() => {
    // Supabase can return to its configured site root instead of /login.
    const code = new URLSearchParams(location.search).get("code");
    if (code) {
      location.replace("/login?code=" + encodeURIComponent(code));
      return;
    }
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => play(!media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return (
    <div className="storefront" id="start" data-moving={playing}>
      <main>
        <Hero playing={playing} />
        <div className="g-announcement">
          <span>CraveOS · Powered by Twiggy</span>
          <span>Illustrative photos · Simulated delivery</span>
        </div>
        <Feature playing={playing} />
        <section className="g-story" id="how">
          <div className="g-art">
            <Bowl />
          </div>
          <h2>
            Food you love,
            <br />
            <span>on your terms.</span>
          </h2>
          <div className="g-grow">
            <article>
              <Hamper />
              <strong>BUILD YOUR ORDER</strong>
              <p>
                Tell Genie your budget, what you love and what to leave out. Review the dishes
                before adding them.
              </p>
              <Link href="/shield">See how Crave Shield works ↗</Link>
            </article>
            <article>
              <Courier />
              <strong>REVIEW BEFORE DELIVERY</strong>
              <p>
                Check the address and total, then confirm. Follow your simulated delivery from
                kitchen to doorstep.
              </p>
              <Link href="/orders">Track an order ↗</Link>
            </article>
          </div>
        </section>
        <Restaurants />
        <Facts />
        <div className="home">
          <Discovery />
        </div>
        <section className="g-hero g-trees">
          <Photo name="street" />
          <div>
            <h2>Good food is better together.</h2>
            <Link href="/together" className="g-btn">
              Start a group order
            </Link>
          </div>
          <aside>
            CRAVE TOGETHER<p>One restaurant</p>Individual preferences
            <br />
            Shared budget
          </aside>
        </section>
        <Draft />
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
