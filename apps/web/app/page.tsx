"use client";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Mic,
  Users,
  Unplug,
  Compass,
} from "lucide-react";
import { motion, useMotionValue, useSpring, useReducedMotion } from "motion/react";
import Draft from "./draft";
import "./home.css";
const features = [
  [
    ShieldCheck,
    "Crave Shield",
    "Check diet, listed allergens and the full cart total before ordering. You approve the final price.",
    "/shield",
  ],
  [
    Mic,
    "Speak your order",
    "Dictate a craving in a supported browser. Review the transcript before you send it.",
    "/genie",
  ],
  [
    Users,
    "Crave Together",
    "Invite friends to one basket. Every member’s saved restrictions apply to the shared meal.",
    "/together",
  ],
  [
    Unplug,
    "Bring your assistant",
    "Model Context Protocol lets compatible assistants search menus and order with the same safeguards.",
    "/connect",
  ],
] as const;
export default function Home() {
  const x = useMotionValue(0),
    y = useMotionValue(0),
    rx = useSpring(x),
    ry = useSpring(y),
    reduce = useReducedMotion();
  return (
    <main className="home">
      <section className="hero">
        <div className="intro">
          <div className="row eyebrow">
            <Sparkles size={17} />
            Conversational food ordering
          </div>
          <h1>
            Your cravings.
            <br />
            Your rules.
            <br />
            <em>Any assistant.</em>
          </h1>
          <p>
            Tell Genie what you feel like eating. Find food that fits your diet, budget and
            schedule, then approve every order yourself.
          </p>
          <div className="row">
            <Link href="/genie" className="btn solid">
              Open Genie <ArrowUpRight size={20} />
            </Link>
            <Link href="/explore" className="btn">
              <Compass size={19} /> Try live demo
            </Link>
          </div>
          <small className="hint">Live menus from the Twiggy dataset · Simulated delivery</small>
        </div>
        <div
          className="stage"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            x.set(12 * (0.5 - (e.clientY - r.y) / r.height));
            y.set(15 * ((e.clientX - r.x) / r.width - 0.5));
          }}
          onPointerLeave={() => {
            x.set(0);
            y.set(0);
          }}
        >
          <div className="disc" />
          <div className="orbit" />
          <div className="orbit second" />
          <motion.div className="levitate" style={reduce ? {} : { rotateX: rx, rotateY: ry }}>
            <Image
              priority
              unoptimized
              src="/food/hero.png"
              alt="Illustration of a floating bowl of paneer tikka with lime and chilli"
              width={1024}
              height={1024}
            />
          </motion.div>
          <Link href="/shield" className="seal">
            <ShieldCheck size={31} />
            Crave Shield<small>Explore checks ↗</small>
          </Link>
          <Link href="/genie?sample=spicy" className="sample">
            <span>
              <Sparkles size={20} />
            </span>
            <span>
              <small>TRY ASKING GENIE</small>“Spicy, veg, under ₹300”
            </span>
            <ArrowUpRight size={19} />
          </Link>
        </div>
      </section>
      <section className="strip" id="how">
        <div>
          <h2>
            From craving
            <br />
            to checkout.
          </h2>
          {["Describe your meal", "Compare real menu options", "Review & confirm"].map((s, i) => (
            <div key={s}>
              <b>0{i + 1}</b>
              <h3>{s}</h3>
              <p>
                {
                  [
                    "Type or speak. Set a budget and tell us what to avoid.",
                    "See prices, spice levels and estimated delivery times.",
                    "Check your cart and address. Nothing is placed until you approve.",
                  ][i]
                }
              </p>
            </div>
          ))}
        </div>
      </section>
      <div className="featureGrid">
        {features.map(([Icon, title, body, url]) => (
          <Link href={url} key={url}>
            <Icon size={30} />
            <h2>
              {title} <ArrowRight />
            </h2>
            <p>{body}</p>
          </Link>
        ))}
      </div>
      <Draft />
      <footer className="between">
        <span>CraveOS · Powered by Twiggy</span>
        <a href="https://github.com/deveshsinghal09/craveos">GitHub ↗</a>
        <Link href="/connect">MCP documentation</Link>
        <Link href="/evaluations">Evaluations</Link>
        <span>Illustrative imagery</span>
      </footer>
    </main>
  );
}
