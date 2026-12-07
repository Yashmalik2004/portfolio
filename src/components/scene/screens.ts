import * as THREE from "three";
import { cine } from "./timeline";

/**
 * 2D-canvas "screen UIs" drawn into CanvasTextures. Each painter is a pure function of time,
 * so screens can be redrawn at a low, throttled rate without any React involvement.
 */

export const SANS = "'Space Grotesk', system-ui, sans-serif";
export const MONO = "'JetBrains Mono', ui-monospace, monospace";

export const C = {
  bg0: "#050913",
  bg1: "#0a1428",
  cyan: "#22d3ee",
  blue: "#3b82f6",
  violet: "#a78bfa",
  text: "#e6edf7",
  dim: "#8b9bb4",
  faint: "#3a4a66",
};

export type Screen = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  /** When the display mesh was last drawn (attach `markSeen` as its onBeforeRender). */
  seen: number;
  markSeen: () => void;
};

/**
 * True if the screen was on camera within the last few frames. Off-camera screens skip their
 * repaint and texture upload; one comes back into view, it repaints on the next tick.
 */
export const onCamera = (s: Screen) => !cine.playing || performance.now() - s.seen < 120;

export function createScreen(w: number, h: number, maxAniso = 8): Screen {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  // A CPU-backed canvas: uploading a GPU-accelerated 2D canvas into WebGL forces a slow
  // GPU readback on every repaint, which halved the frame rate. Same pixels either way.
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  const screen: Screen = { canvas, ctx, texture, seen: 0, markSeen: () => { screen.seen = performance.now(); } };
  return screen;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);

function backdrop(ctx: CanvasRenderingContext2D, w: number, h: number, grid = 48) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, C.bg0);
  g.addColorStop(1, C.bg1);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(59,130,246,0.06)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < w; x += grid) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
  for (let y = 0; y < h; y += grid) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
  ctx.stroke();
}

function titleBar(ctx: CanvasRenderingContext2D, w: number, title: string, right: string, s = 1) {
  const hb = 52 * s;
  ctx.fillStyle = "rgba(255,255,255,0.03)";
  ctx.fillRect(0, 0, w, hb);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(0, hb, w, 1);
  ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc((34 + i * 26) * s, hb / 2, 7 * s, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.font = `500 ${20 * s}px ${MONO}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = C.dim;
  ctx.textAlign = "left";
  ctx.fillText(title, 130 * s, hb / 2);
  ctx.textAlign = "right";
  ctx.fillStyle = C.cyan;
  ctx.fillText(right, w - 30 * s, hb / 2);
  ctx.textAlign = "left";
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ── Laptop: terminal (while working) → professional profile (reveal) ─────────── */

const TERMINAL = [
  "$ python -m workspace.agents --graph profile",
  "[graph]     compiling StateGraph(nodes=4)",
  "[planner]   decomposing task into steps",
  "[retriever] embedding query · chromadb",
  "[tools]     binding tool schemas",
  "[executor]  streaming tokens",
  "[eval]      checking structured output",
  "✓ profile.render() ready",
];

export type Profile = { name: string; role: string; tagline: string; highlights: string[] };

/**
 * @param reveal  0 → terminal, 0..1 → reveal animation, ≥1 → profile fully shown.
 * @param t       running time in seconds (for blinking/pulses).
 */
export function paintLaptop(s: Screen, t: number, reveal: number, p: Profile) {
  const { ctx, canvas } = s;
  const w = canvas.width, h = canvas.height;
  backdrop(ctx, w, h, 50);

  if (reveal <= 0) {
    titleBar(ctx, w, "~/workspace — zsh", "● running");
    ctx.font = `400 30px ${MONO}`;
    ctx.textBaseline = "alphabetic";
    const shown = (t * 1.6) % (TERMINAL.length + 3);
    TERMINAL.forEach((line, i) => {
      if (i > shown) return;
      const partial = i === Math.floor(shown) ? line.slice(0, Math.floor((shown - i) * line.length * 1.4)) : line;
      ctx.fillStyle = line.startsWith("$") ? C.text : line.startsWith("✓") ? "#4ade80" : C.dim;
      const tag = /^\[(\w+)\]/.exec(partial);
      const y = 130 + i * 56;
      if (tag) {
        ctx.fillStyle = C.cyan;
        ctx.fillText(tag[0], 80, y);
        ctx.fillStyle = C.dim;
        ctx.fillText(partial.slice(tag[0].length), 80 + ctx.measureText(tag[0]).width, y);
      } else ctx.fillText(partial, 80, y);
    });
    if (Math.floor(t * 2) % 2 === 0) {
      ctx.fillStyle = C.cyan;
      ctx.fillRect(80, 130 + Math.min(Math.floor(shown) + 1, TERMINAL.length) * 56 - 26, 16, 32);
    }
    return;
  }

  titleBar(ctx, w, "~/yash-malik — profile", "● online");
  const r = reveal;
  const X = 110;

  // section label
  ctx.globalAlpha = ease(r * 4);
  ctx.font = `500 22px ${MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("// AI ENGINEER PROFILE", X, 160);
  ctx.fillRect(X, 176, 60 * ease(r * 3), 2);

  // name: typewriter
  ctx.globalAlpha = 1;
  const name = p.name.toUpperCase();
  const nChars = Math.floor(clamp01((r - 0.05) / 0.3) * name.length + 0.0001);
  ctx.font = `700 150px ${SANS}`;
  ctx.fillStyle = C.text;
  ctx.shadowColor = "rgba(34,211,238,0.35)";
  ctx.shadowBlur = 30;
  ctx.fillText(name.slice(0, nChars), X - 6, 320);
  ctx.shadowBlur = 0;
  if (nChars < name.length && r > 0.05) {
    ctx.fillStyle = C.cyan;
    ctx.fillRect(X + ctx.measureText(name.slice(0, nChars)).width + 6, 210, 12, 116);
  }

  // role
  const a2 = ease((r - 0.32) / 0.15);
  ctx.globalAlpha = a2;
  ctx.font = `600 54px ${SANS}`;
  const rg = ctx.createLinearGradient(X, 0, X + 900, 0);
  rg.addColorStop(0, C.cyan);
  rg.addColorStop(0.6, C.blue);
  rg.addColorStop(1, C.violet);
  ctx.fillStyle = rg;
  ctx.fillText(p.role, X + (1 - a2) * -30, 400);

  // tagline
  const a3 = ease((r - 0.42) / 0.15);
  ctx.globalAlpha = a3;
  ctx.font = `400 34px ${SANS}`;
  ctx.fillStyle = "#b8c4d8";
  ctx.fillText(p.tagline, X, 470);

  // highlights
  const a4 = ease((r - 0.5) / 0.1);
  ctx.globalAlpha = a4;
  ctx.font = `500 22px ${MONO}`;
  ctx.fillStyle = C.dim;
  ctx.fillText("TECHNICAL HIGHLIGHTS", X, 560);
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fillRect(X + 310, 552, w - X * 2 - 310, 1);

  ctx.font = `500 30px ${MONO}`;
  let cx = X, cy = 590;
  const chipH = 62, gap = 16;
  p.highlights.forEach((label, i) => {
    const tw = ctx.measureText(label).width + 56;
    if (cx + tw > w - X) { cx = X; cy += chipH + gap; }
    const a = ease((r - 0.55 - i * 0.035) / 0.08);
    ctx.globalAlpha = a;
    const yy = cy + (1 - a) * 14;
    roundRect(ctx, cx, yy, tw, chipH, 10);
    ctx.fillStyle = "rgba(34,211,238,0.07)";
    ctx.fill();
    ctx.strokeStyle = i % 3 === 1 ? "rgba(167,139,250,0.55)" : "rgba(34,211,238,0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = i % 3 === 1 ? C.violet : C.cyan;
    ctx.beginPath();
    ctx.arc(cx + 24, yy + chipH / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.text;
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx + 40, yy + chipH / 2 + 1);
    ctx.textBaseline = "alphabetic";
    cx += tw + gap;
  });

  // orbit emblem (top right): agents circling a core
  ctx.globalAlpha = ease((r - 0.2) / 0.3);
  const ox = w - 250, oy = 270;
  ctx.strokeStyle = "rgba(34,211,238,0.25)";
  ctx.lineWidth = 2;
  [70, 110].forEach((rad, k) => {
    ctx.beginPath();
    ctx.setLineDash(k ? [6, 10] : []);
    ctx.arc(ox, oy, rad, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  const core = ctx.createRadialGradient(ox, oy, 0, ox, oy, 38);
  core.addColorStop(0, "rgba(125,211,252,0.95)");
  core.addColorStop(1, "rgba(59,130,246,0)");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(ox, oy, 38, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const rad = i % 2 ? 110 : 70;
    const ang = t * (i % 2 ? -0.5 : 0.8) + (i * Math.PI) / 2;
    ctx.fillStyle = i % 2 ? C.violet : C.cyan;
    ctx.beginPath();
    ctx.arc(ox + Math.cos(ang) * rad, oy + Math.sin(ang) * rad, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // status bar
  ctx.globalAlpha = a4;
  ctx.fillStyle = "rgba(255,255,255,0.03)";
  ctx.fillRect(0, h - 70, w, 70);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(0, h - 70, w, 1);
  ctx.font = `400 24px ${MONO}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = C.cyan;
  ctx.fillText("›", X - 40, h - 35);
  ctx.fillStyle = C.dim;
  const msg = "status: building intelligent systems";
  ctx.fillText(msg, X - 10, h - 35);
  if (Math.floor(t * 2) % 2 === 0) {
    ctx.fillStyle = C.cyan;
    ctx.fillRect(X - 4 + ctx.measureText(msg).width, h - 48, 12, 26);
  }
  ctx.textAlign = "right";
  ctx.fillStyle = "#4ade80";
  ctx.fillText("● agents online", w - X + 40, h - 35);
  ctx.textAlign = "left";
  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";
}

/* ── Monitor: code editor ─────────────────────────────────────────────── */

const CODE = `from langgraph.graph import StateGraph, END
from typing import TypedDict

class AgentState(TypedDict):
    task: str
    plan: list[str]
    context: list[str]
    result: str

def planner(state: AgentState):
    plan = llm.invoke(PLAN_PROMPT.format(task=state["task"]))
    return {"plan": parse_steps(plan)}

def retriever(state: AgentState):
    docs = store.similarity_search(state["task"], k=4)
    return {"context": [d.page_content for d in docs]}

def executor(state: AgentState):
    out = agent.invoke({"plan": state["plan"], "context": state["context"]})
    return {"result": out}

graph = StateGraph(AgentState)
graph.add_node("planner", planner)
graph.add_node("retriever", retriever)
graph.add_node("executor", executor)
graph.set_entry_point("planner")
graph.add_edge("planner", "retriever")
graph.add_edge("retriever", "executor")
graph.add_edge("executor", END)
app = graph.compile()
`.split("\n");


function codeLine(ctx: CanvasRenderingContext2D, line: string, x: number, y: number) {
  // Tokenise into strings, keywords, calls and plain text.
  const re = /("[^"]*")|\b(from|import|class|def|return|for|in)\b|(\w+)(?=\()|([^"\w]+|\w+)/g;
  let m: RegExpExecArray | null;
  let cx = x;
  while ((m = re.exec(line))) {
    const tok = m[0];
    ctx.fillStyle = m[1] ? "#7dd3fc" : m[2] ? "#c084fc" : m[3] ? "#60a5fa" : "#cbd5e1";
    ctx.fillText(tok, cx, y);
    cx += ctx.measureText(tok).width;
  }
}

export function paintCode(s: Screen, t: number) {
  const { ctx, canvas } = s;
  const w = canvas.width, h = canvas.height;
  backdrop(ctx, w, h, 64);
  titleBar(ctx, w, "agents/workflow.py", "LangGraph", 1.2);
  ctx.fillStyle = "rgba(255,255,255,0.025)";
  ctx.fillRect(0, 62, 64, h);
  const lh = 34;
  const scroll = (t * 9) % (CODE.length * lh);
  ctx.font = `400 22px ${MONO}`;
  ctx.textBaseline = "alphabetic";
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 64, w, h - 64);
  ctx.clip();
  for (let k = 0; k < 2; k++) {
    CODE.forEach((line, i) => {
      const y = 104 + i * lh + k * CODE.length * lh - scroll;
      if (y < 60 || y > h + lh) return;
      ctx.fillStyle = C.faint;
      ctx.textAlign = "right";
      ctx.fillText(String(i + 1), 50, y);
      ctx.textAlign = "left";
      codeLine(ctx, line, 84, y);
    });
  }
  ctx.restore();
  // cursor line highlight
  ctx.fillStyle = "rgba(34,211,238,0.06)";
  ctx.fillRect(64, h * 0.55, w, lh);
}

/* ── Monitor: agent graph ─────────────────────────────────────────────── */

const NODES = [
  { id: "INPUT", x: 0.12, y: 0.5 },
  { id: "PLANNER", x: 0.34, y: 0.3 },
  { id: "RETRIEVER", x: 0.34, y: 0.72 },
  { id: "TOOLS", x: 0.62, y: 0.3 },
  { id: "LLM", x: 0.62, y: 0.72 },
  { id: "OUTPUT", x: 0.87, y: 0.5 },
];
const EDGES: [number, number][] = [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4], [4, 5], [3, 5]];

export function paintGraph(s: Screen, t: number) {
  const { ctx, canvas } = s;
  const w = canvas.width, h = canvas.height;
  backdrop(ctx, w, h, 40);
  titleBar(ctx, w, "agent.graph", "● live");
  const P = (n: (typeof NODES)[number]) => [n.x * w, 60 + n.y * (h - 90)] as const;
  ctx.lineWidth = 2;
  EDGES.forEach(([a, b], k) => {
    const [x1, y1] = P(NODES[a]), [x2, y2] = P(NODES[b]);
    ctx.strokeStyle = "rgba(96,165,250,0.35)";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const f = (t * 0.6 + k * 0.37) % 1;
    ctx.fillStyle = k % 2 ? C.violet : C.cyan;
    ctx.beginPath();
    ctx.arc(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  const active = Math.floor(t * 0.8) % NODES.length;
  ctx.font = `600 17px ${MONO}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  NODES.forEach((n, i) => {
    const [x, y] = P(n);
    const bw = 140, bh = 46;
    roundRect(ctx, x - bw / 2, y - bh / 2, bw, bh, 8);
    ctx.fillStyle = i === active ? "rgba(34,211,238,0.22)" : "rgba(10,20,40,0.95)";
    ctx.fill();
    ctx.strokeStyle = i === active ? C.cyan : "rgba(96,165,250,0.5)";
    ctx.lineWidth = i === active ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = i === active ? "#fff" : C.dim;
    ctx.fillText(n.id, x, y + 1);
  });
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/* ── Monitor: telemetry charts ────────────────────────────────────────── */

export function paintTelemetry(s: Screen, t: number) {
  const { ctx, canvas } = s;
  const w = canvas.width, h = canvas.height;
  backdrop(ctx, w, h, 40);
  titleBar(ctx, w, "telemetry", "streaming");
  const pad = 36;
  // line chart
  const top = 90, ch = h * 0.42;
  ctx.font = `500 15px ${MONO}`;
  ctx.fillStyle = C.dim;
  ctx.fillText("INFERENCE LATENCY", pad, top);
  const series = (k: number, amp: number, off: number) => {
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const x = pad + (i / 60) * (w - pad * 2);
      const v = Math.sin(i * 0.35 + t * 1.4 + k) * 0.5 + Math.sin(i * 0.13 - t * 0.7 + k * 2) * 0.35;
      const y = top + 20 + ch / 2 - v * amp + off;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  };
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = C.cyan;
  series(0, ch * 0.35, 0);
  ctx.strokeStyle = "rgba(167,139,250,0.8)";
  series(2, ch * 0.22, 20);
  // bars
  const by = top + ch + 60;
  ctx.fillStyle = C.dim;
  ctx.fillText("TOKENS / REQUEST", pad, by);
  const n = 18, bwid = (w - pad * 2) / n;
  for (let i = 0; i < n; i++) {
    const v = 0.3 + 0.7 * Math.abs(Math.sin(i * 0.9 + t * 0.9));
    const bh = v * (h - by - 40);
    ctx.fillStyle = i % 5 === 2 ? C.violet : "rgba(59,130,246,0.75)";
    ctx.fillRect(pad + i * bwid + 3, h - 24 - bh, bwid - 6, bh);
  }
}

/* ── Hologram panels (additive, transparent background) ───────────────── */

export function paintHoloWave(s: Screen, t: number) {
  const { ctx, canvas } = s;
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(34,211,238,0.6)";
  ctx.lineWidth = 2;
  roundRect(ctx, 2, 2, w - 4, h - 4, 14);
  ctx.stroke();
  ctx.font = `500 22px ${MONO}`;
  ctx.fillStyle = "rgba(125,211,252,0.9)";
  ctx.fillText("VOICE · STT → LLM → TTS", 24, 42);
  const n = 48;
  for (let i = 0; i < n; i++) {
    const env = Math.sin((i / (n - 1)) * Math.PI);
    const v = env * (0.25 + 0.75 * Math.abs(Math.sin(i * 0.7 + t * 3.2) * Math.cos(i * 0.21 - t)));
    const bh = v * (h - 90);
    ctx.fillStyle = i % 9 === 4 ? "rgba(167,139,250,0.9)" : "rgba(34,211,238,0.85)";
    ctx.fillRect(24 + i * ((w - 48) / n), h / 2 + 18 - bh / 2, (w - 48) / n - 3, bh);
  }
}

export function paintHoloRag(s: Screen, t: number) {
  const { ctx, canvas } = s;
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(167,139,250,0.6)";
  ctx.lineWidth = 2;
  roundRect(ctx, 2, 2, w - 4, h - 4, 14);
  ctx.stroke();
  ctx.font = `500 22px ${MONO}`;
  ctx.fillStyle = "rgba(196,181,253,0.95)";
  ctx.fillText("RAG · RETRIEVAL", 24, 42);
  const steps = ["query", "embed", "search", "context", "answer"];
  const active = Math.floor(t * 1.2) % steps.length;
  steps.forEach((st, i) => {
    const y = 80 + i * ((h - 100) / steps.length);
    ctx.fillStyle = i === active ? "rgba(34,211,238,0.95)" : "rgba(148,163,184,0.7)";
    ctx.beginPath();
    ctx.arc(36, y + 10, i === active ? 8 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(st, 60, y + 18);
    const bw = (w - 220) * (0.3 + 0.7 * Math.abs(Math.sin(i * 1.3 + t * 0.8)));
    ctx.fillStyle = i === active ? "rgba(34,211,238,0.5)" : "rgba(167,139,250,0.3)";
    ctx.fillRect(190, y + 4, bw, 14);
  });
}

export function paintHoloNet(s: Screen, t: number) {
  const { ctx, canvas } = s;
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(59,130,246,0.6)";
  ctx.lineWidth = 2;
  roundRect(ctx, 2, 2, w - 4, h - 4, 14);
  ctx.stroke();
  ctx.font = `500 22px ${MONO}`;
  ctx.fillStyle = "rgba(147,197,253,0.95)";
  ctx.fillText("MODEL · RESNET / CNN", 24, 42);
  const layers = [4, 6, 6, 3];
  const pts = layers.map((n, li) =>
    Array.from({ length: n }, (_, i) => [60 + li * ((w - 120) / (layers.length - 1)), 80 + ((i + 0.5) * (h - 100)) / n] as const)
  );
  for (let li = 0; li < pts.length - 1; li++)
    pts[li].forEach(([x1, y1], a) =>
      pts[li + 1].forEach(([x2, y2], b) => {
        const on = Math.sin(t * 2 + a * 1.3 + b * 0.7 + li) > 0.6;
        ctx.strokeStyle = on ? "rgba(34,211,238,0.7)" : "rgba(59,130,246,0.18)";
        ctx.lineWidth = on ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      })
    );
  pts.flat().forEach(([x, y], i) => {
    ctx.fillStyle = i % 4 === 0 ? "rgba(167,139,250,1)" : "rgba(125,211,252,1)";
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  });
}
