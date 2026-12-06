"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { nav } from "@/data/portfolio";

const id = (n: string) => n.toLowerCase();

export default function Navbar() {
  const [active, setActive] = useState("home");
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" }
    );
    nav.forEach((n) => { const el = document.getElementById(id(n)); if (el) io.observe(el); });
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-4">
      <nav
        aria-label="Primary"
        className={`flex w-full max-w-5xl items-center justify-between rounded-full border px-3 py-2 backdrop-blur-md transition-colors duration-300 ${scrolled ? "border-white/10 bg-ink/80" : "border-white/[0.06] bg-ink/40"}`}
      >
        <a href="#home" className="flex items-center gap-2 px-3 font-mono text-sm font-medium text-white">
          <span className="grid h-7 w-7 place-items-center rounded-md border border-cyan-400/40 bg-cyan-400/10 text-[11px] text-cyan-300">YM</span>
          <span className="hidden sm:inline">yash.malik</span>
        </a>
        <ul className="hidden items-center gap-0.5 lg:flex">
          {nav.map((n) => (
            <li key={n}>
              <a
                href={`#${id(n)}`}
                aria-current={active === id(n) ? "true" : undefined}
                className={`relative rounded-full px-3 py-1.5 text-sm transition-colors ${active === id(n) ? "text-white" : "text-slate-400 hover:text-white"}`}
              >
                {active === id(n) && (
                  <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full border border-cyan-400/30 bg-cyan-400/10" transition={{ type: "spring", bounce: 0.2, duration: 0.5 }} />
                )}
                {n}
              </a>
            </li>
          ))}
        </ul>
        <button
          className="grid h-11 w-11 place-items-center rounded-full text-slate-300 lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-nav"
            initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
            className="fixed inset-x-4 top-20 max-h-[calc(100svh-6rem)] overflow-y-auto rounded-2xl border border-white/10 bg-[#060b17]/95 p-3 backdrop-blur-lg lg:hidden"
          >
            {nav.map((n) => (
              <a key={n} href={`#${id(n)}`} onClick={() => setOpen(false)} className={`block rounded-xl px-4 py-3 text-base ${active === id(n) ? "bg-cyan-400/10 text-cyan-300" : "text-slate-300"}`}>
                {n}
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
