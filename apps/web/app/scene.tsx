"use client";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { coursePhotos } from "./courses";
import type { SceneProps } from "./visual";

function Burger({ story, step = 0, angle = 0, zoom = 1 }: SceneProps) {
  const { scene } = useLoader(GLTFLoader, "/food/paneer.glb");
  const model = useMemo(() => {
      const copy = scene.clone();
      copy.traverse((part) => {
        if (part instanceof T.Mesh) {
          part.castShadow = true;
          part.receiveShadow = true;
        }
      });
      return copy;
    }, [scene]),
    progress = useRef(0),
    group = useRef<T.Group>(null),
    rim = useRef<T.DirectionalLight>(null);
  const { gl, scene: world } = useThree();
  useEffect(() => {
    const env = new RoomEnvironment(),
      gen = new T.PMREMGenerator(gl),
      map = gen.fromScene(env, 0.04);
    world.environment = map.texture;
    world.environmentIntensity = 0.22;
    gen.dispose();
    env.dispose();
    return () => {
      world.environment = null;
      map.dispose();
    };
  }, [gl, world]);
  useEffect(() => {
    if (!story) return;
    gsap.registerPlugin(ScrollTrigger);
    const trigger = ScrollTrigger.create({
      trigger: "#journey",
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        progress.current = self.progress;
      },
    });
    progress.current = trigger.progress;
    return () => trigger.kill();
  }, [story]);
  useFrame(({ clock, camera }, dt) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime,
      p = story ? progress.current : step * 0.5;
    const split = Math.min(1, p * 2.45, (1 - p) * 2.45);
    const damp = (from: number, to: number) => T.MathUtils.damp(from, to, 8, Math.min(dt, 0.08));
    model.children.forEach((part, i) => {
      part.position.y = damp(part.position.y, (i - 3) * 0.405 * split);
    });
    g.rotation.y = damp(
      g.rotation.y,
      angle + (story || angle === 0 ? 0.24 * Math.sin(t * 0.38) : 0) + p * 2.2,
    );
    g.rotation.z = damp(g.rotation.z, -0.105 + 0.19 * p + cursor.x * 0.09);
    g.rotation.x = damp(g.rotation.x, 0.235 + cursor.y * 0.12 - 0.14 * split);
    g.position.y = 0.018 * Math.sin(t * 1.2);
    camera.position.z = damp(camera.position.z, (6.55 + split * 3.4) / zoom);
    if (rim.current) rim.current.intensity = 2.5 + 2 * split;
  });
  return (
    <>
      <group ref={group}>
        <primitive object={model} dispose={null} />
      </group>
      <directionalLight ref={rim} position={[3, 3, -3]} color="#ffde99" intensity={3} />
    </>
  );
}
const cursor = { x: 0, y: 0 };
function Network({ kind, step = 0 }: SceneProps) {
  const g = useRef<T.Group>(null),
    shield = kind === "shield",
    count = shield ? 7 : 5;
  const shape = useMemo(() => {
    const s = new T.Shape();
    s.moveTo(0, 0.64);
    s.lineTo(0.5, 0.44);
    s.quadraticCurveTo(0.55, -0.38, 0, -0.62);
    s.quadraticCurveTo(-0.55, -0.38, -0.5, 0.44);
    s.closePath();
    return s;
  }, []);
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.y = 0.32 * Math.sin(clock.elapsedTime * 0.65);
  });
  return (
    <group ref={g} rotation={[0.18, 0, -0.1]}>
      <mesh>
        {shield ? (
          <extrudeGeometry
            args={[shape, { depth: 0.18, bevelSize: 0.045, bevelThickness: 0.06 }]}
          />
        ) : (
          <icosahedronGeometry args={[0.51, 1]} />
        )}
        <meshStandardMaterial color="#9fdc53" metalness={0.32} roughness={0.27} />
      </mesh>
      {[1.22, 1.36].map((r, i) => (
        <mesh key={r} rotation={[i * 0.52, 0, 0]}>
          <torusGeometry args={[r, 0.008, 6, 90]} />
          <meshBasicMaterial color="#83ad8f" />
        </mesh>
      ))}
      {Array.from({ length: count }, (_, i) => (
        <group key={i} rotation={[0, 0, (i * Math.PI * 2) / count - (step * Math.PI * 2) / count]}>
          <mesh position={[0, 0.86, 0]}>
            <boxGeometry args={[0.009, 0.76, 0.009]} />
            <meshBasicMaterial color="#84ad8f" />
          </mesh>
          <mesh position={[0, 1.22, 0]}>
            <sphereGeometry args={[step === i ? 0.17 : 0.106, 20, 14]} />
            <meshStandardMaterial color={step === i ? "#ff7940" : "#dbf787"} />
          </mesh>
        </group>
      ))}
      <Pulse />
    </group>
  );
}
function Pulse() {
  const g = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.z = -clock.elapsedTime;
  });
  return (
    <group ref={g}>
      <mesh position={[1.22, 0, 0]}>
        <sphereGeometry args={[0.04]} />
        <meshBasicMaterial color="white" />
      </mesh>
    </group>
  );
}
function City({ step = 0, play }: SceneProps) {
  const bike = useRef<T.Group>(null);
  useFrame(({ clock }, dt) => {
    if (bike.current)
      bike.current.position.x = T.MathUtils.damp(
        bike.current.position.x,
        play
          ? -1.15 + 2.3 * ((clock.elapsedTime % 7) / 7)
          : ([-1.15, -1.15, -1.15, 0, 1.15][step] ?? -1.15),
        3,
        dt,
      );
  });
  function block(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    return (
      <mesh position={[x, y, z]}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={color} />
      </mesh>
    );
  }
  return (
    <group rotation={[0.52, -0.41, 0]} scale={0.84}>
      {block(0, -0.4, 0, 3.85, 0.22, 2.28, "#568655")}
      {block(0, -0.28, 0.61, 3.85, 0.03, 0.68, "#434b49")}
      {Array.from({ length: 10 }, (_, i) => (
        <group key={i}>{block(i * 0.39 - 1.75, -0.25, 0.68, 0.22, 0.02, 0.03, "ivory")}</group>
      ))}
      {[-1.18, 1.18].map((x) => (
        <group key={x} position={[x, 0, -0.42]}>
          {block(0, 0.22, 0, 1.06, 1, 0.86, x < 0 ? "#ffdda0" : "#edefda")}
          {block(0, 0.76, 0, 1.17, 0.12, 1, "#275447")}
          {block(0.25, -0.01, 0.44, 0.22, 0.51, 0.04, "#285244")}
          {block(-0.18, 0.05, 0.44, 0.45, 0.3, 0.04, x < 0 && step === 2 ? "#ffb432" : "#599592")}
          {Array.from({ length: 7 }, (_, i) => (
            <group key={i}>
              {block(
                i * 0.16 - 0.48,
                0.42,
                0.52,
                0.16,
                0.14,
                0.33,
                i % 2 ? "ivory" : x < 0 ? "#f04f2b" : "#5b9460",
              )}
            </group>
          ))}
        </group>
      ))}
      {[-0.43, 0.06, 0.45].map((x) => (
        <group key={x} position={[x, 0, -0.42 + x]}>
          {block(0, 0, 0, 0.085, 0.6, 0.085, "#8e6641")}
          <mesh position={[0, 0.45, 0]}>
            <icosahedronGeometry args={[0.29, 1]} />
            <meshStandardMaterial color="#88c74b" />
          </mesh>
        </group>
      ))}
      <group ref={bike} position={[-1.15, -0.12, 0.51]}>
        {[-0.19, 0.19].map((x) => (
          <mesh key={x} position={[x, 0, 0]}>
            <torusGeometry args={[0.085, 0.035, 8, 20]} />
            <meshStandardMaterial color="#181f24" />
          </mesh>
        ))}
        {block(0, 0.1, 0, 0.46, 0.12, 0.16, "#ff6129")}
        {block(-0.15, 0.25, 0, 0.22, 0.21, 0.19, "#ddfc74")}
        {block(0.16, 0.24, 0, 0.06, 0.28, 0.12, "#ff6129")}
      </group>
    </group>
  );
}
function Wheel({ step = 0, photos = coursePhotos }: SceneProps) {
  const textures = useLoader(T.TextureLoader, photos);
  // Keep adjacent plates apart while preserving the front plate's distance to the camera.
  const radius = 0.76 / Math.tan(Math.PI / textures.length);
  const requestFrame = useThree((state) => state.invalidate);
  // The idle canvas needs an explicit first frame when only the selected index changes.
  useEffect(() => {
    requestFrame();
  }, [step, requestFrame]);
  // Preserve the photo aspect ratio and centre crop to a circular plate.
  useEffect(() => {
    for (const map of textures) {
      const img = map.image as HTMLImageElement;
      const aspect = img.naturalWidth / img.naturalHeight;
      map.center.set(0.5, 0.5);
      map.repeat.set(Math.min(1, 1 / aspect), Math.min(1, aspect));
      map.colorSpace = T.SRGBColorSpace;
      map.needsUpdate = true;
    }
    requestFrame();
  }, [textures, requestFrame]);
  const g = useRef<T.Group>(null);
  useFrame(({ invalidate }, dt) => {
    if (!g.current) return;
    const ring = g.current;
    const delta = (-step * 2 * Math.PI) / textures.length - ring.rotation.y;
    const distance = Math.atan2(Math.sin(delta), Math.cos(delta));
    ring.rotation.y +=
      Math.abs(distance) < 0.001 ? distance : distance * (1 - Math.exp(-8 * Math.min(dt, 0.08)));
    ring.children.forEach((plate) => {
      plate.visible = Math.cos(plate.rotation.y + ring.rotation.y) > 0;
    });
    ring.rotation.z = 0.045 * Math.sin(distance);
    if (Math.abs(distance) >= 0.001) invalidate();
  });
  return (
    <group ref={g} position-z={1.57 - radius}>
      {textures.map((map, i) => (
        <group key={i} rotation={[0, (i * 2 * Math.PI) / textures.length, 0]}>
          <group position={[0, 0, radius]}>
            <mesh rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[0.71, 0.58, 0.095, 96]} />
              <meshStandardMaterial color="#fff4d9" roughness={0.3} />
            </mesh>
            <mesh position-z={0.062}>
              <torusGeometry args={[0.687, 0.03, 12, 96]} />
              <meshStandardMaterial color="#456231" roughness={0.26} />
            </mesh>
            <mesh position-z={0.052}>
              <torusGeometry args={[0.614, 0.008, 10, 96]} />
              <meshStandardMaterial color="#456231" />
            </mesh>
            <mesh position-z={0.051}>
              <circleGeometry args={[0.59, 96]} />
              <meshBasicMaterial map={map} transparent toneMapped={false} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}
function Ready() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const node = gl.domElement.closest(".visual");
    const clear = () => node?.classList.remove("rendered");
    const ready = () => {
      if (!gl.getContext().isContextLost()) node?.classList.add("rendered");
    };
    ready();
    gl.domElement.addEventListener("webglcontextrestored", ready);
    gl.domElement.addEventListener("webglcontextlost", clear);
    return () => {
      clear();
      gl.domElement.removeEventListener("webglcontextlost", clear);
      gl.domElement.removeEventListener("webglcontextrestored", ready);
    };
  }, [gl]);
  return null;
}
export default function Scene(props: SceneProps) {
  const box = useRef<HTMLDivElement>(null),
    [on, set] = useState(false);
  useEffect(() => {
    let visible = false;
    const sync = () => set(visible && !document.hidden);
    const observe = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      sync();
    });
    document.addEventListener("visibilitychange", sync);
    observe.observe(box.current!);
    function move(e: PointerEvent) {
      cursor.x = e.clientX / innerWidth - 0.5;
      cursor.y = e.clientY / innerHeight - 0.5;
    }
    if (props.story) window.addEventListener("pointermove", move);
    return () => {
      observe.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", move);
    };
  }, [props.story]);
  return (
    <div className="renderer" ref={box}>
      {on && (
        <Canvas
          frameloop={props.kind === "wheel" ? "demand" : "always"}
          shadows={props.kind === "burger" ? { type: T.PCFShadowMap } : false}
          camera={{ position: [0, 0, 5.65], fov: 35 }}
          dpr={[1, innerWidth < 760 || navigator.hardwareConcurrency < 6 ? 1 : 1.6]}
          gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        >
          <hemisphereLight intensity={0.94} groundColor="#ffc8a8" />
          <directionalLight
            castShadow={props.kind === "burger"}
            shadow-mapSize={[512, 512]}
            shadow-normalBias={0.012}
            shadow-bias={-0.0003}
            shadow-camera-left={-3}
            shadow-camera-right={3}
            shadow-camera-top={3}
            shadow-camera-bottom={-3}
            position={[-4, 6, 4]}
            intensity={2.15}
          />
          <Suspense fallback={null}>
            {props.kind === "burger" ? (
              <Burger {...props} />
            ) : props.kind === "city" ? (
              <City {...props} />
            ) : props.kind === "wheel" ? (
              <Wheel {...props} />
            ) : (
              <Network {...props} />
            )}
            <Ready />
          </Suspense>
        </Canvas>
      )}
    </div>
  );
}
