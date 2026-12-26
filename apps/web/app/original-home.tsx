"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  ArrowDown,
  ShieldCheck,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  AudioLines,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import Draft from "./draft";
import { Visual } from "./visual";
import { NetworkPanel } from "./network";
import "./home.css";
import Ember from "./ember";
const categories = ["Biryani", "Paneer", "Pizza", "Burgers", "South Indian", "Desserts", "Drinks"];
function Discovery() {
  const drag = useRef<number | null>(null);
  const [index, set] = useState(0),
    i = ((index % 7) + 7) % 7,
    term = categories[i]!;
  return (
    <section className="chapter split specials">
      <div>
        <div className="kicker">On the menu</div>
        <h2>
          What’s your
          <br />
          flavour?
        </h2>
        <p>Pick a craving to explore dishes in your city. Photos are illustrative.</p>
        <div className="row flavours">
          {categories.map((name, k) => (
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
          <Visual kind="wheel" step={index} />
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
export default function Home() {
  return (
    <main className="home">
      {process.env.NEXT_PUBLIC_EMBER === "1" ? (
        <Ember />
      ) : (
        <div id="journey">
          <div className="plinth">
            <div className="stageArt">
              <div className="sunplate" />
              <Visual story kind="burger" />
              <span className="caption">
                Paneer stack <i /> 3D illustration
              </span>
            </div>
          </div>
          <section className="chapter opening">
            <div className="copy">
              <div className="kicker">
                <i /> Genie · Food ordering assistant
              </div>
              <h1>
                Cravings,
                <br />
                meet
                <br />
                <span>intelligence.</span>
              </h1>
              <p>
                Tell Genie what you crave. Compare dishes that fit your diet and budget, then review
                every item before you order.
              </p>
              <div className="row">
                <Link className="btn primary" href="/genie">
                  Start ordering <ArrowUpRight size={19} />
                </Link>
                <a className="tour" href="#layers">
                  See how it works <ArrowDown size={16} />
                </a>
              </div>
            </div>
          </section>
          <section className="chapter" id="layers">
            <motion.div className="copy" initial={{ opacity: 0.8 }} whileInView={{ opacity: 1 }}>
              <div className="kicker">Inside the stack · Illustration</div>
              <h2>Every ingredient matters.</h2>
              <p>
                Take a closer look at the layers. In a real order, Genie checks the menu’s listed
                ingredients and allergens against your profile.
              </p>
              <div className="row layers">
                {["Brioche", "Chutney", "Onion", "Tomato", "Paneer", "Greens"].map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </div>
            </motion.div>
          </section>
          <section className="chapter">
            <div className="copy">
              <div className="kicker">Example preferences</div>
              <h2>
                Your food,
                <br />
                your rules.
              </h2>
              <div className="row layers">
                {[
                  "Vegetarian",
                  "Jain-friendly",
                  "No peanuts",
                  "Under budget",
                  "Delivery deadline",
                ].map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </div>
              <p>
                Crave Shield checks your cart again before you confirm. Kitchen cross-contact can’t
                be ruled out.
              </p>
              <Link href="/shield" className="btn solid">
                <ShieldCheck size={18} /> Test the safeguards
              </Link>
            </div>
          </section>
        </div>
      )}{" "}
      <Discovery />
      <section id="how" className="chapter split darkband">
        <div>
          <div className="kicker">How it works</div>
          <h2>
            Ask Genie.
            <br />
            Review it.
            <br />
            You decide.
          </h2>
          <p>
            Type or dictate your order in English, Hindi or Hinglish. Invite friends to build a
            shared cart.
          </p>
          <div className="row">
            <Link className="btn primary" href="/genie">
              <AudioLines /> Open Genie
            </Link>
            <Link href="/together" className="tour">
              <Users /> Crave Together
            </Link>
            <Link href="/shield" className="tour">
              <ShieldCheck />
              Crave Shield
            </Link>
          </div>
        </div>
        <div className="ticket">
          <small>Illustrative conversation</small>
          <h3>“Something spicy, vegetarian, under ₹300, no peanuts.”</h3>
          <div className="row">
            {["Spicy", "Veg", "₹300 max", "Avoid peanuts"].map((s, i) => (
              <motion.span
                className="chip"
                key={s}
                initial={{ y: 14, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                transition={{ delay: i * 0.12 }}
              >
                {s}
              </motion.span>
            ))}
          </div>
          <p>Review eligible dishes → add your choice to the cart → approve the exact total.</p>
        </div>
      </section>
      <section className="chapter">
        <NetworkPanel />
      </section>
      <section className="chapter split">
        <div>
          <div className="kicker">Delivery simulator · illustration</div>
          <h2>Kitchen to doorstep.</h2>
          <p>Follow each step of a simulated order, from preparation to delivery. No live GPS.</p>
          <Link className="btn solid" href="/orders">
            Track your orders <ArrowRight size={18} />
          </Link>
        </div>
        <Visual kind="city" play />
      </section>
      <section className="chapter split finale">
        <div>
          <h2>
            Good food,
            <br />
            on your terms.
          </h2>
          <p>Your cravings. Your rules. Any assistant.</p>
          <Link href="/genie" className="btn primary">
            Start ordering <ArrowUpRight />
          </Link>
        </div>
        <Visual kind="burger" />
      </section>
      <Draft />
      <footer className="between">
        <span>CraveOS · Powered by Twiggy</span>
        <a href="https://github.com/deveshsinghal09/craveos">GitHub ↗</a>
        <Link href="/connect">MCP documentation</Link>
        <Link href="/evaluations">Evaluations</Link>
      </footer>
    </main>
  );
}
