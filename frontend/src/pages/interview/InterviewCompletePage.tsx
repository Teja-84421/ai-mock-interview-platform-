import { Link, useParams } from "react-router-dom";
import { Card, Stat } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { ErrorMessage, Spinner } from "../../components/common/Feedback";
import { ScoreRing } from "../../components/common/ScoreRing";
import { useApi } from "../../hooks/useApi";
import { reportService } from "../../services";
import { gradeLabel } from "../../utils";
import { CheckCircle2, ClipboardCheck, ThumbsUp } from "lucide-react";

export function InterviewCompletePage() {
  const { id = "" } = useParams();
  const { data, error, loading, reload } = useApi(() => reportService.get(id), [id]);
  if (loading) return <Spinner label="Preparing your results…" />;
  if (error || !data) return <ErrorMessage message={error ?? "Report not found."} onRetry={() => void reload()} />;
  const r = data.report;
  const grade = gradeLabel(r.overall_score);
  return (
    <div className="mx-auto max-w-2xl text-center">
      <div className="bg-brand-gradient reveal relative overflow-hidden rounded-card p-8 text-white">
        <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/10" aria-hidden />
        <div className="pointer-events-none absolute -bottom-12 -right-8 h-48 w-48 rounded-full bg-white/10" aria-hidden />
        <CheckCircle2 className="relative mx-auto h-10 w-10" aria-hidden />
        <h1 className="relative mt-2 text-3xl font-bold">Interview complete</h1>
        <p className="relative mt-1 text-white/80">{data.interview.title}</p>
        <div className="relative mx-auto mt-6 w-fit rounded-full bg-surface p-3 text-ink shadow-lg"><ScoreRing value={r.overall_score} size={150} label="Overall score" /></div>
        <p className="relative mt-4 text-xl font-semibold" style={{ fontFamily: "var(--font-display)" }}>{grade.label}</p>
        <p className="relative mx-auto mt-1 max-w-md text-sm text-white/85">{grade.message}</p>
      </div>
      <div className="mt-6 grid gap-4 text-left sm:grid-cols-2">
        <Stat index={1} label="Answered" value={`${r.answered_count}/${r.total_questions}`} icon={<ClipboardCheck className="h-4 w-4" />} />
        <Stat index={2} tone="good" label="Strong answers" value={r.strong_count} hint="70 or above" icon={<ThumbsUp className="h-4 w-4" />} />
      </div>
      {r.summary && <Card className="mt-6 text-left"><p className="text-sm leading-relaxed">{r.summary}</p></Card>}
      <p className="mt-4 text-xs text-muted">{data.disclaimer}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to={`/reports/${id}`}><Button>View detailed report</Button></Link>
        <Link to="/interviews/new"><Button variant="secondary">Practise again</Button></Link>
        <Link to="/"><Button variant="ghost">Dashboard</Button></Link>
      </div>
    </div>
  );
}
