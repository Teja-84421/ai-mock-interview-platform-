import type { ReactNode } from "react";
import { Brand } from "../components/layout/Sidebar";
import { Notice } from "../components/common/Feedback";
import { ThemeToggle } from "../components/common/ThemeToggle";
import { useAuth } from "../contexts/AuthContext";

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { configured } = useAuth();
  return (
    <div className="relative grid min-h-screen place-items-center px-4 py-10">
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><Brand /></div>
        <div className="rounded-card border border-line bg-surface p-6 sm:p-8">
          <h1 className="text-xl font-semibold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6 space-y-4">
            {!configured && (
              <Notice tone="warn">Supabase is not configured. Copy <code>.env.example</code> to <code>.env</code> and set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.</Notice>
            )}
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
