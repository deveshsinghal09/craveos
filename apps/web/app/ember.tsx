"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, MessageSquare } from "lucide-react";
import { mountFilm } from "./film";
import "./ember.css";
const tags = [
  ["Classic", 0.0993, 0.479],
  ["Bacon", 0.268, 0.421],
  ["Truffle", 0.4174, 0.495],
  ["Chicken", 0.568, 0.321],
  ["Fire", 0.72, 0.509],
  ["Garden", 0.8917, 0.396],
] as const;
export default function Ember() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => mountFilm(ref.current!), []);
  function go(n: number) {
    const root = ref.current!;
    window.scrollTo({
      top:
        root.getBoundingClientRect().top +
        scrollY +
        n * (root.offsetHeight - root.firstElementChild!.clientHeight),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  return (
    <div id="journey" ref={ref} data-active="">
      <div className="ember">
        <div className="plate" aria-hidden="true">
          {tags.map(([name, x, y]) => (
            <span key={name} style={{ left: x * 100 + "%", top: y * 100 + "%" }}>
              {name}
            </span>
          ))}
        </div>
        <canvas aria-hidden="true" />
        <div className="introFilm">
          <div className="lead">
            <small>Powered by Twiggy</small>
            <h1>
              Your cravings.
              <br />
              Your rules.
              <br />
              Any assistant.
            </h1>
            <div className="heroActions">
              <Link className="gold" href="/genie">
                Order with Genie <ArrowRight />
              </Link>
              <Link href="/explore">Explore food</Link>
            </div>
          </div>
        </div>
        <div className="buildFilm" inert>
          <div className="filmTitle">
            <small>Inside the stack</small>
            <h2>Flavour in every layer.</h2>
          </div>
          {["Brioche", "House sauce", "Double smash", "Pickles"].map((name) => (
            <span key={name} className="layerName">
              <i />
              {name}
            </span>
          ))}
          <button aria-label="Previous build stage" onClick={() => go(0.3)}>
            <ChevronLeft />
          </button>
          <button aria-label="Next build stage" onClick={() => go(0.4)}>
            <ChevronRight />
          </button>
        </div>
        <div className="menuFilm" inert>
          <h2>
            A burger for
            <br />
            every craving.
          </h2>
          <em>Find burgers near you.</em>
          <Link className="gold" href="/explore?q=Burger">
            See the menu <ArrowRight />
          </Link>
        </div>
        <div className="filmNav">
          {[0, 0.47, 0.9].map((s, i) => (
            <button
              key={i}
              aria-label={["The burger", "The build", "The line-up"][i]}
              onClick={() => go(s)}
            />
          ))}
        </div>
        <span className="filmCredit">Illustrative food film</span>
        <Link className="chatFilm" href="/genie" aria-label="Chat with Genie">
          <MessageSquare />
        </Link>
      </div>
    </div>
  );
}
