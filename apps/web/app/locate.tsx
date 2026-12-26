"use client";
import { useState } from "react";
import { LocateFixed } from "lucide-react";
import type { Point } from "./map";
export function Locate({ onPoint }: { onPoint: (p: Point) => void }) {
  const [waiting, set] = useState(false);
  const [error, fail] = useState("");
  function locate() {
    function unavailable() {
      set(false);
      fail("Location unavailable. Allow access in your browser or choose a location manually.");
    }
    if (!navigator.geolocation) return unavailable();
    set(true);
    fail("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        set(false);
        onPoint({ lat: coords.latitude, lng: coords.longitude });
      },
      unavailable,
      { timeout: 10000, maximumAge: 60000 },
    );
  }
  return (
    <>
      <button className="chip row" type="button" disabled={waiting} onClick={locate}>
        <LocateFixed size={16} />
        {waiting ? "Locating…" : "Use my location"}
      </button>
      {error && <small role="alert">{error}</small>}
    </>
  );
}
