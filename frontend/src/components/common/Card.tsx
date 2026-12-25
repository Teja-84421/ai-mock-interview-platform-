import type { ReactNode } from "react";

export function Card({ children, className = "", title, action }: { children: ReactNode; className?: string; title?: string; action?: ReactNode }) {
  return (
    <section className={`card-shadow rounded-card border border-line bg-surface p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-lg font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, action, icon }: { title: string; subtitle?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="reveal mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {icon && <span className="bg-brand-gradient mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white">{icon}</span>}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 max-w-2xl text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

const TONES = { brand: "bg-brand-50 text-brand-700", accent: "bg-accent-bg text-accent", good: "bg-good-bg text-good", warn: "bg-warn-bg text-warn" };

export function Stat({ label, value, hint, icon, tone = "brand", index = 0 }: {
  label: string; value: ReactNode; hint?: string; icon?: ReactNode; tone?: keyof typeof TONES; index?: number;
}) {
  return (
    <div className="reveal card-shadow rounded-card border border-line bg-surface p-5" style={{ "--i": index } as React.CSSProperties}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted">{label}</p>
        {icon && <span className={`grid h-9 w-9 place-items-center rounded-xl ${TONES[tone]}`}>{icon}</span>}
      </div>
      <p className="mt-2 font-display text-4xl font-bold tabular-nums" style={{ fontFamily: "var(--font-display)" }}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
