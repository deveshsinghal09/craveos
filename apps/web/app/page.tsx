"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Copy, Utensils, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@craveos/ui";
import { Bowl } from "./bowl";

const groups = [
  ["Diet", "Any", "Vegetarian", "Vegan", "Jain"],
  ["Spice", "Mild", "Medium", "Hot"],
  ["Budget", "₹200", "₹350", "₹500", "No limit"],
] as const;
const initial = ["Any", "Medium", "₹350"];
export default function Home() {
  const [choices, setChoices] = useState(initial);
  const [dish, setDish] = useState("");
  const [feedback, setFeedback] = useState("");
  const reduced = useReducedMotion();
  const [diet, spice, budget] = choices;
  const request = [
    "Find me " + (dish.trim() || "a meal") + ".",
    diet === "Any" ? "" : "It must be " + diet + ".",
    "Spice level: " + spice + ".",
    budget === "No limit" ? "" : "Keep the total within " + budget + ", including fees.",
    "Ask me before placing any order.",
  ]
    .filter(Boolean)
    .join(" ");
  async function copy() {
    try {
      await navigator.clipboard.writeText(request);
      setFeedback("Copied");
    } catch {
      setFeedback("Select the request above to copy it manually.");
    }
  }
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-10">
      <header className="flex items-center justify-between border-b border-ink/15 py-6">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-papaya p-2">
            <Utensils size={21} />
          </span>
          <strong className="text-2xl tracking-tight">CraveOS</strong>
          <span className="text-sm">by Twiggy</span>
        </div>
        <Link
          href="/genie"
          className="ml-auto mr-3 text-sm font-bold text-sea underline underline-offset-4"
        >
          Genie
        </Link>
        <Link href="/account" className="text-sm font-bold underline underline-offset-4">
          My account
        </Link>
      </header>
      <main className="grid items-center gap-10 py-10 lg:grid-cols-2 lg:gap-20 lg:py-16">
        <section>
          <h1 className="font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-7xl">
            What are you
            <br /> craving<span className="text-sea">?</span>
          </h1>
          <p className="mt-4 mb-7">Build a meal request to paste into your assistant.</p>
          <label className="font-bold" htmlFor="dish">
            Dish or cuisine
          </label>
          <input
            id="dish"
            value={dish}
            maxLength={120}
            onChange={(e) => {
              setDish(e.target.value);
              setFeedback("");
            }}
            className="mb-1 mt-2 w-full rounded-xl border border-ink/30 bg-white px-4 py-3"
            placeholder="Try masala dosa or Thai curry"
          />
          {groups.map(([title, ...options], i) => (
            <fieldset className="mt-5" key={title}>
              <legend className="mb-2 font-bold">{title}</legend>
              <div className="flex flex-wrap gap-2">
                {options.map((option) => (
                  <Button
                    key={option}
                    variant="choice"
                    aria-pressed={choices[i] === option}
                    onClick={() => {
                      setChoices(choices.map((v, j) => (i === j ? option : v)));
                      setFeedback("");
                    }}
                  >
                    {option}
                  </Button>
                ))}
              </div>
            </fieldset>
          ))}
        </section>
        <section className="rounded-[2rem] bg-mint p-6 sm:p-10">
          <Bowl />
          <div className="mt-5 flex items-center justify-between">
            <h2 className="font-bold">Your request</h2>
            <button
              onClick={() => {
                setChoices(initial);
                setDish("");
                setFeedback("");
              }}
              className="flex cursor-pointer items-center gap-1 text-sm underline"
            >
              <RotateCcw size={14} />
              Reset
            </button>
          </div>
          <motion.p
            key={choices.join()}
            initial={reduced ? false : { opacity: 0.6, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="my-5 font-display text-2xl leading-snug wrap-anywhere"
            aria-live="polite"
          >
            {request}
          </motion.p>
          <Button onClick={copy} className="w-full">
            {feedback === "Copied" ? (
              <>
                <Check />
                Copied
              </>
            ) : (
              <>
                <Copy size={18} />
                Copy request
              </>
            )}
          </Button>
          <p className="mt-3 text-center text-sm" role="status">
            {feedback && feedback !== "Copied"
              ? feedback
              : "Draft only. Genie and ordering are unavailable."}
          </p>
        </section>
      </main>
      <footer className="border-t border-ink/15 py-5 text-sm">
        Your cravings. Your rules. Any assistant.
      </footer>
    </div>
  );
}
