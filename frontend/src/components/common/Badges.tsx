import type { InterviewStatus } from "../../types";
import { STATUS_LABELS } from "../../constants";
import { scoreTone, formatScore, type Tone } from "../../utils";

const TONE: Record<Tone, string> = { good: "bg-good-bg text-good", warn: "bg-warn-bg text-warn", bad: "bg-bad-bg text-bad" };

export function ScoreBadge({ score }: { score: number | null | undefined }) {
  if (score === null || score === undefined) return <span className="text-sm text-muted">–</span>;
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${TONE[scoreTone(score)]}`}>{formatScore(score)}/100</span>;
}

const STATUS_STYLE: Record<InterviewStatus, string> = {
  completed: "bg-good-bg text-good", in_progress: "bg-brand-50 text-brand-700",
  not_started: "bg-canvas text-muted border border-line", abandoned: "bg-warn-bg text-warn",
};
export function StatusBadge({ status }: { status: InterviewStatus }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status]}`}>{STATUS_LABELS[status]}</span>;
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-2 w-full overflow-hidden rounded-full bg-line">
      <div className="bg-brand-gradient h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SkillBar({ skill, score, count }: { skill: string; score: number; count?: number }) {
  const bar = scoreTone(score) === "good" ? "bg-good" : scoreTone(score) === "warn" ? "bg-warn" : "bg-bad";
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm"><span>{skill}{count ? <span className="text-muted"> · {count} Q</span> : null}</span><span className="tabular-nums text-muted">{formatScore(score)}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line"><div className={`h-full ${bar}`} style={{ width: `${score}%` }} /></div>
    </div>
  );
}
