import * as THREE from "three";

/**
 * Cinematic timeline shared by the camera rig, the character and the screens.
 *
 * The camera travels a *closed* Catmull-Rom spline through the keyframes below, so the
 * last shot flows back into the first with no reset. Time is remapped to the spline
 * parameter with a periodic Hermite curve, which keeps the camera's speed continuous
 * even though each segment has its own duration.
 */

/** Laptop screen centre in world space (see Laptop.tsx). Close-ups aim here. */
export const SCREEN = new THREE.Vector3(0, 0.87, -0.56);

type Key = {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
  /** Seconds to travel to the next keyframe. */
  dur: number;
  phase: number;
};

const S: [number, number, number] = [SCREEN.x, SCREEN.y, SCREEN.z];

export const PHASES = [
  "Establishing shot",
  "Character focus",
  "Orbit",
  "Laptop focus",
  "Profile reveal",
  "Return",
] as const;

export const KEYS: Key[] = [
  // 1 · Establishing: wide, high, left of the workstation, drifting in.
  { pos: [-4.6, 2.5, 1.0], target: [0, 0.95, -0.4], fov: 38, dur: 5.5, phase: 0 },
  { pos: [-3.0, 1.9, -0.55], target: [0, 1.05, -0.3], fov: 36, dur: 5, phase: 0 },
  // 2 · Character focus: front three-quarter view of the face (from over the desk, where the
  //     likeness reads best), then the typing hands.
  { pos: [-0.58, 1.38, -0.8], target: [0, 1.25, 0.0], fov: 27, dur: 4.5, phase: 1 },
  { pos: [-1.0, 1.3, -0.28], target: [0, 1.08, -0.12], fov: 30, dur: 4.5, phase: 1 },
  // 3 · Orbit behind the chair to reveal the monitor wall.
  { pos: [-2.1, 1.55, 1.1], target: [0, 1.0, -0.4], fov: 36, dur: 5, phase: 2 },
  { pos: [-0.5, 1.85, 2.4], target: [0, 1.0, -0.6], fov: 38, dur: 5, phase: 2 },
  { pos: [1.9, 1.65, 1.5], target: [0, 0.95, -0.55], fov: 34, dur: 4.5, phase: 2 },
  // 4 · Laptop focus over the right shoulder, long lens.
  { pos: [0.75, 1.5, 0.95], target: [0, 0.88, -0.56], fov: 26, dur: 4, phase: 3 },
  { pos: [0.32, 1.33, 0.42], target: S, fov: 19, dur: 6, phase: 4 },
  // 5 · Profile reveal: slow push-in hold on the display.
  { pos: [0.29, 1.31, 0.37], target: S, fov: 17, dur: 4, phase: 4 },
  // 6 · Return: crane up and over the monitor wall, back round to the establishing shot.
  { pos: [1.6, 2.3, 0.4], target: [0, 1.0, -0.4], fov: 32, dur: 4.5, phase: 5 },
  { pos: [2.2, 3.2, -3.4], target: [0, 1.05, -0.2], fov: 36, dur: 5.5, phase: 5 },
  { pos: [-3.4, 2.9, -2.4], target: [0, 1.0, -0.3], fov: 38, dur: 5, phase: 5 },
];

const N = KEYS.length;
const START = KEYS.reduce<number[]>((a, k, i) => (a.push(i ? a[i - 1] + KEYS[i - 1].dur : 0), a), []);
export const LOOP = START[N - 1] + KEYS[N - 1].dur;
/** Loop times bracketing the laptop reveal, used by the laptop screen. */
export const REVEAL_START = START[8] - 1.5;
export const REVEAL_END = START[10] + 1.0;

// Spline parameter rate (keyframes per second) at each key: mean of the adjacent segments,
// so velocity is continuous. Ratio of neighbouring durations stays < 5, which keeps it monotone.
const RATE = KEYS.map((k, i) => (1 / KEYS[(i - 1 + N) % N].dur + 1 / k.dur) / 2);

const posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k.pos)), true, "centripetal");
const tgtCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k.target)), true, "centripetal");

/** Loop time (seconds) -> fractional keyframe index in [0, N). */
function keyIndex(t: number) {
  const tt = ((t % LOOP) + LOOP) % LOOP;
  let i = N - 1;
  while (i > 0 && START[i] > tt) i--;
  const d = KEYS[i].dur;
  const u = (tt - START[i]) / d;
  const m0 = RATE[i] * d, m1 = RATE[(i + 1) % N] * d;
  const u2 = u * u, u3 = u2 * u;
  // Cubic Hermite from 0 -> 1 with tangents m0, m1.
  const f = (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) + (u3 - u2) * m1;
  return { i, f: i + f };
}

const catmull = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  const v0 = (p2 - p0) / 2, v1 = (p3 - p1) / 2;
  return (2 * p1 - 2 * p2 + v0 + v1) * t ** 3 + (-3 * p1 + 3 * p2 - 2 * v0 - v1) * t ** 2 + v0 * t + p1;
};

export type Shot = { pos: THREE.Vector3; target: THREE.Vector3; fov: number; phase: number };

export function sampleShot(t: number, out: Shot): Shot {
  const { i, f } = keyIndex(t);
  const u = f / N;
  posCurve.getPoint(u % 1, out.pos);
  tgtCurve.getPoint(u % 1, out.target);
  const k = Math.floor(f) % N, lt = f - Math.floor(f);
  const fv = (j: number) => KEYS[(j + N) % N].fov;
  out.fov = catmull(fv(k - 1), fv(k), fv(k + 1), fv(k + 2), lt);
  out.phase = KEYS[i].phase;
  return out;
}

/**
 * Mutable singleton read inside useFrame callbacks (never React state, so no re-renders).
 * `time` advances only while playing; `phase` is the current camera phase index.
 */
export const cine = {
  time: 0,
  playing: true,
  reduced: false,
  phase: 0,
  /** True while page content covers the scene (set by Backdrop on scroll). */
  dimmed: false,
  /** Debug only (?cam=px,py,pz,tx,ty,tz,fov): pins the camera for reviewing details. */
  camOverride: null as number[] | null,
  listeners: new Set<(phase: number) => void>(),
};

export function setPhase(p: number) {
  if (p === cine.phase) return;
  cine.phase = p;
  cine.listeners.forEach((l) => l(p));
}
