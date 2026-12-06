import { Github, Linkedin, Mail } from "lucide-react";
import { profile } from "@/data/portfolio";

const icon = "grid h-11 w-11 place-items-center rounded-full border border-white/10 text-slate-400 transition-all hover:-translate-y-1 hover:border-cyan-400 hover:text-cyan-300";

export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-ink/80 px-6 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 sm:flex-row">
        <div className="text-center sm:text-left">
          <p className="font-medium text-white">{profile.name}</p>
          <p className="text-sm text-slate-500">{profile.role}</p>
        </div>
        <div className="flex gap-3">
          <a className={icon} href={profile.github} target="_blank" rel="noreferrer" aria-label="GitHub"><Github size={18} /></a>
          <a className={icon} href={profile.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn"><Linkedin size={18} /></a>
          <a className={icon} href={`mailto:${profile.email}`} aria-label="Email"><Mail size={18} /></a>
        </div>
        <p className="text-sm text-slate-600">© {new Date().getFullYear()} {profile.name}</p>
      </div>
    </footer>
  );
}
