"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Grid, MeshReflectorMaterial, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { cine } from "./timeline";
import { createScreen, onCamera, paintCode, paintGraph, paintHoloNet, paintHoloRag, paintHoloWave, paintTelemetry, type Screen } from "./screens";
import type { Tier } from "./Stage";

const DESK_W = 2.3, DESK_D = 0.8, DESK_Y = 0.74, DESK_Z = -0.55;
const METAL = { color: "#10141f", metalness: 0.8, roughness: 0.35 } as const;

/** Glow strip: unlit and brighter than 1 so bloom picks it up. */
function Strip({ args, position, color = "#22d3ee", power = 3, rotation }: { args: [number, number, number]; position: [number, number, number]; color?: string; power?: number; rotation?: [number, number, number] }) {
  const c = useMemo(() => new THREE.Color(color).multiplyScalar(power), [color, power]);
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={args} />
      <meshBasicMaterial color={c} toneMapped={false} />
    </mesh>
  );
}

/** Throttled canvas-texture animation shared by monitors and holograms. */
function useLiveScreen(w: number, h: number, paint: (s: Screen, t: number) => void, fps: number, offset = 0) {
  const gl = useThree((s) => s.gl);
  const screen = useMemo(() => createScreen(w, h, gl.capabilities.getMaxAnisotropy()), [w, h, gl]);
  const last = useRef(-1);
  useEffect(() => () => screen.texture.dispose(), [screen]);
  useFrame(() => {
    const slot = Math.floor(cine.time * fps + offset);
    if (slot === last.current || !onCamera(screen)) return;
    last.current = slot;
    paint(screen, cine.time);
    screen.texture.needsUpdate = true;
  });
  return screen;
}

function Monitor({ w, h, position, rotY = 0, paint, fps, offset, res }: {
  w: number; h: number; position: [number, number, number]; rotY?: number;
  paint: (s: Screen, t: number) => void; fps: number; offset: number; res: [number, number];
}) {
  const screen = useLiveScreen(res[0], res[1], paint, fps, offset);
  const standH = position[1] - DESK_Y - h / 2 + 0.04;
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <RoundedBox args={[w + 0.025, h + 0.025, 0.028]} radius={0.008} smoothness={3} castShadow>
        <meshStandardMaterial color="#0b0e15" metalness={0.6} roughness={0.4} />
      </RoundedBox>
      <mesh position={[0, 0, 0.0145]} onBeforeRender={screen.markSeen}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={screen.texture} toneMapped={false} color="#e6e6e6" />
      </mesh>
      {/* back light (ambient monitor glow onto the wall/floor behind) */}
      <Strip args={[w * 0.8, 0.006, 0.006]} position={[0, -h / 2 + 0.01, -0.02]} color="#3b82f6" power={2.5} />
      {/* stand */}
      <mesh position={[0, -h / 2 - standH / 2 + 0.02, -0.06]} castShadow>
        <boxGeometry args={[0.04, standH, 0.025]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
      <mesh position={[0, DESK_Y + 0.006 - position[1], -0.03]} receiveShadow>
        <boxGeometry args={[0.2, 0.012, 0.16]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
    </group>
  );
}

function Desk() {
  return (
    <group>
      <RoundedBox args={[DESK_W, 0.04, DESK_D]} radius={0.012} smoothness={3} position={[0, DESK_Y - 0.02, DESK_Z]} castShadow receiveShadow>
        <meshStandardMaterial color="#0c111c" metalness={0.55} roughness={0.28} />
      </RoundedBox>
      {/* front edge light, under the lip */}
      <Strip args={[DESK_W - 0.06, 0.005, 0.005]} position={[0, DESK_Y - 0.045, DESK_Z + DESK_D / 2 - 0.02]} power={3.2} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (DESK_W / 2 - 0.08), (DESK_Y - 0.04) / 2, DESK_Z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.05, DESK_Y - 0.04, DESK_D - 0.12]} />
            <meshStandardMaterial {...METAL} />
          </mesh>
          <Strip args={[0.006, DESK_Y - 0.2, 0.006]} position={[-s * 0.03, 0, DESK_D / 2 - 0.08]} color="#a78bfa" power={2.2} />
        </group>
      ))}
      {/* cable tray */}
      <mesh position={[0, DESK_Y - 0.12, DESK_Z - 0.25]}>
        <boxGeometry args={[1.4, 0.05, 0.12]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
    </group>
  );
}

function Peripherals() {
  return (
    <group>
      {/* mouse pad + mouse */}
      <group position={[0.48, DESK_Y, -0.36]}>
        <RoundedBox args={[0.32, 0.004, 0.26]} radius={0.002} smoothness={2} position={[0, 0.002, 0]} receiveShadow>
          <meshStandardMaterial color="#0a0d14" roughness={0.9} />
        </RoundedBox>
        <Strip args={[0.32, 0.002, 0.002]} position={[0, 0.004, 0.13]} power={2} />
        <mesh position={[0.02, 0.018, 0.02]} scale={[0.032, 0.018, 0.055]} castShadow>
          <sphereGeometry args={[1, 20, 12]} />
          <meshStandardMaterial color="#141925" metalness={0.4} roughness={0.35} />
        </mesh>
      </group>
      {/* mug */}
      <group position={[-0.5, DESK_Y, -0.38]}>
        <mesh position={[0, 0.05, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.036, 0.1, 24]} />
          <meshStandardMaterial color="#1d2435" roughness={0.5} />
        </mesh>
        <mesh position={[0.045, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.022, 0.006, 8, 16]} />
          <meshStandardMaterial color="#1d2435" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.097, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.035, 20]} />
          <meshStandardMaterial color="#2a1a10" roughness={0.2} />
        </mesh>
      </group>
      {/* headphones on a stand */}
      <group position={[-0.82, DESK_Y, -0.42]}>
        <mesh position={[0, 0.003, 0]}><cylinderGeometry args={[0.06, 0.07, 0.006, 24]} /><meshStandardMaterial {...METAL} /></mesh>
        <mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.006, 0.006, 0.26, 10]} /><meshStandardMaterial {...METAL} /></mesh>
        <mesh position={[0, 0.24, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.085, 0.012, 10, 28, Math.PI]} />
          <meshStandardMaterial color="#1b2030" roughness={0.5} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 0.17, s * 0.085]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 0.03, 20]} />
            <meshStandardMaterial color="#1b2030" roughness={0.5} />
          </mesh>
        ))}
        <Strip args={[0.004, 0.06, 0.004]} position={[0, 0.17, 0.101]} color="#a78bfa" power={2.5} />
      </group>
      {/* phone on a dock, screen lit */}
      <group position={[0.84, DESK_Y + 0.07, -0.52]} rotation={[-0.25, -0.5, 0]}>
        <RoundedBox args={[0.075, 0.15, 0.008]} radius={0.006} smoothness={2} castShadow>
          <meshStandardMaterial color="#0b0d12" metalness={0.5} roughness={0.3} />
        </RoundedBox>
        <mesh position={[0, 0, 0.0045]}>
          <planeGeometry args={[0.066, 0.138]} />
          <meshBasicMaterial color={new THREE.Color("#1e3a8a").multiplyScalar(1.4)} toneMapped={false} />
        </mesh>
      </group>
      {/* small plant */}
      <group position={[1.0, DESK_Y, -0.3]}>
        <mesh position={[0, 0.05, 0]} castShadow><cylinderGeometry args={[0.05, 0.04, 0.1, 20]} /><meshStandardMaterial color="#cfd5df" roughness={0.6} /></mesh>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[Math.cos(i * 0.9) * 0.02, 0.13, Math.sin(i * 0.9) * 0.02]} rotation={[Math.sin(i * 0.9) * 0.4, 0, -Math.cos(i * 0.9) * 0.4]} castShadow>
            <coneGeometry args={[0.014, 0.1 + (i % 3) * 0.02, 6]} />
            <meshStandardMaterial color="#2f6b4f" roughness={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Chair() {
  return (
    <group position={[0, 0, 0.24]}>
      <RoundedBox args={[0.5, 0.07, 0.48]} radius={0.03} smoothness={3} position={[0, 0.44, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#121726" roughness={0.75} />
      </RoundedBox>
      <group position={[0, 0.5, 0.24]} rotation={[0.12, 0, 0]}>
        <RoundedBox args={[0.48, 0.72, 0.07]} radius={0.035} smoothness={3} position={[0, 0.38, 0]} castShadow>
          <meshStandardMaterial color="#121726" roughness={0.75} />
        </RoundedBox>
        <Strip args={[0.006, 0.6, 0.006]} position={[-0.14, 0.38, 0.037]} power={2.2} />
        <Strip args={[0.006, 0.6, 0.006]} position={[0.14, 0.38, 0.037]} power={2.2} />
      </group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.29, 0.56, 0]}><boxGeometry args={[0.03, 0.2, 0.04]} /><meshStandardMaterial {...METAL} /></mesh>
          <RoundedBox args={[0.07, 0.03, 0.26]} radius={0.012} smoothness={2} position={[s * 0.29, 0.67, -0.02]}>
            <meshStandardMaterial color="#121726" roughness={0.7} />
          </RoundedBox>
        </group>
      ))}
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.025, 0.03, 0.34, 14]} /><meshStandardMaterial {...METAL} /></mesh>
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[0.15, 0.07, 0]} rotation={[0, 0, -0.12]} castShadow><boxGeometry args={[0.3, 0.025, 0.04]} /><meshStandardMaterial {...METAL} /></mesh>
            <mesh position={[0.29, 0.03, 0]}><sphereGeometry args={[0.03, 12, 8]} /><meshStandardMaterial color="#05070c" roughness={0.4} /></mesh>
          </group>
        );
      })}
    </group>
  );
}

function Hologram({ position, rotation, size, paint, seed }: {
  position: [number, number, number]; rotation: [number, number, number]; size: [number, number];
  paint: (s: Screen, t: number) => void; seed: number;
}) {
  const screen = useLiveScreen(512, Math.round((512 * size[1]) / size[0]), paint, 12, seed);
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.position.y = position[1] + Math.sin(cine.time * 0.8 + seed) * 0.025;
  });
  return (
    <group ref={ref} position={position} rotation={rotation}>
      <mesh onBeforeRender={screen.markSeen}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={screen.texture} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -0.002]}>
        <planeGeometry args={size} />
        <meshBasicMaterial color="#0b2a4a" transparent opacity={0.18} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Floating "agent core": wireframe shell, bright nucleus, orbiting agents. */
function AgentCore({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const g = useRef<THREE.Group>(null);
  const orbit = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = cine.time;
    if (g.current) { g.current.rotation.y = t * 0.25; g.current.position.y = position[1] + Math.sin(t * 0.6) * 0.04; }
    if (orbit.current) orbit.current.rotation.set(0.5, t * 0.9, 0.2);
  });
  return (
    <group ref={g} position={position} scale={scale}>
      <mesh>
        <icosahedronGeometry args={[0.17, 1]} />
        <meshBasicMaterial color={new THREE.Color("#22d3ee").multiplyScalar(1.6)} wireframe transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.055, 20, 14]} />
        <meshBasicMaterial color={new THREE.Color("#7dd3fc").multiplyScalar(3)} toneMapped={false} />
      </mesh>
      <group ref={orbit}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 3) * 0.28, 0, Math.sin((i * Math.PI * 2) / 3) * 0.28]}>
            <sphereGeometry args={[0.018, 10, 8]} />
            <meshBasicMaterial color={new THREE.Color(i === 1 ? "#a78bfa" : "#22d3ee").multiplyScalar(3)} toneMapped={false} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.28, 0.002, 6, 64]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.5} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function Particles({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // deterministic scatter
      const r = (n: number) => { const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };
      a[i * 3] = (r(1) - 0.5) * 12;
      a[i * 3 + 1] = r(2) * 4.5;
      a[i * 3 + 2] = (r(3) - 0.5) * 12 - 0.5;
    }
    return a;
  }, [count]);
  useFrame(() => {
    if (ref.current) { ref.current.rotation.y = cine.time * 0.012; ref.current.position.y = Math.sin(cine.time * 0.1) * 0.15; }
  });
  return (
    <points ref={ref}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
      <pointsMaterial color="#7dd3fc" size={0.018} sizeAttenuation transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

/** Ring of light pillars around the set for depth and parallax. */
function Pillars() {
  const items = useMemo(
    () => Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2 + 0.1;
      return { x: Math.cos(a) * 7.5, z: Math.sin(a) * 7.5 - 0.5, h: 2.6 + (i % 3) * 0.7, c: i % 4 === 1 ? "#a78bfa" : i % 2 ? "#3b82f6" : "#22d3ee" };
    }),
    []
  );
  return (
    <group>
      {items.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]}>
          <mesh position={[0, p.h / 2, 0]}>
            <boxGeometry args={[0.24, p.h, 0.24]} />
            <meshStandardMaterial color="#070a12" metalness={0.6} roughness={0.5} />
          </mesh>
          <Strip args={[0.03, p.h * 0.85, 0.03]} position={[0, p.h / 2, 0]} color={p.c} power={2.2} rotation={[0, 0, 0]} />
        </group>
      ))}
    </group>
  );
}

function Floor({ tier }: { tier: Tier }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        {tier === "high" ? (
          <MeshReflectorMaterial
            resolution={512} blur={[300, 80]} mixBlur={1} mixStrength={18} mirror={0.6}
            roughness={0.85} depthScale={0.8} minDepthThreshold={0.4} maxDepthThreshold={1.3}
            color="#05070d" metalness={0.6}
          />
        ) : (
          <meshStandardMaterial color="#05070d" metalness={0.5} roughness={0.6} />
        )}
      </mesh>
      <Grid
        position={[0, 0.002, 0]} args={[40, 40]} cellSize={0.5} cellThickness={0.6} cellColor="#13325a"
        sectionSize={2.5} sectionThickness={1} sectionColor="#1d4f8a" fadeDistance={16} fadeStrength={1.6} infiniteGrid
      />
      {/* soft pool of light under the desk */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -0.3]}>
        <circleGeometry args={[1.6, 48]} />
        <meshBasicMaterial color="#1e40af" transparent opacity={0.12} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}

export default function Workspace({ tier }: { tier: Tier }) {
  const slow = tier === "low";
  return (
    <group>
      <Floor tier={tier} />
      <Desk />
      <Chair />
      <Peripherals />
      <Monitor w={0.92} h={0.52} position={[0, 1.17, -0.86]} paint={paintCode} fps={slow ? 6 : 12} offset={0} res={[1280, 724]} />
      <Monitor w={0.62} h={0.36} position={[-1.02, 1.1, -0.74]} rotY={0.6} paint={paintGraph} fps={slow ? 5 : 10} offset={0.33} res={[1024, 594]} />
      <Monitor w={0.62} h={0.36} position={[1.02, 1.1, -0.74]} rotY={-0.6} paint={paintTelemetry} fps={slow ? 5 : 10} offset={0.66} res={[1024, 594]} />
      {/* light bar on top of the main monitor */}
      <mesh position={[0, 1.448, -0.85]}><boxGeometry args={[0.4, 0.02, 0.03]} /><meshStandardMaterial {...METAL} /></mesh>
      <Strip args={[0.38, 0.003, 0.012]} position={[0, 1.437, -0.835]} color="#e0f2fe" power={1.6} />

      <Hologram position={[-0.78, 1.66, -0.5]} rotation={[0, 0.45, 0]} size={[0.46, 0.27]} paint={paintHoloWave} seed={0.2} />
      <Hologram position={[0.8, 1.7, -0.55]} rotation={[0, -0.45, 0]} size={[0.44, 0.3]} paint={paintHoloRag} seed={1.7} />
      <Hologram position={[0.05, 1.78, -1.05]} rotation={[0, 0, 0]} size={[0.5, 0.3]} paint={paintHoloNet} seed={3.1} />
      {/* desktop holo-projector with the floating agent core */}
      <group position={[-0.6, DESK_Y, -0.66]}>
        <mesh position={[0, 0.008, 0]}><cylinderGeometry args={[0.055, 0.065, 0.016, 28]} /><meshStandardMaterial {...METAL} /></mesh>
        <Strip args={[0.08, 0.002, 0.002]} position={[0, 0.017, 0]} power={3} />
        <mesh position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.03, 0.055, 0.3, 24, 1, true]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.07} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <AgentCore position={[-0.6, DESK_Y + 0.38, -0.66]} scale={0.5} />

      <Pillars />
      <Particles count={slow ? 220 : 650} />
    </group>
  );
}
