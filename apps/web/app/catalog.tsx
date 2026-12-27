"use client";
import { FoodMap, Directions, type Point } from "./map";
import { Locate } from "./locate";
import { savedAddress } from "@craveos/contracts";
import { WeatherPicks } from "./weather-picks";
import { menuPhotos, restaurantPhotos, menuLink, type MenuPhoto } from "./menu-photos";
import { foodLabel } from "./kit";
import { useRef, useState } from "react";
import { useProfile, useFoodDiscovery } from "./live";
import Link from "next/link";
import {
  city,
  allergen,
  tasteMemory,
  diet,
  cartView,
  menuPage,
  restaurantsPage,
  type Restaurant,
  type Dish,
} from "@craveos/contracts";
import { Star, Clock, ArrowUpRight, Plus, ShoppingBag } from "lucide-react";
import { Viewer } from "./visual";
import { Title } from "./shell";
import { api, notify, problem, RestaurantPhoto, illustration, useData, Wait, money } from "./kit";
export function Venue({
  r,
  photo = menuPhotos(r.matches)[0],
  distance = false,
}: {
  r: Restaurant;
  distance?: boolean;
  photo?: MenuPhoto | undefined;
}) {
  return (
    <Link href={menuLink(r, photo)} className="stack venue">
      <div className="dishPhoto">
        <RestaurantPhoto photo={photo} cuisine={r.cuisine} />
        <small>{r.cuisine}</small>
      </div>
      <div>
        <div className="between">
          <h3>{r.name}</h3>
          <strong className="row">
            <Star fill="#E6A23C" strokeWidth={0} size={18} />
            {r.rating}
          </strong>
        </div>
        <p className="muted my-1">
          {r.city} · {distance && r.distanceKm.toFixed(1) + " km · "}
          {r.eligibleDishCount} {r.eligibleDishCount === 1 ? "dish" : "dishes"} ·{" "}
          {r.available ? "Open" : "Closed"}
        </p>
        <div className="between">
          <span className="row">
            <Clock size={16} />
            {r.available ? r.estimatedEtaMinutes + " min est." : "Closed"}
          </span>
          <span>From {money(r.minPricePaise)}</span>
        </div>
      </div>
    </Link>
  );
}
export function Explore({ initialQuery }: { initialQuery: string }) {
  const person = useProfile();
  const { meat, seafood } = useFoodDiscovery();
  const [map, showMap] = useState(false);
  const [position, locate] = useState<Point>();
  const [addressId, choose] = useState("");
  const [radius, within] = useState("");
  const addresses = useData(person ? "addresses" : null, (v) =>
    savedAddress.array().parse(v),
  ).value;
  const selected = addresses?.find((a) => a.id === addressId);
  const origin = selected ?? position;
  function useOrigin(point?: Point, address = "") {
    locate(point);
    choose(address);
    within("");
    go(1);
    order(point || address ? "distance" : "rating");
  }
  const memory = useData(person ? "memory" : null, tasteMemory.parse).value;
  const input = useRef<HTMLInputElement>(null);
  const [filters, setFilters] = useState<Record<string, string>>({});
  function filter(key: string, v: string) {
    setFilters((prev) => ({ ...prev, [key]: v }));
    go(1);
  }
  function find(term: string) {
    if (input.current) input.current.value = term;
    query(term);
    const url = new URL(window.location.href);
    if (term) url.searchParams.set("q", term);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
    go(1);
  }
  const [town, setTown] = useState(""),
    [food, setFood] = useState(""),
    [q, query] = useState(initialQuery),
    [sort, order] = useState("rating"),
    [page, go] = useState(1),
    [open, toggle] = useState(false);
  const params = new URLSearchParams({
    page: String(page),
    limit: map ? "50" : "12",
    ...(origin
      ? {
          lat: String(origin.lat),
          lng: String(origin.lng),
          ...(radius ? { maxDistanceKm: radius } : {}),
        }
      : {}),
    ...Object.fromEntries(Object.entries(filters).filter(([, v]) => !!v)),
    sort,
    availability: open ? "open" : "all",
    ...(town ? { city: town } : {}),
    ...(food ? { diet: food } : {}),
    ...(q
      ? [
          "south indian",
          "desserts",
          "healthy",
          "street food",
          "chinese",
          "north indian",
          "seafood",
          "biryani",
        ].includes(q.toLowerCase())
        ? { cuisine: q }
        : { q }
      : {}),
  });
  const weatherCity = town || person?.city;
  const { value, error, reload } = useData("restaurants?" + params, restaurantsPage.parse);
  return (
    <main className="stack market">
      <Title title="Explore restaurants" tag={person?.city}>
        <Link className="btn solid" href="/cart">
          <ShoppingBag size={17} />
          Your cart
        </Link>
      </Title>
      <section className="searchBar">
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            find(String(new FormData(e.currentTarget).get("q")).trim());
          }}
        >
          <input
            className="field flex-1 min-w-0"
            type="search"
            name="q"
            ref={input}
            defaultValue={initialQuery}
            maxLength={100}
            placeholder="Dish or restaurant"
            aria-label="Search menu"
            onChange={(e) => {
              if (!e.target.value) {
                find("");
              }
            }}
          />
          <button className="btn primary">Search</button>
        </form>
        <div className="categoryRail">
          {[
            "Biryani",
            "Paneer",
            ...(meat && (!food || food === "nonveg")
              ? [
                  "Chicken",
                  "Mutton Biryani",
                  ...(seafood && !filters.allergens?.includes("shellfish") ? ["Seafood"] : []),
                ]
              : []),
            "South Indian",
            "Chinese",
            "Street Food",
            "Desserts",
            "Healthy",
          ].map((term) => (
            <button
              key={term}
              aria-pressed={q === term}
              onClick={() => find(q === term ? "" : term)}
            >
              {term}
            </button>
          ))}
        </div>
      </section>
      <div className="row">
        <button
          className="chip"
          aria-pressed={!!filters.maxEtaMinutes}
          onClick={() => filter("maxEtaMinutes", filters.maxEtaMinutes ? "" : "30")}
        >
          30 min or less
        </button>
        <button
          className="chip"
          aria-pressed={!!filters.maxPricePaise}
          onClick={() => filter("maxPricePaise", filters.maxPricePaise ? "" : "30000")}
        >
          Up to ₹300
        </button>
        {(memory?.choices.cuisine || memory?.cuisines[0]) && (
          <button
            className="chip"
            onClick={() => find(memory?.choices.cuisine ?? memory?.cuisines[0]?.name ?? "")}
          >
            Your favourite · {memory?.choices.cuisine ?? memory?.cuisines[0]?.name}
          </button>
        )}
        <select
          aria-label="Minimum rating"
          value={filters.minRating ?? ""}
          onChange={(e) => filter("minRating", e.target.value)}
        >
          <option value="">Any rating</option>
          {[3.5, 4, 4.5].map((n) => (
            <option key={n} value={n}>
              {n}+ stars
            </option>
          ))}
        </select>
        <select
          aria-label="Spice level"
          value={filters.spiceLevel ?? ""}
          onChange={(e) => filter("spiceLevel", e.target.value)}
        >
          <option value="">Any spice</option>
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              Spice {n}/5
            </option>
          ))}
        </select>
      </div>
      <details className="exclusions">
        <summary>
          Exclude listed allergens {filters.allergens?.split(",").map(foodLabel).join(" · ")}
        </summary>
        <div className="row">
          {allergen.options.map((a) => {
            const avoid = new Set(filters.allergens?.split(",").filter(Boolean));
            return (
              <button
                key={a}
                className="chip"
                aria-pressed={avoid.has(a)}
                onClick={() => {
                  if (avoid.has(a)) avoid.delete(a);
                  else avoid.add(a);
                  filter("allergens", [...avoid].join(","));
                }}
              >
                {a.replace("_", " ")}
              </button>
            );
          })}
        </div>
      </details>
      <div className="row">
        <select
          id="exploreCity"
          aria-label="City"
          value={town}
          onChange={(e) => {
            if (addressId) useOrigin();
            setTown(e.target.value);
            go(1);
          }}
        >
          <option value="">{person?.city ?? "All cities"}</option>
          {city.options.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Diet"
          value={food}
          onChange={(e) => {
            setFood(e.target.value);
            go(1);
          }}
        >
          <option value="">Any compatible diet</option>
          {diet.options.map((c) => (
            <option key={c} value={c}>
              {foodLabel(c)}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => {
            order(e.target.value);
            go(1);
          }}
        >
          {origin && <option value="distance">Nearest first</option>}
          <option value="rating">Top rated</option>
          <option value="eta">Fastest first</option>
          <option value="price">Lowest price</option>
        </select>
        <button
          className="chip"
          aria-pressed={open}
          onClick={() => {
            toggle(!open);
            go(1);
          }}
        >
          Open now
        </button>
      </div>
      <div className="mapTools">
        <button
          className="chip"
          aria-pressed={map}
          onClick={() => {
            showMap(!map);
            go(1);
          }}
        >
          {map ? "Hide map" : "Show map"}
        </button>
        <Locate onPoint={(p) => useOrigin(p)} />
        {person && addresses?.length ? (
          <select
            aria-label="Distance from saved address"
            value={addressId}
            onChange={(e) => {
              const a = addresses.find((a) => a.id === e.target.value);
              if (a) setTown(a.city);
              useOrigin(undefined, e.target.value);
            }}
          >
            <option value="">Saved addresses</option>
            {addresses.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label} · {a.city}
              </option>
            ))}
          </select>
        ) : null}
        {origin && (
          <>
            <select
              aria-label="Nearby radius"
              value={radius}
              onChange={(e) => {
                within(e.target.value);
                go(1);
              }}
            >
              <option value="">Any distance</option>
              {[2, 5, 10, 20].map((n) => (
                <option key={n} value={n}>
                  Within {n} km
                </option>
              ))}
            </select>
            <button className="chip" onClick={() => useOrigin()}>
              Clear location
            </button>
          </>
        )}
      </div>
      {weatherCity ? (
        <WeatherPicks
          key={weatherCity + params.toString()}
          city={weatherCity}
          home={person?.city}
          filters={params.toString()}
        />
      ) : (
        <label htmlFor="exploreCity" className="hint">
          Select a city to see local weather and meal picks.
        </label>
      )}
      <p className="hint">
        <a href="/food/menu/credits.html">Photo credits</a> · {illustration}{" "}
        {origin
          ? "Straight-line distances and estimated times from " +
            (selected?.label ?? "your location") +
            "."
          : "Delivery estimates are for the city centre."}{" "}
        {!person && "Sign in to use your preferences."}
      </p>
      {!value ? (
        <Wait error={error} retry={reload} />
      ) : (
        <>
          <p role="status" className="resultHeading">
            {value.total
              ? value.total + (value.total === 1 ? " match" : " matches")
              : "No results. Try another dish or change your filters."}
          </p>
          {map && !!value.items.length && (
            <div>
              <FoodMap venues={value.items} location={origin} />
              <small>
                {origin ? "Green dot · Your location · " : ""}Showing {value.items.length} of{" "}
                {value.total} restaurants · Catalogue locations
              </small>
            </div>
          )}
          <div className="tiles">
            {restaurantPhotos(value.items).map(({ r, photo }) => (
              <Venue distance={!!origin} photo={photo} r={r} key={r.id} />
            ))}
          </div>
          {(value.total > value.limit || page > 1) && (
            <div className="between">
              <button className="btn" disabled={page === 1} onClick={() => go(page - 1)}>
                Previous
              </button>
              Page {page}
              <button
                className="btn"
                disabled={value.total <= page * value.limit}
                onClick={() => go(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
export function DishCard({
  d,
  available,
  children,
}: {
  d: Dish;
  available: boolean;
  children?: React.ReactNode;
}) {
  return (
    <article className="panel stack dishCard">
      <div className="between">
        <strong>{money(d.pricePaise)}</strong>
        <span className="hint">
          {d.rating} ★ · {d.estimatedEtaMinutes} min est.
        </span>
      </div>
      <h3>{d.name}</h3>
      <span>
        {foodLabel(d.vegType)} {d.jainFriendly ? "· Jain-friendly" : ""} · Spice {d.spiceLevel}/5
      </span>
      <span className="hint">
        {d.allergens.length
          ? "Contains " + d.allergens.map(foodLabel).join(", ")
          : "No allergens listed"}{" "}
        ·{d.prepMinutes} min prep · Cross-contact is possible
      </span>
      {available ? children : <strong>Closed</strong>}
    </article>
  );
}
export function Menu({ id, town, dish }: { id: string; town: string; dish?: string | undefined }) {
  const params = new URLSearchParams({
    availability: "all",
    limit: "50",
    ...(town ? { city: town } : {}),
  });
  const { value, error, reload } = useData(
    "restaurants/" + encodeURIComponent(id) + "/menu?" + params,
    menuPage.parse,
  );
  const r = useData(
    "restaurants?venueId=" + encodeURIComponent(id) + "&" + params,
    restaurantsPage.parse,
  ).value?.items[0];
  const photos = menuPhotos(value?.items ?? r?.matches ?? []);
  const photo = photos.find((p) => p.slug === dish) ?? photos[0];
  const [term, search] = useState(""),
    [category, select] = useState(""),
    [counts, count] = useState<Record<string, number>>({});
  const dishes = value?.items.filter(
    (d) =>
      (!category || d.vegType === category) &&
      d.name.toLowerCase().includes(term.toLowerCase().trim()),
  );
  const [busy, set] = useState(false),
    [failure, fail] = useState("");
  const [added, addedCart] = useState(false);
  async function add(dishId: string) {
    set(true);
    fail("");
    try {
      const old = cartView.parse(await api("cart"));
      const replaceCart = !!old.restaurantId && old.restaurantId !== id;
      if (
        replaceCart &&
        !confirm(
          "Replace your existing cart of " +
            old.items.map((i) => i.name).join(", ") +
            " with this restaurant?",
        )
      )
        return;
      const cart = cartView.parse(
        await api("cart/items", "POST", {
          dishId,
          quantity: counts[dishId] ?? 1,
          expectedVersion: old.version,
          replaceCart,
        }),
      );
      addedCart(true);
      notify("Added · Cart total " + money(cart.totalPaise));
    } catch (e) {
      fail(problem(e));
    } finally {
      set(false);
    }
  }
  return (
    <main className="stack">
      <Link href="/explore">← Restaurants</Link>
      {r && (
        <div className="venueHero">
          <RestaurantPhoto photo={photo} cuisine={r.cuisine} />
          <small>{r.cuisine}</small>
        </div>
      )}
      <Title
        title={r?.name ?? "Menu"}
        tag={r ? r.city + " · " + r.rating + " ★" : "Restaurant menu"}
      >
        <Link className="btn solid" href="/cart">
          Cart <ArrowUpRight size={17} />
        </Link>
      </Title>
      {r && (
        <div className="mapTools">
          <Directions point={r} />
          {r.available && (
            <Link className="chip" href={"/together?restaurant=" + encodeURIComponent(r.id)}>
              Order together
            </Link>
          )}
          <small>Catalogue location · Verify before travelling</small>
        </div>
      )}
      <div className="menuBar row">
        <input
          type="search"
          aria-label="Search this menu"
          placeholder="Search this menu"
          className="field"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Menu category"
          value={category}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All dishes</option>
          {[...new Set(value?.items.map((d) => d.vegType))].map((t) => (
            <option key={t} value={t}>
              {foodLabel(t)}
            </option>
          ))}
        </select>
        {value?.items.some((d) => /paneer/i.test(d.name)) && <Viewer />}
      </div>
      {failure && <Wait error={failure} />}
      <p>
        {r && (
          <strong>
            {r.available ? "Open" : "Closed"} · {r.opens.slice(0, 5)}–{r.closes.slice(0, 5)}{" "}
            IST{" "}
          </strong>
        )}
        <span className="hint">{illustration}</span>
      </p>
      {!value ? (
        <Wait error={error} retry={reload} />
      ) : dishes?.length ? (
        <div className="tiles menuList">
          {dishes.map((d) => (
            <DishCard key={d.id} d={d} available={value.available}>
              <label>
                Quantity
                <select
                  aria-label={"Quantity for " + d.name}
                  value={counts[d.id] ?? 1}
                  onChange={(e) => count({ ...counts, [d.id]: Number(e.target.value) })}
                >
                  {Array.from({ length: 10 }, (_, i) => (
                    <option key={i}>{i + 1}</option>
                  ))}
                </select>
              </label>
              <button disabled={busy} className="btn primary" onClick={() => void add(d.id)}>
                <Plus size={17} /> Add to cart
              </button>
            </DishCard>
          ))}
        </div>
      ) : (
        <p>No dishes found. Try another search or category.</p>
      )}
      {added && (
        <div className="checkoutBar">
          <Link href="/cart">View cart</Link>
          <Link className="btn primary" href="/genie/checkout">
            Checkout ↗
          </Link>
        </div>
      )}
    </main>
  );
}
