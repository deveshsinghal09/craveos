"use client";
import { useState } from "react";
import Link from "next/link";
import { CloudRain, Thermometer } from "lucide-react";
import { suggestionPage } from "@craveos/contracts";
import { money, useData } from "./kit";
import { menuLink, menuPhotos } from "./menu-photos";

export function WeatherPicks({
  city,
  home,
  filters,
}: {
  city: string;
  home?: string | undefined;
  filters: string;
}) {
  const [show, setShow] = useState(false);
  const { value, error } = useData(
    "weather?city=" + encodeURIComponent(city),
    suggestionPage.shape.context.parse,
    600000,
  );
  const w = value?.weather;
  const Icon = w?.precipitationMm ? CloudRain : Thermometer;
  return (
    <section className="weatherPicks stack" aria-label="Weather and meal suggestions">
      <div className="between flex-wrap gap-3">
        <div className="row">
          <Icon aria-hidden="true" />
          <div aria-live="polite">
            <strong>
              {city} ·{" "}
              {w
                ? w.temperatureC +
                  "°C · " +
                  (w.precipitationMm > 0
                    ? w.precipitationMm + " mm precipitation"
                    : "No precipitation")
                : value || error
                  ? "Weather unavailable"
                  : "Checking weather…"}
            </strong>
            {w && (
              <div className="hint">
                <a
                  className="underline"
                  href="https://open-meteo.com/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open-Meteo
                </a>{" "}
                ·{" "}
                {new Date(w.asOf).toLocaleTimeString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  hour: "numeric",
                  minute: "2-digit",
                })}{" "}
                IST
              </div>
            )}
          </div>
        </div>
        {!home ? (
          <Link className="btn" href="/login">
            Sign in for meal picks
          </Link>
        ) : home !== city ? (
          <Link className="btn" href="/account">
            Change delivery city for picks
          </Link>
        ) : (
          <button className="btn" aria-expanded={show} onClick={() => setShow(!show)}>
            {show ? "Hide picks" : w ? "Show weather picks" : "Show meal picks"}
          </button>
        )}
      </div>
      {show && home === city && <Picks filters={filters} />}
    </section>
  );
}
function Picks({ filters }: { filters: string }) {
  const params = new URLSearchParams(filters);
  params.set("page", "1");
  params.set("limit", "3");
  const { value, error, reload } = useData("suggestions?" + params, suggestionPage.parse, 600000);
  if (error)
    return (
      <div role="alert">
        Couldn’t load meal picks. <button onClick={reload}>Try again</button>
      </div>
    );
  if (!value) return <p role="status">Finding meals…</p>;
  const later = value.context.later;
  if (later)
    return (
      <p role="status">
        No matching restaurants are open right now. For later, try <strong>{later.dish}</strong> at{" "}
        {later.restaurant}. It opens at {later.opens} IST.
      </p>
    );
  if (!value.items.length) return <p role="status">No matching meals available right now.</p>;
  return (
    <div className="stack" aria-live="polite">
      <p>
        {value.context.weather
          ? "Based on local weather, time and your preferences."
          : "Weather unavailable. Based on time and your preferences."}
      </p>
      {value.items.map((d) => (
        <Link
          key={d.id}
          className="between flex-wrap"
          href={menuLink({ id: d.restaurantId, city: d.city }, menuPhotos([d])[0])}
        >
          <span>
            <strong>{d.name}</strong> · {d.restaurantName}
          </span>
          <span>
            {money(d.pricePaise)} · {d.estimatedEtaMinutes} min est. ↗
          </span>
        </Link>
      ))}
    </div>
  );
}
