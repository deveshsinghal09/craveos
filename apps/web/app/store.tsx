"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { restaurantsPage } from "@craveos/contracts";
import { Brand, browse, resources } from "./shell";
import { restaurantPhotos, menuLink } from "./menu-photos";
import { RestaurantPhoto, Food, useData, money, illustration } from "./kit";
import { Bowl } from "./bowl";
import { Hamper, Courier } from "./illustrations";
import { Discovery } from "./discovery";
import { useFoodDiscovery, useProfile } from "./live";
import { chickenCourses } from "./courses";
import Draft from "./draft";

const hasPlate = process.env.NEXT_PUBLIC_DOSA_PLATE === "1";
const baseFeatures = [
  ...(process.env.NEXT_PUBLIC_BURGER_FILM === "1"
    ? [
        {
          name: "Paneer, stacked high",
          art: "burger-poster",
          film: "burger",
          label: "Paneer special",
          text: "Try paneer tikka or a creamy paneer curry.",
          cta: "Explore paneer dishes",
          link: "/explore?q=Paneer",
          bg: "#f9dd79",
        },
      ]
    : []),
  ...(process.env.NEXT_PUBLIC_BIRYANI_FILM === "1"
    ? [
        {
          name: "Chicken biryani",
          art: "biryani-poster",
          film: "biryani",
          label: "Hyderabadi",
          text: "Slow-cooked chicken, fragrant rice and golden onions.",
          cta: "Find chicken biryani",
          link: "/explore?q=Chicken%20Biryani",
          bg: "#f9cfaa",
        },
      ]
    : []),
  {
    name: "The dosa spread",
    art: hasPlate ? "dosa-plate-poster" : "dosa",
    film: hasPlate ? "dosa-plate" : undefined,
    label: "South Indian",
    text: "Try a crisp masala dosa with chutney.",
    cta: "Explore South Indian",
    link: "/explore?q=South%20Indian",
    bg: hasPlate ? "#e2edb3" : "#b2f9e9",
  },
  ...(process.env.NEXT_PUBLIC_TIKKA_FILM === "1"
    ? [
        {
          name: "Chicken tikka",
          art: "tikka-poster",
          film: "tikka",
          label: "From the tandoor",
          text: "Explore chicken dishes from rolls to curries.",
          cta: "Browse chicken dishes",
          link: "/explore?q=Chicken",
          bg: "#f5b299",
        },
      ]
    : []),
  {
    name: "One table, one cart",
    art: "street",
    label: "Crave Together",
    text: "Invite friends to add their dishes to one cart.",
    cta: "Start a group order",
    link: "/together",
    bg: "#a2ed86",
  },
  {
    name: "Save room for dessert",
    art: "dessert",
    label: "Something sweet",
    text: "Find gulab jamun, kulfi and more nearby.",
    cta: "Find desserts",
    link: "/explore?q=Desserts",
    bg: "#f7c5aa",
  },
] as const;
const facts = [
  "Your budget applies to the whole cart.",
  "If you change your cart, review the new total before you order.",
  "Everyone can add dishes. Only the host can place the order.",
  "We check listed allergens. Ask the kitchen about cross-contact.",
];
function useDishes() {
  const { meat, seafood } = useFoodDiscovery();
  return [
    ["Paneer", "Paneer"],
    ...(meat ? chickenCourses.map(({ name, q, photo }) => [name, q, photo] as const) : []),
    meat
      ? (["Chicken", "Butter Chicken", "curry.jpg"] as const)
      : (["Curry", "North Indian", "curry.jpg"] as const),
    ["Noodles", "Chinese"],
    ["Dosa", "South Indian"],
    ["Salad", "Healthy"],
    ["Street food", "Street Food"],
    ["Sweets", "Desserts"],
    seafood
      ? (["Prawns", "Prawn Curry", "seafood.jpg"] as const)
      : (["Biryani", "Biryani"] as const),
  ] as const;
}
function Photo({ name, alt = "" }: { name: string; alt?: string }) {
  return <Image unoptimized width={940} height={720} alt={alt} src={"/food/" + name + ".jpg"} />;
}
function useVisibleFilm(playing: boolean, enabled: boolean) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, fail] = useState(false);
  const video = enabled && !failed;
  useEffect(() => {
    const el = ref.current;
    if (!el || !playing || !video) return;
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
  return { ref, video, fail };
}

function TogetherFilm({ playing }: { playing: boolean }) {
  const { ref, video, fail } = useVisibleFilm(
    playing,
    process.env.NEXT_PUBLIC_TOGETHER_FILM === "1",
  );
  return video ? (
    <video
      ref={ref}
      src="/food/together.mp4"
      poster="/food/together-poster.jpg"
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      onError={() => fail(true)}
    />
  ) : (
    <Photo name="street" />
  );
}

function featuredMeals(meat: boolean) {
  return baseFeatures.filter(
    (item) => meat || !("film" in item && (item.film === "biryani" || item.film === "tikka")),
  );
}

function Hero({ playing }: { playing: boolean }) {
  const biryani = useProfile()?.diet === "nonveg" && process.env.NEXT_PUBLIC_BIRYANI_FILM === "1";
  return <HeroFilm key={String(biryani)} playing={playing} biryani={biryani} />;
}
function HeroFilm({ playing, biryani }: { playing: boolean; biryani: boolean }) {
  const { ref, video, fail } = useVisibleFilm(
    playing,
    biryani || process.env.NEXT_PUBLIC_FOOD_FILM === "1",
  );
  return (
    <section className="g-hero">
      {video ? (
        <video
          muted
          playsInline
          loop
          preload="metadata"
          poster={biryani ? "/food/biryani-poster.jpg" : process.env.NEXT_PUBLIC_FOOD_POSTER}
          ref={ref}
          src={biryani ? "/food/biryani.mp4" : "/food/craveos.mp4"}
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
  const { meat, seafood } = useFoodDiscovery();
  const features = [
    ...featuredMeals(meat),
    ...(seafood
      ? [
          {
            name: "Coastal favourites",
            art: "seafood",
            label: "Seafood",
            text: "Explore prawn curry, fish fry and crab masala.",
            cta: "Browse seafood",
            link: "/explore?q=Seafood",
            bg: "#b2f9e9",
          },
        ]
      : []),
  ];
  const item = features[pos] ?? features[0]!;
  const filmPositions = features.flatMap((entry, i) => ("film" in entry && entry.film ? [i] : []));
  function advanceFilm() {
    const next = filmPositions.find((index) => index > pos) ?? filmPositions[0];
    if (next !== undefined) select(next);
  }
  const start = useRef(0);
  const media = useRef<HTMLAnchorElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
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
    if (!el || !video || !playing || !visible) return;
    void el.play().catch((error: unknown) => {
      if (film.current === el && !(error instanceof DOMException && error.name === "AbortError"))
        setFailed(true);
    });
    return () => el.pause();
  }, [playing, visible, video]);

  const move = (n: number) => {
    setFailed(false);
    select((i) => (i + n + features.length) % features.length);
  };
  useEffect(() => {
    if (!playing || !visible || hold || video) return;
    const t = setTimeout(() => move(1), 3000);
    return () => clearTimeout(t);
  }, [playing, visible, hold, video, pos]);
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
            loop={filmPositions.length === 1}
            onEnded={advanceFilm}
            playsInline
            preload="none"
            aria-hidden="true"
            onError={() => setFailed(true)}
          />
        ) : (
          <Photo name={item.art} alt={item.name} />
        )}
      </a>
    </section>
  );
}
function ChickenSpecials() {
  const { meat } = useFoodDiscovery();
  if (!meat) return null;
  return (
    <section className="chicken-specials" aria-label="Non-vegetarian specials">
      <div>
        <span className="g-eyebrow">Non-vegetarian</span>
        <h2>Chicken specials</h2>
      </div>
      {chickenCourses.map(({ name, photo, q }) => (
        <Link key={name} href={"/explore?q=" + encodeURIComponent(q)}>
          <Image unoptimized src={"/food/" + photo} width={960} height={540} alt="" />
          <span>
            {name === "Chicken tikka" ? "Tikka & more chicken" : name}
            <ArrowRight aria-hidden="true" />
          </span>
        </Link>
      ))}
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
        {restaurantPhotos(value?.items ?? []).map(({ r, photo }) => (
          <Link href={menuLink(r, photo)} key={r.id}>
            <div className="g-photo">
              <RestaurantPhoto photo={photo} cuisine={r.cuisine} />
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
  const dishes = useDishes();
  const [fact, change] = useState(0),
    [index, set] = useState(0);
  const dish = dishes[index] ?? dishes[0]!;
  const photo = dish[0] === "Paneer" ? "paneer-tikka.webp" : dish[2];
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
            Browse cuisines
          </Link>
        </div>
        <a href={"/explore?q=" + encodeURIComponent(dish[1])}>
          {photo ? (
            <Image
              unoptimized
              className="food"
              src={"/food/" + photo}
              width={960}
              height={540}
              alt=""
            />
          ) : (
            <Food name={dish[1]} />
          )}
          <p>{dish[0] === "Chicken tikka" ? "Chicken dishes" : dish[1]}</p>
          <span>FIND RESTAURANTS →</span>
        </a>
      </section>
    </>
  );
}
function Footer() {
  const dishes = useDishes();
  return (
    <footer>
      <div className="g-row">
        <h3>Pick your next meal</h3>
        <Link href="/explore">EXPLORE ↗</Link>
      </div>
      <div className="g-feed">
        {dishes.map(([name, q, photo]) => (
          <a key={q} href={"/explore?q=" + encodeURIComponent(q)} aria-label={"Find " + name}>
            {photo ? (
              <Image
                unoptimized
                className="food"
                src={"/food/" + photo}
                width={420}
                height={420}
                alt=""
              />
            ) : (
              <Food name={q} />
            )}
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
        </div>
      </div>
      <div className="g-row g-legal">
        <span>CraveOS · Powered by Twiggy</span>
        <a href="/food/menu/credits.html">Photo credits</a>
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
        <Feature playing={playing} />
        <ChickenSpecials />
        <section className="g-story" id="how">
          <div className="g-art">
            <Bowl />
          </div>
          <h2>
            How to <span>order</span>
          </h2>
          <div className="g-grow">
            <article>
              <Hamper />
              <strong>BUILD YOUR ORDER</strong>
              <p>Tell Genie what you’re craving and how much you’d like to spend.</p>
              <Link href="/shield">See how Crave Shield works ↗</Link>
            </article>
            <article>
              <Courier />
              <strong>REVIEW YOUR ORDER</strong>
              <p>Check your address and total, then confirm your simulated order.</p>
              <Link href="/orders">Track an order ↗</Link>
            </article>
          </div>
        </section>
        <Restaurants />
        <Facts />
        <div className="home">
          <Discovery />
        </div>
        <section className="g-trees">
          <div>
            <span className="g-eyebrow">Crave Together</span>
            <h2>Order with friends.</h2>
            <p>Pick one restaurant, share a budget and let everyone choose their own dishes.</p>
            <Link href="/together" className="g-btn">
              Start a group order
            </Link>
          </div>
          <aside>
            <TogetherFilm playing={playing} />
          </aside>
        </section>
        <Draft />
      </main>
      <Footer />
    </div>
  );
}
