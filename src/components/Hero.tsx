"use client";
import { motion } from "framer-motion";
import { ArrowDown, Bot, Download, Github, Layers, Linkedin, MessagesSquare } from "lucide-react";
import { profile } from "@/data/portfolio";

const btn = "inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-all hover:-translate-y-0.5";
const ease = [0.22, 1, 0.36, 1] as const;
const up = (d: number) => ({
  initial: { opacity: 0, y: 24, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  transition: { duration: 0.9, delay: d, ease },
});

const FOCUS = [
  { icon: Bot, title: "Agentic AI", text: "Multi-agent systems with LangGraph & LangChain" },
  { icon: MessagesSquare, title: "LLM applications", text: "RAG, tool calling, real-time voice AI" },
  { icon: Layers, title: "Full-stack AI", text: "FastAPI, Node.js & React around the models" },
];

/**
 * Hero copy layered over the persistent 3D workspace (rendered by <Backdrop/> in the layout).
 * The scene's camera frames the subject to the right on desktop and above the copy on mobile.
 */
export default function Hero() {
  return (
    <section id="home" className="relative flex min-h-[100svh] items-end overflow-hidden px-6 pb-24 pt-28 lg:items-center lg:pb-16">
      {/* legibility scrim: left-to-right on desktop, bottom-up on mobile */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/75 to-transparent lg:bg-gradient-to-r lg:from-ink/95 lg:via-ink/55 lg:to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />

      <div className="relative mx-auto w-full max-w-7xl">
        <div className="max-w-xl">
          <motion.p {...up(0.15)} className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.22em] text-cyan-300">
            <span className="relative flex h-2 w-2" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-400" />
            </span>
            Agentic AI · LLMs · Applied ML
          </motion.p>
          <motion.h1 {...up(0.25)} className="mt-5 text-5xl font-bold leading-[0.98] tracking-tight text-white sm:text-7xl lg:text-[5.5rem]">
            {profile.name}
          </motion.h1>
          <motion.p {...up(0.4)} className="mt-4 text-xl font-medium sm:text-2xl">
            <span className="grad-text">{profile.role}</span>
          </motion.p>
          <motion.p {...up(0.5)} className="mt-4 max-w-lg text-base leading-relaxed text-slate-300 sm:text-lg">
            {profile.tagline}
          </motion.p>

          <motion.div {...up(0.62)} className="mt-8 flex flex-wrap gap-3">
            <a href="#projects" className={`${btn} bg-cyan-400 text-ink shadow-[0_0_32px_-8px_#22d3ee] hover:bg-cyan-300`}>View projects</a>
            <a href={profile.resume} download className={`${btn} border border-white/15 bg-ink/40 text-slate-100 hover:border-cyan-400/70`}><Download size={16} />Resume</a>
            <a href={profile.github} target="_blank" rel="noreferrer" aria-label="GitHub" className={`${btn} border border-white/15 bg-ink/40 px-3.5 text-slate-300 hover:border-cyan-400/70 hover:text-white`}><Github size={18} /></a>
            <a href={profile.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn" className={`${btn} border border-white/15 bg-ink/40 px-3.5 text-slate-300 hover:border-cyan-400/70 hover:text-white`}><Linkedin size={18} /></a>
          </motion.div>

          <motion.ul {...up(0.78)} className="mt-10 grid gap-3 sm:grid-cols-3" aria-label="Focus areas">
            {FOCUS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="border-l border-white/10 pl-3">
                <div className="flex items-center gap-2 text-sm font-medium text-white"><Icon size={15} className="text-cyan-300" aria-hidden />{title}</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{text}</p>
              </li>
            ))}
          </motion.ul>
        </div>
      </div>

      <a href="#about" className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-slate-500 transition-colors hover:text-cyan-300 lg:flex">
        Scroll
        <ArrowDown size={14} className="animate-bounce motion-reduce:animate-none" aria-hidden />
      </a>
    </section>
  );
}
