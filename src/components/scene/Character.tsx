"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cine } from "./timeline";

/**
 * Stylised 3D likeness of Yash, modelled after the reference photo: swept-up dark hair,
 * full short beard, clear rectangular glasses, navy blazer over a white open-collar shirt.
 * Built from procedural geometry (no external model), animated with simple 2-bone IK so
 * the hands stay on the laptop keyboard while the torso breathes and shifts posture.
 *
 * Facing: −Z (towards the desk). Seated at the origin.
 */

const SKIN = "#b87a5a";
const HAIR = "#1a120d";
const NAVY = "#1a2440";
const TROUSER = "#121827";
const SHIRT = "#a3abb9";

/** Hash-based value noise so hair displacement is deterministic. */
function noise3(x: number, y: number, z: number) {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Hair as one shell around the cranium, trimmed along a hairline (high at the forehead, down to
 * the nape at the back) and displaced into combed-back strands with a swept-up front.
 */
function hairShell() {
  const g = new THREE.SphereGeometry(1, 96, 64).toNonIndexed();
  const p = g.attributes.position as THREE.BufferAttribute;
  const keep: number[] = [];
  const v = new THREE.Vector3();
  const edge = (x: number, y: number, z: number) => y - (0.1 - z * 0.52 - Math.abs(x) * 0.08);
  const hairline = (x: number, y: number, z: number) => edge(x, y, z) > 0;
  for (let i = 0; i < p.count; i += 3) {
    let ok = true;
    for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, i + k); if (!hairline(v.x, v.y, v.z)) ok = false; }
    if (!ok) continue;
    for (let k = 0; k < 3; k++) {
      v.fromBufferAttribute(p, i + k);
      const top = Math.max(0, v.y);
      const front = Math.max(0, -v.z);
      // combed-back ridges (vary across X, flow along Z) + soft clumps
      const ridge = Math.sin(v.x * 34 + Math.sin(v.z * 4) * 1.5) * 0.5 + 0.5;
      const clump = noise3(Math.round(v.x * 6), Math.round(v.y * 6), Math.round(v.z * 6));
      // taper to the scalp at the hairline so hair meets skin instead of forming a ledge
      const e = Math.min(1, Math.max(0, edge(v.x, v.y, v.z) / 0.35));
      const taper = e * e * (3 - 2 * e);
      let d = 1.012 + taper * (0.035 + 0.04 * ridge * (0.3 + top) + 0.02 * clump + 0.16 * top * top);
      // swept-up quiff: lift the front of the crown upwards and slightly back, not forwards
      d += taper * 0.05 * Math.pow(front, 1.4) * Math.pow(top, 1.1);
      const lift = taper * 0.2 * Math.pow(front, 1.2) * Math.pow(top, 0.8);
      keep.push(v.x * d, v.y * d + lift, v.z * d + lift * 0.25);
    }
  }
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3));
  const out = mergeVertices(raw, 1e-5); // shared vertices -> smooth normals
  out.computeVertexNormals();
  return out;
}

/** Chest profile, lathed, then scaled to a broad, shallow torso. */
function torsoGeometry() {
  const pts = [
    [0.0, -0.04], [0.125, -0.03], [0.14, 0.08], [0.15, 0.22], [0.158, 0.34],
    [0.156, 0.43], [0.135, 0.5], [0.09, 0.552], [0.055, 0.572], [0.0, 0.575],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 40);
  g.computeVertexNormals();
  return g;
}

/** Blazer material: discards a V at the front so the white shirt underneath shows through. */
function blazerMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.78, metalness: 0.05 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLocal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocal = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLocal;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float vy = vLocal.y - 0.2;
        float half_w = vy * 0.24;
        if (vLocal.z < 0.0 && vy > 0.0 && abs(vLocal.x) < half_w) discard;
        // lapel edge: slightly lighter, satin-like band beside the opening
        if (vLocal.z < 0.0 && vy > 0.0 && abs(vLocal.x) < half_w + 0.022) diffuseColor.rgb *= 1.35;`
      );
  };
  return m;
}

const V = () => new THREE.Vector3();
const tmp = { a: V(), b: V(), c: V(), d: V(), up: new THREE.Vector3(0, 1, 0), q: new THREE.Quaternion() };

/** Orient a unit-height, Y-aligned mesh so it spans from a to b. */
function span(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
  tmp.c.subVectors(b, a);
  const len = tmp.c.length();
  mesh.position.copy(a).addScaledVector(tmp.c, 0.5);
  mesh.quaternion.setFromUnitVectors(tmp.up, tmp.c.normalize());
  mesh.scale.set(radius, len, radius);
}

/** Analytic two-bone IK: returns elbow position for shoulder S, wrist W. */
function solveElbow(S: THREE.Vector3, W: THREE.Vector3, a: number, b: number, pole: THREE.Vector3, out: THREE.Vector3) {
  const dir = tmp.a.subVectors(W, S);
  const d = Math.min(dir.length(), a + b - 1e-3);
  dir.normalize();
  const x = (a * a - b * b + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  const perp = tmp.b.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
  return out.copy(S).addScaledVector(dir, x).addScaledVector(perp, h);
}

const UPPER = 0.29, FORE = 0.27;

function Hand({ side, handRef, fingers }: { side: 1 | -1; handRef: React.RefObject<THREE.Group | null>; fingers: React.RefObject<(THREE.Group | null)[]> }) {
  return (
    <group ref={handRef}>
      {/* palm: flat, fingers point towards −Z */}
      <mesh castShadow position={[0, 0, -0.035]} scale={[0.042, 0.014, 0.048]}>
        <sphereGeometry args={[1, 20, 12]} />
        <meshStandardMaterial color={SKIN} roughness={0.55} />
      </mesh>
      {[-1.5, -0.5, 0.5, 1.5].map((k, i) => (
        <group key={k} position={[k * 0.019, -0.002, -0.075]} ref={(el) => { fingers.current[i] = el; }}>
          <mesh castShadow position={[0, -0.006, -0.02]} rotation={[-Math.PI / 2 - 0.35, 0, 0]}>
            <capsuleGeometry args={[0.0075, 0.03 + (i === 1 || i === 2 ? 0.006 : 0), 4, 8]} />
            <meshStandardMaterial color={SKIN} roughness={0.55} />
          </mesh>
        </group>
      ))}
      {/* thumb */}
      <mesh castShadow position={[-side * 0.042, -0.004, -0.05]} rotation={[-Math.PI / 2, 0, side * 0.6]}>
        <capsuleGeometry args={[0.0085, 0.028, 4, 8]} />
        <meshStandardMaterial color={SKIN} roughness={0.55} />
      </mesh>
      {/* shirt cuff */}
      <mesh position={[0, 0.002, 0.018]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.038, 0.036, 0.022, 16]} />
        <meshStandardMaterial color={SHIRT} roughness={0.6} />
      </mesh>
    </group>
  );
}

function Head({ blink }: { blink: React.RefObject<THREE.Group | null> }) {
  const skin = useMemo(() => new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.58, sheen: 0.25, sheenColor: new THREE.Color("#ffb38a") }), []);
  const hair = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: HAIR, roughness: 0.6, sheen: 0.5, sheenColor: new THREE.Color("#4a3428"), sheenRoughness: 0.45 }),
    []
  );
  const beard = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1f1712", roughness: 0.97, side: THREE.DoubleSide }), []);
  const frame = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#aab5c2", roughness: 0.2, transparent: true, opacity: 0.32, clearcoat: 1 }),
    []
  );
  const lens = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#d6ecff", roughness: 0.02, transparent: true, opacity: 0.08, clearcoat: 1, depthWrite: false }),
    []
  );
  const hairGeo = useMemo(hairShell, []);
  const beardGeo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 48, 28);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const n = 1 + 0.03 * noise3(Math.round(p.getX(i) * 16), Math.round(p.getY(i) * 16), Math.round(p.getZ(i) * 16));
      p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  const rim = (w: number, h: number, t: number) => (
    <>
      <mesh position={[0, h / 2, 0]} material={frame}><boxGeometry args={[w, t * 1.5, t]} /></mesh>
      <mesh position={[0, -h / 2, 0]} material={frame}><boxGeometry args={[w, t, t]} /></mesh>
      <mesh position={[-w / 2, 0, 0]} material={frame}><boxGeometry args={[t, h, t]} /></mesh>
      <mesh position={[w / 2, 0, 0]} material={frame}><boxGeometry args={[t, h, t]} /></mesh>
      <mesh material={lens}><planeGeometry args={[w, h]} /></mesh>
    </>
  );

  return (
    <group>
      {/* cranium + lower face volume (jaw and chin under the beard) */}
      <mesh castShadow material={skin} scale={[0.074, 0.098, 0.09]}><sphereGeometry args={[1, 48, 32]} /></mesh>
      <mesh material={skin} position={[0, -0.042, -0.012]} scale={[0.064, 0.058, 0.076]}><sphereGeometry args={[1, 32, 20]} /></mesh>
      {/* ears: flat, set back */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={skin} position={[s * 0.073, -0.002, 0.008]} rotation={[0, s * 0.35, 0]} scale={[0.009, 0.024, 0.016]}><sphereGeometry args={[1, 14, 10]} /></mesh>
      ))}
      {/* nose: bridge, tip and wings */}
      <mesh material={skin} position={[0, -0.004, -0.084]} rotation={[0.36, 0, 0]} scale={[0.0085, 0.025, 0.0125]}><sphereGeometry args={[1, 20, 14]} /></mesh>
      <mesh material={skin} position={[0, -0.019, -0.091]} scale={[0.0105, 0.0078, 0.009]}><sphereGeometry args={[1, 20, 14]} /></mesh>
      {/* eyes */}
      <group ref={blink} position={[0, 0.012, 0]}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.028, 0, -0.0775]}>
            <mesh scale={[0.0098, 0.006, 0.006]}><sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial color="#d9d1c6" roughness={0.35} /></mesh>
            <mesh position={[s * -0.0006, -0.0003, -0.0056]} scale={[0.0047, 0.0047, 0.0016]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#20150d" roughness={0.12} /></mesh>
            <mesh material={beard} position={[0, 0.0052, -0.0035]} rotation={[0.3, 0, Math.PI / 2]}><capsuleGeometry args={[0.0013, 0.017, 3, 6]} /></mesh>
          </group>
        ))}
      </group>
      {/* eyebrows: thick, straight, dark */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={beard} position={[s * 0.029, 0.029, -0.083]} rotation={[0.25, s * 0.2, Math.PI / 2 - s * 0.06]} scale={[1, 1, 0.6]}><capsuleGeometry args={[0.0036, 0.024, 4, 8]} /></mesh>
      ))}
      {/* beard: short, dense shell following the jaw; sideburns join the hair */}
      <mesh castShadow material={beard} geometry={beardGeo} position={[0, -0.05, -0.006]} scale={[0.069, 0.062, 0.082]} />
      {/* moustache + lips */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={beard} position={[s * 0.0105, -0.0355, -0.0905]} rotation={[0.1, s * -0.35, Math.PI / 2 + s * 0.32]} scale={[1, 1, 0.55]}><capsuleGeometry args={[0.0048, 0.017, 4, 8]} /></mesh>
      ))}
      <mesh position={[0, -0.048, -0.0925]} rotation={[0, 0, Math.PI / 2]} scale={[0.85, 1, 0.6]}><capsuleGeometry args={[0.0042, 0.018, 4, 8]} /><meshStandardMaterial color="#7f4a42" roughness={0.5} /></mesh>
      {/* hair: tilted cap (higher hairline at the front) + swept-up quiff */}
      <mesh castShadow material={hair} geometry={hairGeo} position={[0, 0.002, 0.002]} scale={[0.079, 0.102, 0.095]} />
      {/* clear rectangular glasses */}
      <group position={[0, 0.012, -0.095]}>
        <group position={[-0.03, 0, 0]}>{rim(0.044, 0.029, 0.0028)}</group>
        <group position={[0.03, 0, 0]}>{rim(0.044, 0.029, 0.0028)}</group>
        <mesh material={frame} position={[0, 0.006, 0]}><boxGeometry args={[0.016, 0.0028, 0.003]} /></mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} material={frame} position={[s * 0.071, 0.01, 0.048]} rotation={[0, s * 0.1, 0]}><boxGeometry args={[0.0028, 0.0032, 0.096]} /></mesh>
        ))}
      </group>
    </group>
  );
}

export default function Character() {
  const torso = useRef<THREE.Group>(null);
  const chest = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const blink = useRef<THREE.Group>(null);
  const upper = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const fore = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const elbowJ = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const hands = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const fingers = [useRef<(THREE.Group | null)[]>([]), useRef<(THREE.Group | null)[]>([])];

  const torsoGeo = useMemo(torsoGeometry, []);
  const blazer = useMemo(blazerMaterial, []);
  const navy = useMemo(() => new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.78 }), []);
  const shirt = useMemo(() => new THREE.MeshStandardMaterial({ color: SHIRT, roughness: 0.85, side: THREE.DoubleSide }), []);
  const skin = useMemo(() => new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.5 }), []);
  const trouser = useMemo(() => new THREE.MeshStandardMaterial({ color: TROUSER, roughness: 0.85 }), []);
  const unitCyl = useMemo(() => new THREE.CylinderGeometry(0.9, 1, 1, 16), []);

  // Scratch vectors (no per-frame allocation).
  const sh = useMemo(() => [V(), V()], []);
  const wr = useMemo(() => [V(), V()], []);
  const el = useMemo(() => [V(), V()], []);
  const pole = useMemo(() => [new THREE.Vector3(-1, -0.9, 0.5).normalize(), new THREE.Vector3(1, -0.9, 0.5).normalize()], []);
  const SHOULDER_L = useMemo(() => new THREE.Vector3(-0.172, 0.462, 0.0), []);
  const SHOULDER_R = useMemo(() => new THREE.Vector3(0.172, 0.462, 0.0), []);
  const phases = useMemo(() => Array.from({ length: 8 }, (_, i) => ({ w: 11 + ((i * 37) % 7), p: i * 1.7 })), []);

  useFrame(() => {
    const t = cine.time;
    if (!torso.current || !head.current) return;

    // Activity: mostly typing; every ~14s a short glance to the left monitor (typing pauses).
    const g = t % 14;
    const glance = g > 9 && g < 12 ? Math.sin(((g - 9) / 3) * Math.PI) : 0;
    const typing = (1 - glance) * (0.75 + 0.25 * Math.sin(t * 0.9));

    // Posture & breathing.
    torso.current.rotation.x = -0.17 + 0.025 * Math.sin(t * 0.21) + 0.012 * Math.sin(t * 0.07);
    torso.current.rotation.z = 0.015 * Math.sin(t * 0.17);
    const br = 1 + 0.014 * Math.sin(t * 1.6);
    chest.current?.scale.set(br, 1, br);

    head.current.rotation.set(
      -0.3 + 0.03 * Math.sin(t * 0.8) * typing - 0.12 * glance,
      0.55 * glance + 0.05 * Math.sin(t * 0.37),
      0.03 * Math.sin(t * 0.29),
      "YXZ"
    );
    if (blink.current) {
      const b = t % 3.9;
      blink.current.scale.y = b < 0.13 ? 0.12 : 1;
    }

    // Shoulders follow the torso; wrists stay planted on the laptop palm rest.
    torso.current.updateMatrixWorld();
    sh[0].copy(SHOULDER_L).applyMatrix4(torso.current.matrixWorld);
    sh[1].copy(SHOULDER_R).applyMatrix4(torso.current.matrixWorld);
    // Convert to the character root's local space (Character's parent is the root group).
    const root = torso.current.parent!;
    root.worldToLocal(sh[0]);
    root.worldToLocal(sh[1]);

    for (let s = 0; s < 2; s++) {
      const side = s ? 1 : -1;
      wr[s].set(side * 0.105 + 0.006 * Math.sin(t * 2.1 + s * 2) * typing, 0.778 + 0.006 * Math.max(0, Math.sin(t * 7 + s * 1.9)) * typing, -0.3);
      solveElbow(sh[s], wr[s], UPPER, FORE, pole[s], el[s]);
      const up = upper[s].current, fo = fore[s].current;
      if (up) span(up, sh[s], el[s], 0.052);
      if (fo) span(fo, el[s], wr[s], 0.044);
      elbowJ[s].current?.position.copy(el[s]);
      const hnd = hands[s].current;
      if (hnd) {
        hnd.position.copy(wr[s]);
        hnd.rotation.set(-0.08, side * 0.28, side * 0.12);
      }
      fingers[s].current.forEach((f, i) => {
        if (!f) return;
        const ph = phases[s * 4 + i];
        const tap = Math.pow(Math.max(0, Math.sin(t * ph.w + ph.p)), 10);
        f.rotation.x = 0.1 + 0.55 * tap * typing;
      });
    }
  });

  return (
    <group>
      {/* legs: thighs forward, shins down */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh castShadow material={trouser} position={[s * 0.1, 0.53, -0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[0.072, 0.43, 0.07]} geometry={unitCyl} />
          <mesh castShadow material={trouser} position={[s * 0.105, 0.53, -0.235]} scale={0.068}><sphereGeometry args={[1, 14, 10]} /></mesh>
          <mesh castShadow material={trouser} position={[s * 0.115, 0.31, -0.24]} rotation={[0.08, 0, 0]} scale={[0.058, 0.44, 0.058]} geometry={unitCyl} />
          <mesh castShadow position={[s * 0.118, 0.045, -0.3]} scale={[0.05, 0.04, 0.12]}>
            <sphereGeometry args={[1, 16, 10]} />
            <meshStandardMaterial color="#0b0d12" roughness={0.4} metalness={0.2} />
          </mesh>
        </group>
      ))}
      <mesh castShadow material={trouser} position={[0, 0.55, 0.17]} scale={[0.17, 0.08, 0.13]}><sphereGeometry args={[1, 20, 12]} /></mesh>

      {/* torso pivots at the hips so posture shifts read naturally */}
      <group ref={torso} position={[0, 0.56, 0.2]}>
        <group ref={chest}>
          <mesh castShadow geometry={torsoGeo} material={blazer} scale={[1.28, 1, 0.76]} />
          <mesh geometry={torsoGeo} material={shirt} scale={[1.22, 0.995, 0.7]} />
          {/* shirt collar points */}
          {[-1, 1].map((s) => (
            <mesh key={s} material={shirt} position={[s * 0.035, 0.555, -0.055]} rotation={[0.5, s * 0.5, s * 0.5]}><boxGeometry args={[0.045, 0.035, 0.006]} /></mesh>
          ))}
          {/* blazer button */}
          <mesh position={[0, 0.2, -0.113]}><sphereGeometry args={[0.007, 10, 8]} /><meshStandardMaterial color="#0d1222" metalness={0.4} roughness={0.3} /></mesh>
        </group>
        {/* shoulders */}
        {[-1, 1].map((s) => (
          <mesh key={s} castShadow material={navy} position={[s * 0.172, 0.462, 0.0]} scale={[0.074, 0.07, 0.077]}><sphereGeometry args={[1, 18, 12]} /></mesh>
        ))}
        {/* neck */}
        <mesh material={skin} position={[0, 0.6, -0.005]}><cylinderGeometry args={[0.046, 0.052, 0.08, 18]} /></mesh>
        {/* open shirt collar around the neck */}
        <mesh material={shirt} position={[0, 0.572, 0.0]}><cylinderGeometry args={[0.058, 0.066, 0.04, 20, 1, true]} /></mesh>
        <group ref={head} position={[0, 0.655, -0.02]}>
          <group position={[0, 0.07, -0.01]}>
            <Head blink={blink} />
          </group>
        </group>
      </group>

      {/* arms (positioned every frame) */}
      {[0, 1].map((s) => (
        <group key={s}>
          <mesh ref={upper[s]} castShadow material={navy} geometry={unitCyl} />
          <mesh ref={fore[s]} castShadow material={navy} geometry={unitCyl} />
          <mesh ref={elbowJ[s]} material={navy}><sphereGeometry args={[0.05, 14, 10]} /></mesh>
          <Hand side={s ? 1 : -1} handRef={hands[s]} fingers={fingers[s]} />
        </group>
      ))}
    </group>
  );
}
