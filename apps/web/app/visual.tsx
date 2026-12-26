"use client";
import { Courier } from "./illustrations";
import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { Modal } from "./kit";
import { coursePhotos } from "./courses";
export type SceneProps = {
  kind: "burger" | "network" | "shield" | "city" | "wheel";
  step?: number;
  zoom?: number;
  angle?: number;
  story?: boolean;
  play?: boolean;
};
const Scene = dynamic(() => import("./scene"), { ssr: false });
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
let webgl: boolean | undefined;
export function Visual(props: SceneProps) {
  const [ready, set] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      try {
        if (media.matches) {
          set(false);
          return;
        }
        if (webgl !== undefined) {
          set(webgl);
          return;
        }
        const gl = document.createElement("canvas").getContext("webgl2");
        webgl = !!gl;
        set(webgl);
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {
        set(false);
      }
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return (
    <div className={"visual " + props.kind} aria-hidden="true">
      {props.kind === "burger" && (
        <Image
          alt=""
          src="/food/paneer.webp"
          width={900}
          height={900}
          unoptimized
          priority={props.story === true}
          className="poster"
        />
      )}
      {props.kind === "wheel" && (
        <Image
          unoptimized
          alt=""
          width={420}
          height={420}
          className="fallback dishStill"
          src={
            coursePhotos[
              (((props.step ?? 0) % coursePhotos.length) + coursePhotos.length) %
                coursePhotos.length
            ]!
          }
        />
      )}
      {props.kind === "city" && (
        <div className="fallback rider">
          <Courier />
        </div>
      )}
      {(props.kind === "shield" || props.kind === "network") && (
        <svg className="fallback" viewBox="0 0 300 300">
          <circle cx="150" cy="150" r="116" fill="none" stroke="currentColor" />
          {Array.from({ length: 7 }, (_, i) => (
            <g key={i} transform={"rotate(" + (i * 360) / 7 + " 150 150)"}>
              <path d="M150 150V34" stroke="currentColor" />
              <circle cx="150" cy="34" r="10" fill={i === props.step ? "#ff7940" : "#86ad55"} />
            </g>
          ))}
          <circle cx="150" cy="150" r="48" fill="#d9fa78" />
          <text x="150" y="156" textAnchor="middle" fill="#101611">
            CraveOS
          </text>
        </svg>
      )}
      {ready && (
        <Boundary>
          <Scene {...props} />
        </Boundary>
      )}
    </div>
  );
}
export function Viewer() {
  const [open, set] = useState(false),
    [zoom, z] = useState(1),
    [angle, a] = useState(0),
    [layer, l] = useState(false);
  return (
    <>
      <button className="chip" onClick={() => set(true)}>
        View paneer illustration
      </button>
      {open && (
        <Modal title="Paneer in layers" close={() => set(false)}>
          <div className="inspect">
            <div
              className="viewer"
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  a((v) => v + e.movementX * 0.015);
              }}
            >
              <Visual kind="burger" angle={angle} zoom={zoom} step={layer ? 1 : 0} />
            </div>
            <p>
              Illustrative burger, not this restaurant’s recipe. <span>Drag to turn.</span>
            </p>
            <div className="row">
              <button
                className="icon"
                aria-label="Zoom out"
                onClick={() => z(Math.max(0.6, zoom - 0.2))}
              >
                <ZoomOut />
              </button>
              <button
                className="icon"
                aria-label="Zoom in"
                onClick={() => z(Math.min(1.8, zoom + 0.2))}
              >
                <ZoomIn />
              </button>
              <button
                className="icon"
                aria-label="Reset view"
                onClick={() => {
                  a(0);
                  z(1);
                  l(false);
                }}
              >
                <RotateCcw />
              </button>
              <button className="chip" onClick={() => a(angle + 0.5)}>
                Rotate
              </button>
              <button className="chip" aria-pressed={layer} onClick={() => l(!layer)}>
                Layers
              </button>
            </div>
            {layer && <p>Brioche · chutney · onion · tomato · grilled paneer · greens</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
