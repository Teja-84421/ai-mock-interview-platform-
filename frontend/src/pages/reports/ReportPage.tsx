import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Card, Stat } from "../../components/common/Card";
import { ScoreRing } from "../../components/common/ScoreRing";
import { ErrorMessage, Notice, Spinner } from "../../components/common/Feedback";
import { ScoreBadge } from "../../components/common/Badges";
import { CriteriaRadarChart, ScoreDistributionChart, SkillBarChart } from "../../components/charts/Charts";
import { useApi } from "../../hooks/useApi";
import { reportService } from "../../services";
import { CRITERIA_LABELS, CRITERIA_WEIGHTS } from "../../constants";
import { formatDate, formatScore, gradeLabel } from "../../utils";
import type { ReportQuestion } from "../../types";

function BulletList({ title, items, tone }: { title: string; items: string[]; tone?: string }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className={`mb-1 text-sm font-semibold ${tone ?? ""}`}>{title}</h4>
      <ul className="list-disc space-y-1 pl-5 text-sm">{items.map((s) => <li key={s}>{s}</li>)}</ul>
    </div>
  );
}

export function QuestionReview({ q }: { q: ReportQuestion }) {
  const [open, setOpen] = useState(false);
  const e = q.evaluation;
  return (
    <div className="rounded-md border border-line">
      <button aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-3 p-4 text-left">
        <span><span className="text-xs text-muted">Q{q.position} · {q.topic}</span><span className="block font-medium">{q.question_text}</span></span>
        <span className="flex shrink-0 items-center gap-2"><ScoreBadge score={e?.overall_score} />{open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
      </button>
      {open && (
        <div className="space-y-4 border-t border-line p-4">
          <div><h4 className="mb-1 text-sm font-semibold">Your answer</h4><p className="whitespace-pre-wrap rounded-md bg-canvas p-3 text-sm">{q.answer_text.trim() || "No answer submitted."}</p></div>
          {e && !e.is_blank && (
            <>
              <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
                {Object.entries(CRITERIA_LABELS).map(([k, label]) => (
                  <div key={k} className="rounded-md bg-canvas p-2"><p className="text-xs text-muted">{label} ({CRITERIA_WEIGHTS[k]}%)</p><p className="font-semibold tabular-nums">{formatScore(e[k as keyof typeof e] as number)}</p></div>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <BulletList title="Strengths" items={e.strengths} tone="text-good" />
                <BulletList title="Weaknesses" items={e.weaknesses} tone="text-bad" />
                <BulletList title="Missing concepts" items={e.missing_concepts} />
                <BulletList title="Study next" items={e.study_topics} />
              </div>
              {e.deduction_explanation && <div><h4 className="mb-1 text-sm font-semibold">Why points were deducted</h4><p className="text-sm">{e.deduction_explanation}</p></div>}
              {e.improved_answer && <div><h4 className="mb-1 text-sm font-semibold">Suggested improved answer</h4><p className="whitespace-pre-wrap rounded-md bg-brand-50 p-3 text-sm">{e.improved_answer}</p></div>}
            </>
          )}
          {q.expected_concepts.length > 0 && <BulletList title="Key concepts a strong answer covers" items={q.expected_concepts} />}
        </div>
      )}
    </div>
  );
}

export function ReportPage() {
  const { id = "" } = useParams();
  const { data, error, loading, reload } = useApi(() => reportService.get(id), [id]);
  if (loading) return <Spinner label="Loading report…" />;
  if (error || !data) return <ErrorMessage message={error ?? "Report not found."} onRetry={() => void reload()} />;
  const { report: r, interview: i } = data;
  return (
    <>
      <section className="bg-brand-gradient reveal relative overflow-hidden rounded-card p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/10" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="rounded-full bg-surface p-2.5 text-ink shadow-lg"><ScoreRing value={r.overall_score} size={132} label="Overall score" /></div>
          <div className="min-w-0 flex-1">
            <Link to="/history" className="text-sm text-white/80 hover:underline">← Back to history</Link>
            <h1 className="mt-1 text-3xl font-bold">{i.title}</h1>
            <p className="mt-1 text-sm text-white/80">Completed {formatDate(i.completed_at)} · {i.question_count} questions</p>
            <p className="mt-3 text-lg font-semibold" style={{ fontFamily: "var(--font-display)" }}>{gradeLabel(r.overall_score).label}</p>
            <p className="max-w-lg text-sm text-white/85">{gradeLabel(r.overall_score).message}</p>
          </div>
        </div>
      </section>
      <div className="mt-4"><Notice>{data.disclaimer}</Notice></div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat index={1} label="Average answer score" value={formatScore(r.average_answer_score)} hint="Answered questions only" />
        <Stat index={2} tone="accent" label="Answered" value={`${r.answered_count}/${r.total_questions}`} hint="Unanswered count as 0" />
        <Stat index={3} tone="good" label="Strong / weak" value={`${r.strong_count} / ${r.weak_count}`} hint="70+ and below 50" />
      </div>

      {r.summary && <Card title="Summary" className="mt-6"><p className="text-sm leading-relaxed">{r.summary}</p></Card>}
      {!r.ai_summary_generated && <div className="mt-4"><Notice tone="warn">The written summary could not be generated this time, so feedback below is combined from individual answer evaluations.</Notice></div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Skill-wise performance">{data.skills.length ? <SkillBarChart data={data.skills} /> : <p className="text-sm text-muted">No skill data.</p>}</Card>
        <Card title="Evaluation criteria"><CriteriaRadarChart scores={r.criteria_scores} /></Card>
        <Card title="Score distribution"><ScoreDistributionChart data={r.score_distribution} /></Card>
        <Card title="Feedback">
          <div className="space-y-4">
            <BulletList title="Strengths" items={r.strengths} tone="text-good" />
            <BulletList title="Weaknesses" items={r.weaknesses} tone="text-bad" />
            <BulletList title="Areas requiring improvement" items={r.areas_to_improve} />
            <BulletList title="Recommended learning topics" items={r.study_topics} />
          </div>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Question-by-question review</h2>
      <div className="space-y-3">{data.questions.map((q) => <QuestionReview key={q.question_id} q={q} />)}</div>
    </>
  );
}
