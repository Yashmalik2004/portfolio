"use client";
import { useState, type FormEvent } from "react";
import {
  Award, BadgeCheck, Bot, BrainCircuit, Briefcase, Code2, Database, GraduationCap, Github, LayoutTemplate,
  Linkedin, Mail, ScanEye, Server, Sparkles, Trophy, Wrench, type LucideIcon,
} from "lucide-react";
import Reveal from "./Reveal";
import { achievements, education, experience, profile, skills, stats } from "@/data/portfolio";

function Section({ id, index, label, title, children }: { id: string; index: string; label: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="relative px-6 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <p className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.2em] text-slate-500">
            <span className="text-cyan-300">{index}</span><span className="h-px w-8 bg-cyan-400/60" aria-hidden />{label}
          </p>
          <h2 className="mb-12 mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">{title}</h2>
        </Reveal>
        {children}
      </div>
    </section>
  );
}

const chip = "rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-xs text-slate-300";

export function About() {
  return (
    <Section id="about" index="01" label="About" title="About me">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1.25fr_1fr]">
        <Reveal>
          <p className="max-w-prose text-lg leading-relaxed text-slate-200">{profile.intro}</p>
          <p className="mt-5 max-w-prose leading-relaxed text-slate-400">
            I&apos;m completing a B.Tech in Computer Science and Engineering at {education.school.split(",")[0]}. My work sits where models meet
            products: agents that plan and call tools, retrieval pipelines that ground LLM answers, vision models trained on real data, and the
            FastAPI, Node.js and React layers that turn them into usable applications.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {profile.profiles.map((p) => (
              <a key={p.label} href={p.href} target="_blank" rel="noreferrer" className={`${chip} transition-colors hover:border-cyan-400/60 hover:text-white`}>{p.label}</a>
            ))}
          </div>
        </Reveal>
        <div className="grid grid-cols-2 gap-4">
          {stats.map((s, i) => (
            <Reveal key={s.label} delay={i * 0.08}>
              <div className="card h-full p-5 transition-colors hover:border-cyan-400/40">
                <div className="grad-text text-4xl font-bold">{s.value}</div>
                <div className="mt-2 text-sm text-slate-400">{s.label}</div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  );
}

const ICONS: Record<string, LucideIcon> = {
  code: Code2, agents: Bot, llm: Sparkles, ml: BrainCircuit, vision: ScanEye, server: Server, layout: LayoutTemplate, db: Database, tools: Wrench,
};
const CORE = new Set(["Agentic AI", "LLM Engineering", "Machine Learning"]);

export function Skills() {
  return (
    <Section id="skills" index="02" label="Technical skills" title="Technical skills">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {skills.map((g, i) => {
          const Icon = ICONS[g.icon] ?? Code2;
          const core = CORE.has(g.group);
          return (
            <Reveal key={g.group} delay={(i % 3) * 0.07}>
              <div className={`card group relative h-full overflow-hidden p-5 transition-all duration-300 hover:-translate-y-1 ${core ? "border-cyan-400/25 hover:border-cyan-400/60" : "hover:border-white/20"}`}>
                <div aria-hidden className={`absolute inset-x-0 top-0 h-px ${core ? "bg-gradient-to-r from-transparent via-cyan-400 to-transparent" : "bg-gradient-to-r from-transparent via-white/15 to-transparent"}`} />
                <div className="mb-4 flex items-center gap-3">
                  <span className={`grid h-9 w-9 place-items-center rounded-lg border ${core ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-300" : "border-white/10 bg-white/[0.03] text-slate-300"}`}>
                    <Icon size={17} aria-hidden />
                  </span>
                  <h3 className="font-medium text-white">{g.group}</h3>
                  {core && <span className="ml-auto rounded-full border border-cyan-400/30 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300">Core</span>}
                  {!core && <span className="ml-auto font-mono text-[11px] text-slate-600" aria-label={`${g.items.length} skills`}>{String(g.items.length).padStart(2, "0")}</span>}
                </div>
                <ul className="flex flex-wrap gap-2">
                  {g.items.map((s) => <li key={s} className={`${chip} transition-colors group-hover:border-white/20`}>{s}</li>)}
                </ul>
              </div>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}

export function Experience() {
  return (
    <Section id="experience" index="03" label="Experience" title="Experience">
      <ol className="relative space-y-6 border-l border-white/10 pl-6 sm:ml-3 sm:pl-10">
        {experience.map((e, i) => (
          <li key={e.company} className="relative">
            <span
              aria-hidden
              className={`absolute -left-[31px] top-7 h-3 w-3 rounded-full sm:-left-[47px] ${e.current ? "bg-cyan-400 shadow-[0_0_14px_#22d3ee]" : "border border-white/30 bg-ink"}`}
            />
            <Reveal delay={i * 0.05}>
              <article className={`card relative overflow-hidden p-6 sm:p-8 ${e.current ? "border-cyan-400/25" : ""}`}>
                {e.current && <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-cyan-400 via-blue-500 to-violet" />}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${e.current ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-300" : "border-white/10 bg-white/[0.03] text-slate-400"}`}>
                      <Briefcase size={18} aria-hidden />
                    </span>
                    <div>
                      <h3 className="text-xl font-semibold text-white">{e.role}</h3>
                      <p className="mt-0.5 text-slate-300">{e.company}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {e.current && <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-cyan-300">Latest</span>}
                    <span className="font-mono text-sm text-slate-500">{e.period} · {e.place}</span>
                  </div>
                </div>
                <ul className="mt-6 space-y-3">
                  {e.points.map((p) => (
                    <li key={p} className="flex gap-3 leading-relaxed text-slate-300">
                      <span className="mt-[3px] font-mono text-xs text-cyan-300" aria-hidden>▸</span>{p}
                    </li>
                  ))}
                </ul>
                <ul className="mt-6 flex flex-wrap gap-2" aria-label="Technologies">
                  {e.tech.map((t) => <li key={t} className={chip}>{t}</li>)}
                </ul>
              </article>
            </Reveal>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function Education() {
  return (
    <Section id="education" index="05" label="Education" title="Education">
      <Reveal>
        <div className="card relative overflow-hidden p-6 sm:p-8">
          <div aria-hidden className="absolute -right-20 -top-20 h-60 w-60 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="relative flex flex-wrap items-start gap-5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-cyan-400/40 bg-cyan-400/10 text-cyan-300"><GraduationCap size={20} aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <h3 className="text-xl font-semibold text-white">{education.degree}</h3>
              <p className="mt-1 text-slate-300">{education.school}</p>
              <p className="mt-2 font-mono text-sm text-slate-500">{education.period} · {education.cgpa}</p>
              <p className="mb-3 mt-6 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">Relevant coursework</p>
              <ul className="flex flex-wrap gap-2">{education.courses.map((c) => <li key={c} className={chip}>{c}</li>)}</ul>
            </div>
          </div>
        </div>
      </Reveal>
    </Section>
  );
}

const ACH_ICONS = [Trophy, Award, BadgeCheck];

export function Achievements() {
  return (
    <Section id="achievements" index="06" label="Achievements" title="Achievements">
      <div className="grid gap-4 md:grid-cols-3">
        {achievements.map((a, i) => {
          const Icon = ACH_ICONS[i] ?? Award;
          return (
            <Reveal key={a.title} delay={i * 0.08}>
              <div className={`card h-full p-6 transition-all hover:-translate-y-1 ${i === 0 ? "border-cyan-400/25 hover:border-cyan-400/60" : "hover:border-white/20"}`}>
                <Icon className={i === 0 ? "mb-4 text-cyan-300" : "mb-4 text-violet"} size={22} aria-hidden />
                <h3 className="font-medium text-white">{a.title}</h3>
                <p className="mt-1 font-mono text-xs text-slate-500">{a.meta}</p>
                {a.text && <p className="mt-3 text-sm leading-relaxed text-slate-400">{a.text}</p>}
              </div>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}

const field = "mt-1.5 w-full rounded-xl border border-white/10 bg-ink/70 px-4 py-3 text-white placeholder:text-slate-600 focus:border-cyan-400";

export function Contact() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const err: Record<string, string> = {};
    if (!d.name?.trim()) err.name = "Enter your name.";
    if (!/^\S+@\S+\.\S+$/.test(d.email ?? "")) err.email = "Enter a valid email address.";
    if ((d.message ?? "").trim().length < 10) err.message = "Write at least 10 characters.";
    setErrors(err);
    if (Object.keys(err).length) return;
    const endpoint = process.env.NEXT_PUBLIC_FORM_ENDPOINT;
    if (!endpoint) {
      window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(`Portfolio message from ${d.name}`)}&body=${encodeURIComponent(`${d.message}\n\n${d.name} (${d.email})`)}`;
      return;
    }
    setStatus("sending");
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(d) });
      if (!r.ok) throw new Error();
      setStatus("sent");
      form.reset();
    } catch { setStatus("error"); }
  }

  const links = [
    { icon: Mail, label: "Email", value: profile.email, href: `mailto:${profile.email}`, ext: false },
    { icon: Linkedin, label: "LinkedIn", value: "linkedin.com/in/yash-malik-a03559322", href: profile.linkedin, ext: true },
    { icon: Github, label: "GitHub", value: "github.com/Yashmalik2004", href: profile.github, ext: true },
  ];

  return (
    <Section id="contact" index="07" label="Contact" title="Get in touch">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
        <Reveal>
          <p className="max-w-md text-lg text-slate-300">Open to AI engineering roles, internships and projects in agentic AI, LLM applications and applied machine learning.</p>
          <ul className="mt-8 space-y-3">
            {links.map(({ icon: Icon, label, value, href, ext }) => (
              <li key={label}>
                <a
                  href={href} {...(ext ? { target: "_blank", rel: "noreferrer" } : {})}
                  className="card group flex items-center gap-4 p-4 transition-colors hover:border-cyan-400/50"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-cyan-300"><Icon size={18} aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="block font-mono text-[11px] uppercase tracking-[0.16em] text-slate-500">{label}</span>
                    <span className="block truncate text-slate-200 transition-colors group-hover:text-white">{value}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={0.1}>
          <form onSubmit={submit} noValidate className="card space-y-5 p-6 sm:p-8">
            {(["name", "email"] as const).map((n) => (
              <div key={n}>
                <label htmlFor={n} className="text-sm text-slate-400">{n === "name" ? "Name" : "Email"}</label>
                <input id={n} name={n} type={n === "email" ? "email" : "text"} autoComplete={n} className={field} aria-invalid={!!errors[n]} aria-describedby={errors[n] ? `${n}-e` : undefined} />
                {errors[n] && <p id={`${n}-e`} className="mt-1 text-sm text-red-400">{errors[n]}</p>}
              </div>
            ))}
            <div>
              <label htmlFor="message" className="text-sm text-slate-400">Message</label>
              <textarea id="message" name="message" rows={5} className={field} aria-invalid={!!errors.message} aria-describedby={errors.message ? "message-e" : undefined} />
              {errors.message && <p id="message-e" className="mt-1 text-sm text-red-400">{errors.message}</p>}
            </div>
            <button disabled={status === "sending"} className="min-h-11 rounded-full bg-cyan-400 px-6 text-sm font-medium text-ink transition-all hover:-translate-y-0.5 hover:bg-cyan-300 disabled:opacity-60">
              {status === "sending" ? "Sending…" : "Send message"}
            </button>
            <p role="status" className="text-sm text-slate-400">
              {status === "sent" && "Message sent. I'll reply by email."}
              {status === "error" && `Couldn't send the message. Email ${profile.email} instead.`}
            </p>
          </form>
        </Reveal>
      </div>
    </Section>
  );
}
