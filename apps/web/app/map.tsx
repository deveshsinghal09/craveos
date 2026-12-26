"use client";
import { useEffect, useRef, useState } from "react";
import type { Restaurant, Quote, Status } from "@craveos/contracts";
import type { Marker } from "leaflet";
import { menuLink } from "./menu-photos";
import "./map.css";

export type Point = { lat: number; lng: number };
export function Directions({ point }: { point: Point }) {
  return (
    <a
      className="chip"
      target="_blank"
      rel="noreferrer"
      href={
        "https://www.openstreetmap.org/directions?to=" +
        encodeURIComponent(point.lat + "," + point.lng)
      }
    >
      Directions ↗
    </a>
  );
}
export function FoodMap({
  venues,
  location,
  origin,
  progress,
  pick,
  center,
}: {
  venues?: Restaurant[];
  location?: Point | undefined;
  origin?: Point;
  progress?: number;
  pick?: (p: Point) => void;
  center?: [number, number];
}) {
  const root = useRef<HTMLDivElement>(null);
  const rider = useRef<Marker | null>(null);
  const [failed, fail] = useState(false);
  const [ready, loaded] = useState(false);
  const [mapError, error] = useState(false);
  const key = JSON.stringify([
    venues?.map((r) => [r.id, r.name, r.lat, r.lng, r.available, r.city, r.distanceKm]),
    location && [location.lat, location.lng],
    origin,
    center,
  ]);
  const onPick = useRef(pick);
  onPick.current = pick;
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    loaded(false);
    fail(false);
    error(false);
    void import("leaflet")
      .then((L) => {
        if (disposed || !root.current) return;
        const map = L.map(root.current, {
          scrollWheelZoom: false,
          zoomSnap: 0.25,
          attributionControl: true,
        });
        const resize = new ResizeObserver(() => map.invalidateSize());
        resize.observe(root.current);
        cleanup = () => {
          resize.disconnect();
          map.remove();
          rider.current = null;
        };
        map.attributionControl.setPrefix(false);
        const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          referrerPolicy: "strict-origin",
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        });
        tiles
          .on("tileerror", () => {
            if (!disposed) fail(true);
          })
          .addTo(map);
        const points: Point[] = [];
        function pin(p: Point, title: string, kind: string, text: string) {
          points.push(p);
          const marker = L.marker([p.lat, p.lng], {
            title,
            icon: L.divIcon({
              className: "cravePin " + kind,
              html: text,
              iconSize: [32, 32],
              iconAnchor: [16, 16],
            }),
          }).addTo(map);
          marker.getElement()?.setAttribute("aria-label", title);
          return marker;
        }
        venues?.forEach((r, i) => {
          const box = document.createElement("div");
          box.className = "mapVenue";
          const title = document.createElement("strong");
          title.textContent = r.name;
          const menu = document.createElement("a");
          menu.href = menuLink(r);
          menu.textContent = "Menu";
          const route = document.createElement("a");
          route.href =
            "https://www.openstreetmap.org/directions?to=" +
            encodeURIComponent(r.lat + "," + r.lng);
          route.target = "_blank";
          route.rel = "noreferrer";
          route.textContent = "Directions ↗";
          const details = document.createElement("span");
          details.textContent =
            r.cuisine +
            " · " +
            (r.available ? "Open" : "Closed") +
            (location ? " · " + r.distanceKm.toFixed(1) + " km" : "");
          box.append(title, details, menu, route);
          pin(r, r.name, r.available ? "open" : "closed", String(i + 1))
            .setZIndexOffset(200)
            .bindPopup(box);
        });
        if (origin) pin(origin, "Restaurant", "start", "R").bindPopup("Restaurant");
        if (location && venues) {
          points.push(location);
          L.circleMarker(location, {
            radius: 10,
            color: "#fff",
            weight: 3,
            fillColor: "#166749",
            fillOpacity: 1,
          })
            .addTo(map)
            .bindPopup("Selected location");
        } else if (location)
          pin(location, origin ? "Delivery address" : "Selected location", "end", "●").bindPopup(
            origin ? "Delivery address" : "Selected location",
          );
        if (origin && location) {
          L.polyline([origin, location], { color: "#18533c", weight: 4, dashArray: "7 7" }).addTo(
            map,
          );
          rider.current = pin(origin, "Estimated courier position", "rider", "➜")
            .setZIndexOffset(500)
            .bindPopup("Estimated progress");
        }
        if (onPick.current) {
          map.on("click", (e) => onPick.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
          map.setView(location ?? center ?? [20, 78], location ? 16 : 12);
        } else if (points.length)
          map.fitBounds(L.latLngBounds(points), { padding: [38, 38], maxZoom: 15 });
        else map.setView([20, 78], 4);
        loaded(true);
      })
      .catch(() => {
        if (!disposed) error(true);
      });
    return () => {
      disposed = true;
      cleanup();
    };
  }, [key]);
  useEffect(() => {
    if (!ready || !origin || !location || progress === undefined) return;
    rider.current?.setLatLng([
      origin.lat + (location.lat - origin.lat) * progress,
      origin.lng + (location.lng - origin.lng) * progress,
    ]);
  }, [progress, ready, key]);
  return (
    <div className="craveMapBox">
      <div
        className="craveMap"
        role="region"
        aria-label={pick ? "Choose delivery pin" : origin ? "Order progress map" : "Restaurant map"}
        ref={root}
      />
      {mapError || failed ? (
        <small role="status">Map tiles couldn’t load. Check your connection and reload.</small>
      ) : !ready ? (
        <small role="status">Loading map…</small>
      ) : null}
    </div>
  );
}
export function DeliveryMap({
  snapshot,
  state,
  start,
  rate,
}: {
  snapshot: Quote;
  state: Status;
  start: string;
  rate: number;
}) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (state !== "OUT_FOR_DELIVERY") return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [state]);
  if (!snapshot.origin) return null;
  const minutes = ((now - Date.parse(start)) * rate) / 60000;
  const fraction =
    state === "DELIVERED"
      ? 1
      : state === "OUT_FOR_DELIVERY"
        ? Math.max(
            0,
            Math.min(0.99, (minutes - snapshot.prepMinutes) / Math.max(1, snapshot.travelMinutes)),
          )
        : 0;
  return (
    <div>
      <FoodMap origin={snapshot.origin} location={snapshot.delivery} progress={fraction} />
      <small>Estimated progress · Straight line, not live GPS</small>
    </div>
  );
}
