import type { ReactNode } from "react";
import { BarChart3, FileText, Sparkles } from "lucide-react";
import { Brand } from "../components/layout/Sidebar";
import { Notice } from "../components/common/Feedback";
import { HeroIllustration } from "../components/common/Illustrations";
import { ThemeToggle } from "../components/common/ThemeToggle";
import { useAuth } from "../contexts/AuthContext";

const POINTS = [
  { icon: Sparkles, text: "AI questions tailored to your role and resume" },
  { icon: BarChart3, text: "Instant scores with clear, actionable feedback" },
  { icon: FileText, text: "A study plan built from your weak topics" },
];

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { configured } = useAuth();
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="bg-brand-gradient relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-white/10" aria-hidden />
        <Brand light />
        <div className="relative">
          <HeroIllustration className="float mb-8 w-full max-w-sm" />
          <p className="text-4xl font-bold leading-tight" style={{ fontFamily: "var(--font-display)" }}>Practise like it is the real thing.</p>
          <ul className="mt-6 space-y-3">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-white/90">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/15"><Icon className="h-4 w-4" aria-hidden /></span>{text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/70">Free to practise. Your resume stays private.</p>
      </aside>

      <main className="relative flex items-center justify-center px-4 py-10">
        <ThemeToggle className="absolute right-4 top-4" />
        <div className="reveal w-full max-w-md">
          <div className="mb-6 flex justify-center lg:hidden"><Brand /></div>
          <div className="card-shadow rounded-card border border-line bg-surface p-6 sm:p-8">
            <h1 className="text-2xl font-bold">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
            <div className="mt-6 space-y-4">
              {!configured && (
                <Notice tone="warn">Supabase is not configured. Copy <code>.env.example</code> to <code>.env</code> and set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.</Notice>
              )}
              {children}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
