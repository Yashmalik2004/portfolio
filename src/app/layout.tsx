import type { Metadata, Viewport } from "next";
import "./globals.css";
import Shell from "@/components/Shell";
import Backdrop from "@/components/scene/Backdrop";
import { profile } from "@/data/portfolio";

const title = `${profile.name} — AI Engineer | Agentic AI Developer`;
const description = "Portfolio of Yash Malik, AI Engineer focused on Agentic AI, LLM-powered applications and applied machine learning: multi-agent systems with LangGraph, RAG, computer vision and full-stack AI products.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website" },
  twitter: { card: "summary", title, description },
};
export const viewport: Viewport = { themeColor: "#03050b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <Shell>
          <Backdrop />
          <div className="relative z-10">{children}</div>
        </Shell>
      </body>
    </html>
  );
}
