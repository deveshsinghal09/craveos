"use client";
import { useState } from "react";
import { centers, savedAddress, type Address } from "@craveos/contracts";
import { useProfile } from "./live";
import { api, problem, useData, Wait } from "./kit";
import { FoodMap, type Point } from "./map";
import { Locate } from "./locate";
import Link from "next/link";

export function DeliveryAddress({
  group = false,
  disabled,
  onReview,
}: {
  group?: boolean;
  disabled: boolean;
  onReview: (id: string) => void;
}) {
  const home = useProfile()?.city;
  const list = useData("addresses", (data) => savedAddress.array().parse(data));
  const [selected, select] = useState("");
  const [adding, add] = useState(false);
  if (list.error || !list.value || !home) return <Wait error={list.error} />;
  const options = list.value.filter((a) => a.city === home);
  const choice =
    options.find((a) => a.id === selected) ?? (options.length === 1 ? options[0] : undefined);
  if (adding || !options.length)
    return (
      <div className="stack">
        <NewAddress
          city={home}
          saved={(a) => {
            list.set([...(list.value ?? []), a]);
            select(a.id);
            add(false);
          }}
        />
        {options.length > 0 && (
          <button className="chip" onClick={() => add(false)}>
            Use saved address
          </button>
        )}
      </div>
    );
  return (
    <div className="addressEntry">
      <label>
        {group ? "Group delivery address" : "Deliver to"}
        <select
          className="field"
          disabled={disabled}
          value={choice?.id ?? ""}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Choose a saved address</option>
          {options.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label} · {a.addressLine}
            </option>
          ))}
        </select>
      </label>
      <button className="chip" disabled={disabled} onClick={() => add(true)}>
        Add another address
      </button>
      <button
        className="btn primary"
        disabled={!choice || disabled}
        onClick={() => choice && onReview(choice.id)}
      >
        {group ? "Review group order" : "Review order"}
      </button>
    </div>
  );
}
function NewAddress({ city, saved }: { city: Address["city"]; saved: (a: Address) => void }) {
  const [point, pin] = useState<Point>();
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  return (
    <form
      className="addressEntry"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!point || busy) return;
        const data = new FormData(e.currentTarget);
        setBusy(true);
        fail("");
        try {
          saved(
            savedAddress.parse(
              await api("addresses", "POST", {
                label: String(data.get("label")).trim(),
                addressLine: String(data.get("street")).trim(),
                city,
                ...point,
              }),
            ),
          );
        } catch (e) {
          fail(problem(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Delivery in {city}</h3>
      <label>
        Address label
        <input className="field" name="label" defaultValue="Home" maxLength={60} required />
      </label>
      <label>
        Street address
        <input
          className="field"
          name="street"
          required
          maxLength={300}
          autoComplete="street-address"
        />
      </label>
      <Locate onPoint={pin} />
      <p>Tap the map to set your delivery pin in {city}.</p>
      <FoodMap center={centers[city]} pick={pin} location={point} />
      <button
        type="button"
        className="chip"
        onClick={() => {
          pin(undefined);
        }}
      >
        Reset to city centre
      </button>
      <small role="status">
        {point ? "Check the pin before saving." : "Choose a pin or use your location."}{" "}
        <Link href="/account" className="underline">
          Enter coordinates manually
        </Link>
      </small>
      {error && <p role="alert">{error}</p>}
      <button className="btn primary" disabled={!point || busy}>
        {busy ? "Saving…" : "Save delivery address"}
      </button>
    </form>
  );
}
