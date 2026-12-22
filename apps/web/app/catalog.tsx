"use client";
import { useState } from "react";
import Link from "next/link";
import {
  city,
  diet,
  cartView,
  menuPage,
  restaurantsPage,
  type Restaurant,
  type Dish,
} from "@craveos/contracts";
import { Star, Clock, ArrowUpRight, Plus, ShoppingBag } from "lucide-react";
import { Title } from "./shell";
import { api, notify, problem, Food, illustration, useData, Wait, money } from "./kit";
export function Venue({ r }: { r: Restaurant }) {
  return (
    <Link href={"/menu/" + r.id + "?city=" + r.city} className="stack venue">
      <Food name={r.cuisine} />
      <div>
        <div className="between">
          <h3>{r.name}</h3>
          <strong className="row">
            <Star fill="#E6A23C" strokeWidth={0} size={18} />
            {r.rating}
          </strong>
        </div>
        <p className="muted my-1">
          {r.cuisine} · {r.city}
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
export function Explore() {
  const [town, setTown] = useState(""),
    [food, setFood] = useState(""),
    [q, query] = useState(""),
    [sort, order] = useState("rating"),
    [page, go] = useState(1),
    [open, toggle] = useState(false);
  const params = new URLSearchParams({
    page: String(page),
    limit: "12",
    sort,
    availability: open ? "open" : "all",
    ...(town ? { city: town } : {}),
    ...(food ? { diet: food } : {}),
    ...(q ? { q } : {}),
  });
  const { value, error } = useData("restaurants?" + params, restaurantsPage.parse);
  return (
    <main className="stack">
      <Title title="Explore restaurants" tag="The Twiggy catalogue">
        <Link className="btn solid" href="/cart">
          <ShoppingBag size={17} />
          Your cart
        </Link>
      </Title>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          query(String(new FormData(e.currentTarget).get("q")).trim());
          go(1);
        }}
      >
        <input
          className="field flex-1 min-w-48!"
          type="search"
          name="q"
          maxLength={100}
          placeholder="Search dishes or restaurants"
          aria-label="Search menu"
          onChange={(e) => {
            if (!e.target.value) {
              query("");
              go(1);
            }
          }}
        />
        <button className="btn primary">Search</button>
      </form>
      <div className="row">
        <select
          aria-label="City"
          value={town}
          onChange={(e) => {
            setTown(e.target.value);
            go(1);
          }}
        >
          <option value="">Default location</option>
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
          <option value="">Any eligible diet</option>
          {diet.options.map((c) => (
            <option key={c}>{c}</option>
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
      <p className="hint">
        {illustration} Estimates use city centres. Sign in to apply your profile.
      </p>
      {!value ? (
        <Wait error={error} />
      ) : (
        <>
          <p role="status">
            {value.total ? value.total + " matches" : "No matches. Try another search or city."}
          </p>
          <div className="tiles">
            {value.items.map((r) => (
              <Venue r={r} key={r.id} />
            ))}
          </div>
          <div className="between">
            <button className="btn" disabled={page === 1} onClick={() => go(page - 1)}>
              Previous
            </button>
            Page {page}
            <button
              className="btn"
              disabled={value.total <= page * 12}
              onClick={() => go(page + 1)}
            >
              Next
            </button>
          </div>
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
    <article className="panel stack">
      <Food name={d.name} />
      <div className="between">
        <strong>{money(d.pricePaise)}</strong>
        <span className="hint">
          {d.rating} ★ · {d.estimatedEtaMinutes} min est.
        </span>
      </div>
      <h3>{d.name}</h3>
      <span>
        {d.vegType} {d.jainFriendly ? "· Jain-friendly" : ""} · Spice {d.spiceLevel}/5
      </span>
      <span className="hint">
        {d.allergens.length ? "Contains " + d.allergens.join(", ") : "No allergens listed"} ·
        Cross-contact unknown
      </span>
      {available ? children : <strong>Closed</strong>}
    </article>
  );
}
export function Menu({ id, town }: { id: string; town: string }) {
  const params = new URLSearchParams({
    availability: "all",
    limit: "50",
    ...(town ? { city: town } : {}),
  });
  const { value, error } = useData(
    "restaurants/" + encodeURIComponent(id) + "/menu?" + params,
    menuPage.parse,
  );
  const r = useData(
    "restaurants?venueId=" + encodeURIComponent(id) + "&" + params,
    restaurantsPage.parse,
  ).value?.items[0];
  const [busy, set] = useState(false),
    [failure, fail] = useState("");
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
        await api("cart/items", "POST", { dishId, expectedVersion: old.version, replaceCart }),
      );
      notify("Added · Cart total " + money(cart.totalPaise));
    } catch (e) {
      fail(problem(e));
      notify(problem(e));
    } finally {
      set(false);
    }
  }
  return (
    <main className="stack">
      <Link href="/explore">← Restaurants</Link>
      <Title
        title={r?.name ?? "Menu"}
        tag={r ? r.cuisine + " / " + r.city + " · " + r.rating + " ★" : id}
      >
        <Link className="btn solid" href="/cart">
          Cart <ArrowUpRight size={17} />
        </Link>
      </Title>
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
        <Wait error={error} />
      ) : value.items.length ? (
        <div className="tiles">
          {value.items.map((d) => (
            <DishCard key={d.id} d={d} available={value.available}>
              <button disabled={busy} className="btn primary" onClick={() => void add(d.id)}>
                <Plus size={17} /> Add to cart
              </button>
            </DishCard>
          ))}
        </div>
      ) : (
        <p>No eligible dishes at this location.</p>
      )}
    </main>
  );
}
