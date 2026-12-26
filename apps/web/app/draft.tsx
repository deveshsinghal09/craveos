"use client";

import { useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@craveos/ui";
import { useFoodDiscovery } from "./live";
import { Bowl } from "./bowl";

const groups = [
  ["Diet", "Any", "Vegetarian", "Non-vegetarian", "Vegan", "Eggetarian", "Jain"],
  ["Spice", "Mild", "Medium", "Hot"],
  ["Budget", "₹200", "₹350", "₹500", "No limit"],
] as const;
const initial = ["Any", "Medium", "₹350"];
export default function Draft() {
  const { meat } = useFoodDiscovery();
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
      <section className="grid items-center gap-10 py-10 lg:grid-cols-2 lg:gap-20 lg:py-16">
        <section>
          <h2 className="font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-7xl">
            What are you
            <br /> craving<span className="text-sea">?</span>
          </h2>
          <p className="mt-4 mb-7">Copy your request into your food assistant.</p>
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
            className="mb-1 mt-2 w-full rounded-xl border border-ink/30 bg-paper px-4 py-3"
            placeholder={meat ? "Try paneer or chicken biryani" : "Try masala dosa or paneer"}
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
        <section className="rounded-xl bg-mint p-6 sm:p-10">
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
            {diet === "Vegan" && !feedback
              ? "Check ingredients with the restaurant. Vegan dishes aren’t verified."
              : feedback && feedback !== "Copied"
                ? feedback
                : ""}
          </p>
        </section>
      </section>
    </div>
  );
}
