"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useFoodDiscovery } from "./live";
import { Visual } from "./visual";
import "./home.css";
import { courses, chickenCourses } from "./courses";
export function Discovery() {
  const { meat, seafood } = useFoodDiscovery();
  const choices = [
    ...courses,
    ...(meat ? chickenCourses : []),
    ...(seafood ? [{ name: "Seafood", q: "Seafood", photo: "seafood.jpg" }] : []),
  ];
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
          {choices.map(({ name }, k) => (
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
          <Visual kind="wheel" step={i} photos={choices.map((c) => "/food/" + c.photo)} />
        </div>
        <div className="row justify-center">
          <button className="icon" aria-label="Previous category" onClick={() => set(index - 1)}>
            <ChevronLeft />
          </button>
          <Link href={"/explore?q=" + encodeURIComponent(term.q)} className="btn primary">
            <span aria-live="polite">
              Explore {term.name === "Chicken tikka" ? "chicken dishes" : term.name}
            </span>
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
