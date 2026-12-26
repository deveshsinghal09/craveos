"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Play, Square } from "lucide-react";
import { Hamper } from "../illustrations";

export function Tiffin() {
  const frame = useRef<HTMLElement>(null);
  const [motion, setMotion] = useState(false);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const available = process.env.NEXT_PUBLIC_TIFFIN === "1" && !failed;
  useEffect(() => {
    if (!available || !frame.current) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotion(!media.matches);
    update();
    media.addEventListener("change", update);
    const observer = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting));
    observer.observe(frame.current);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, [available]);
  return (
    <figure className="tiffin-frame" ref={frame}>
      {available ? (
        <>
          <Image
            src={motion && visible ? "/food/tiffin.gif" : "/food/tiffin-open.jpg"}
            alt="Illustration of a three-tier tiffin with salad, paneer and rice"
            unoptimized
            priority
            width={800}
            height={450}
            onError={() => setFailed(true)}
          />
          <button
            type="button"
            aria-label={motion ? "Stop tiffin animation" : "Play tiffin animation"}
            onClick={() => setMotion((value) => !value)}
          >
            {motion ? <Square size={14} fill="currentColor" /> : <Play size={17} />}
          </button>
        </>
      ) : (
        <Hamper />
      )}
    </figure>
  );
}
