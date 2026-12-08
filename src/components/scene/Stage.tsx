"use client";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import CameraRig from "./CameraRig";
import Character from "./Character";
import Laptop from "./Laptop";
import Workspace from "./Workspace";
import { cine, SCREEN } from "./timeline";

export type Tier = "high" | "medium" | "low";

RectAreaLightUniformsLib.init();

const HEAD = new THREE.Vector3(0, 1.3, 0.12);

/** Area light aimed at a point (area lights emit along their local −Z). */
function AreaLight({ color, intensity, w, h, position, aim }: { color: string; intensity: number; w: number; h: number; position: THREE.Vector3Tuple; aim: THREE.Vector3Tuple }) {
  const ref = useRef<THREE.RectAreaLight>(null);
  useLayoutEffect(() => { ref.current?.lookAt(...aim); }, [aim]);
  return <rectAreaLight ref={ref} args={[color, intensity, w, h]} position={position} />;
}

const AIM_MONITOR: THREE.Vector3Tuple = [0, 1.1, 0.3];
const AIM_LAPTOP: THREE.Vector3Tuple = [0, 1.15, 0.4];

function Lights({ tier }: { tier: Tier }) {
  const targets = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.copy(HEAD);
    return o;
  }, []);
  const shadows = tier !== "low";
  return (
    <>
      <primitive object={targets} />
      <hemisphereLight args={["#4a66a8", "#05060a", 1.1]} />
      {/* monitor wall glow onto the face and hands */}
      <AreaLight color="#7cc4ff" intensity={7} w={0.92} h={0.52} position={[0, 1.17, -0.84]} aim={AIM_MONITOR} />
      {/* laptop display glow, towards Yash */}
      <AreaLight color="#c7e6ff" intensity={9} w={0.32} h={0.2} position={[SCREEN.x, SCREEN.y, SCREEN.z + 0.01]} aim={AIM_LAPTOP} />
      {/* key: soft cool top light, the only shadow caster */}
      <spotLight
        position={[-1.2, 3.4, -0.6]} angle={0.55} penumbra={0.9} intensity={80} distance={9} decay={2}
        color="#b9d3ff" target={targets} castShadow={shadows}
        shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0004} shadow-normalBias={0.02}
      />
      {/* rims: violet behind-right, cyan behind-left */}
      <spotLight position={[1.8, 2.4, 1.9]} angle={0.5} penumbra={1} intensity={55} distance={8} decay={2} color="#8b5cf6" target={targets} />
      <spotLight position={[-2.0, 2.0, 1.6]} angle={0.5} penumbra={1} intensity={35} distance={8} decay={2} color="#22d3ee" target={targets} />
      {/* faint warm fill so skin doesn't go grey (kept low: the face texture has its own light) */}
      <pointLight position={[0.5, 1.42, -0.35]} intensity={0.45} distance={2} decay={2} color="#ffd2b8" />
      <pointLight position={[-0.5, 1.42, -0.4]} intensity={0.4} distance={2} decay={2} color="#ffd2b8" />
    </>
  );
}

/** Subscribe to the scroll-dim state (page content covering the scene). */
function useDimmed() {
  const [dimmed, setDimmed] = useState(cine.dimmed);
  useEffect(() => {
    const on = (e: Event) => setDimmed((e as CustomEvent<boolean>).detail);
    window.addEventListener("scene:dim", on);
    setDimmed(cine.dimmed); // in case it changed before this mounted
    return () => window.removeEventListener("scene:dim", on);
  }, []);
  return dimmed;
}

/**
 * While page content covers the scene (behind a 74% dark layer), spend less GPU on detail nobody
 * can see: 1x resolution and frozen shadow maps. Full quality returns in the hero. This keeps the
 * GPU free for the browser's own scrolling and compositing.
 */
function DimSavings({ base }: { base: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const gl = useThree((s) => s.gl);
  const dimmed = useDimmed();
  useEffect(() => {
    setDpr(dimmed ? Math.min(base, 1) : base);
    gl.shadowMap.autoUpdate = !dimmed;
    gl.shadowMap.needsUpdate = true;
  }, [dimmed, base, setDpr, gl]);
  return null;
}

function Effects({ tier }: { tier: Tier }) {
  const dimmed = useDimmed();
  // MSAA is the single most expensive pass; under the dim layer its effect is invisible.
  const msaa = tier === "high" && !dimmed ? 4 : 0;
  return (
    <EffectComposer multisampling={msaa} enableNormalPass={false}>
      <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.9} luminanceSmoothing={0.15} />
      <Vignette offset={0.28} darkness={0.7} />
    </EffectComposer>
  );
}

/**
 * Compile every shader before the scene fades in (in parallel where the browser supports it),
 * so the first seconds of the animation don't stutter.
 */
function Warmup({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    let alive = true;
    gl.compileAsync(scene, camera)
      .catch(() => undefined)
      .finally(() => { if (alive) requestAnimationFrame(() => requestAnimationFrame(onReady)); });
    return () => { alive = false; };
  }, [gl, scene, camera, onReady]);
  return null;
}

export default function Stage({ tier, animate, onReady, onDecline }: { tier: Tier; animate: boolean; onReady: () => void; onDecline: () => void }) {
  const base = tier === "high" ? Math.min(1.75, window.devicePixelRatio) : tier === "medium" ? Math.min(1.4, window.devicePixelRatio) : Math.min(1.25, window.devicePixelRatio);
  const effects = tier !== "low";
  return (
    <Canvas
      dpr={base}
      frameloop={animate ? "always" : "demand"}
      shadows={tier !== "low"}
      camera={{ position: [-4.6, 2.5, 1], fov: 38, near: 0.02, far: 60 }}
      gl={{ antialias: !effects, powerPreference: "high-performance", alpha: false, stencil: false }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.5;
        scene.background = new THREE.Color("#03050b");
        scene.fog = new THREE.FogExp2("#03050b", 0.075);
      }}
      aria-hidden
    >
      <DimSavings base={base} />
      {/* Safety net for genuinely struggling devices only: a sustained frame rate under ~22 fps.
          (drei's default would downgrade below 50 fps, which recompiles shaders mid-animation
          and freezes the page for seconds, on hardware that handles the scene fine.) */}
      <PerformanceMonitor bounds={() => [22, 1000]} flipflops={1} onDecline={onDecline} />
      <CameraRig />
      <Lights tier={tier} />
      <Suspense fallback={null}>
        {/* Procedural environment for reflections: rendered once, no HDR download. */}
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={2} color="#22d3ee" position={[-3, 2, -2]} scale={[4, 1, 1]} />
          <Lightformer form="rect" intensity={1.5} color="#8b5cf6" position={[3, 2.5, 2]} scale={[4, 1, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#e0f2fe" position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[3, 3, 1]} />
        </Environment>
        <Workspace tier={tier} />
        <Laptop />
        <Character />
        <Warmup onReady={onReady} />
      </Suspense>
      {effects && <Effects tier={tier} />}
    </Canvas>
  );
}
