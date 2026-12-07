"use client";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Pause, Play } from "lucide-react";
import { cine, PHASES } from "./timeline";
import type { Tier } from "./Stage";

// The whole 3D stack (three, R3F, postprocessing) is split out and loaded after first paint.
const Stage = dynamic(() => import("./Stage"), { ssr: false });

class Boundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}

const DOWN: Record<Tier, Tier> = { high: "medium", medium: "low", low: "low" };

/**
 * Persistent full-screen cinematic background. Mounted once in the root layout, behind all
 * page content, so it keeps running (and never resets) while the page scrolls.
 */
export default function Backdrop() {
  const [env, setEnv] = useState<{ tier: Tier; reduced: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState(0);
  const [dimmed, setDimmed] = useState(false);
  const dim = useRef<HTMLDivElement>(null);

  // Capability + preference detection (client only, so SSR markup stays deterministic).
  useEffect(() => {
    if (!webglOK()) { setFailed(true); return; }
    const q = new URLSearchParams(window.location.search);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
    const cores = navigator.hardwareConcurrency || 4;
    let tier: Tier = small ? "low" : cores <= 4 ? "medium" : "high";
    const forced = q.get("tier");
    if (forced === "high" || forced === "medium" || forced === "low") tier = forced;
    // ?t=<seconds> jumps the timeline (handy for reviewing a specific shot).
    const t = Number(q.get("t"));
    cine.time = Number.isFinite(t) && t > 0 ? t : reduced ? 13 : 0;
    const frozen = q.has("freeze");
    const cam = q.get("cam")?.split(",").map(Number);
    cine.camOverride = cam && cam.length === 7 && cam.every(Number.isFinite) ? cam : null;
    cine.reduced = reduced;
    cine.playing = !reduced && !frozen;
    setPlaying(cine.playing);
    setEnv({ tier, reduced });
  }, []);

  useEffect(() => {
    const l = (p: number) => setPhase(p);
    cine.listeners.add(l);
    return () => { cine.listeners.delete(l); };
  }, []);

  // Scroll-linked dimming, written straight to the DOM (no re-render per scroll event).
  useEffect(() => {
    let raf = 0, wasDim = false;
    const update = () => {
      raf = 0;
      const p = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.75)));
      if (dim.current) dim.current.style.opacity = String(p);
      const isDim = p > 0.95;
      if (isDim !== wasDim) {
        wasDim = isDim;
        cine.dimmed = isDim;
        setDimmed(isDim);
        window.dispatchEvent(new CustomEvent("scene:dim", { detail: isDim }));
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, []);

  const toggle = useCallback(() => {
    const next = !cine.playing;
    cine.playing = next;
    cine.reduced = false;
    setPlaying(next);
  }, []);

  const onDecline = useCallback(() => setEnv((e) => (e ? { ...e, tier: DOWN[e.tier] } : e)), []);
  const onReady = useCallback(() => setReady(true), []);
  const live = !!env && !failed;

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden>
        {/* Static backdrop: shown while the 3D scene loads, and as the fallback without WebGL. */}
        <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_68%_45%,rgba(37,99,235,0.22),transparent_70%),radial-gradient(50%_40%_at_85%_80%,rgba(139,92,246,0.16),transparent_70%),linear-gradient(180deg,#03050b,#060a16)]" />
        <div className="hud-grid absolute inset-0 opacity-60" />
        {live && (
          <div className={`absolute inset-0 transition-opacity duration-[1400ms] ${ready ? "opacity-100" : "opacity-0"}`}>
            <Boundary onError={() => setFailed(true)}>
              <Stage tier={env.tier} animate={playing} onReady={onReady} onDecline={onDecline} />
            </Boundary>
          </div>
        )}
        {/* Readability layer: fades in as the visitor scrolls past the hero. */}
        <div ref={dim} className="absolute inset-0 bg-[#03050b]/[0.74] opacity-0" />
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_40%,transparent_55%,rgba(2,4,10,0.75))]" />
      </div>

      {live && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full border border-white/10 bg-[#050913]/80 py-1 pl-3 pr-1 font-mono text-[11px] uppercase tracking-[0.14em] text-slate-400 backdrop-blur-md">
          <span className={`flex items-center gap-2 overflow-hidden whitespace-nowrap transition-all duration-500 ${dimmed ? "max-w-0 opacity-0" : "max-w-[260px] opacity-100"}`} aria-hidden={dimmed}>
            <i className={`h-1.5 w-1.5 rounded-full ${playing ? "bg-cyan-400 shadow-[0_0_8px_#22d3ee]" : "bg-slate-500"}`} />
            <span className="text-slate-500">{String(phase + 1).padStart(2, "0")}/06</span>
            <span className="text-slate-300" aria-live="off">{playing ? PHASES[phase] : env.reduced ? "Motion reduced" : "Paused"}</span>
          </span>
          <button
            type="button" onClick={toggle}
            aria-label={playing ? "Pause background animation" : "Play background animation"}
            className="grid h-9 w-9 place-items-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
        </div>
      )}
    </>
  );
}
