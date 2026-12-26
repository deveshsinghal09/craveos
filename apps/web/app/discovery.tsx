"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useFoodDiscovery } from "./live";
import { Visual } from "./visual";
import "./home.css";
const categories = [
  "Biryani",
  "Paneer",
  "Chinese",
  "Street Food",
  "South Indian",
  "Desserts",
  "Seafood",
];
export function Discovery() {
  const { seafood } = useFoodDiscovery();
  const choices = seafood ? categories : categories.slice(0, -1);
  const drag = useRef<number | null>(null);
  const [index, set] = useState(0),
    i = ((index % choices.length) + choices.length) % choices.length,
    term = choices[i]!;
  return (
    <section className="chapter split specials">
      <div>
        <div className="kicker">On the menu</div>
        <h2>
          What’s your
          <br />
          flavour?
        </h2>
        <p>Photos are illustrative.</p>
        <div className="row flavours">
          {choices.map((name, k) => (
            <button
              key={name}
              className="chip"
              aria-pressed={k === i}
              onClick={() => set(index + k - i)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div
          className="platter"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            drag.current = event.clientX;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onPointerUp={(event) => {
            if (drag.current === null || !event.isPrimary) return;
            const distance = event.clientX - drag.current;
            drag.current = null;
            if (Math.abs(distance) > 36) set((value) => value - Math.sign(distance));
          }}
        >
          <Visual kind="wheel" step={seafood ? index : i} />
        </div>
        <div className="row justify-center">
          <button className="icon" aria-label="Previous category" onClick={() => set(index - 1)}>
            <ChevronLeft />
          </button>
          <Link href={"/explore?q=" + encodeURIComponent(term)} className="btn primary">
            <span aria-live="polite">Explore {term}</span>
            <ArrowUpRight size={18} />
          </Link>
          <button className="icon" aria-label="Next category" onClick={() => set(index + 1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
}
