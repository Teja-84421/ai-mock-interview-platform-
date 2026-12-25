import { scoreTone } from "../../utils";

const STROKE = { good: "var(--color-good)", warn: "var(--color-warn)", bad: "var(--color-bad)" };

/** Circular score gauge (0-100). The number is also exposed to screen readers via aria-label. */
export function ScoreRing({ value, size = 140, label = "Score" }: { value: number; size?: number; label?: string }) {
  const stroke = Math.max(8, size / 12);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div role="img" aria-label={`${label}: ${Math.round(value)} out of 100`} className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={STROKE[scoreTone(value)]} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} style={{ transition: "stroke-dashoffset 0.9s ease" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-3xl font-bold tabular-nums" style={{ fontFamily: "var(--font-display)", fontSize: size / 3.6 }}>{Math.round(value)}</p>
          <p className="-mt-0.5 text-[0.7rem] uppercase tracking-wide text-muted">out of 100</p>
        </div>
      </div>
    </div>
  );
}
