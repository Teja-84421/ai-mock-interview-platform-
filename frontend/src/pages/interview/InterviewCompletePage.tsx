import { Link, useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { Card, Stat } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { ErrorMessage, Spinner } from "../../components/common/Feedback";
import { useApi } from "../../hooks/useApi";
import { reportService } from "../../services";
import { formatScore } from "../../utils";

export function InterviewCompletePage() {
  const { id = "" } = useParams();
  const { data, error, loading, reload } = useApi(() => reportService.get(id), [id]);
  if (loading) return <Spinner label="Preparing your results…" />;
  if (error || !data) return <ErrorMessage message={error ?? "Report not found."} onRetry={() => void reload()} />;
  const r = data.report;
  return (
    <div className="mx-auto max-w-2xl text-center">
      <CheckCircle2 className="mx-auto h-12 w-12 text-good" aria-hidden />
      <h1 className="mt-3 text-2xl font-semibold">Interview complete</h1>
      <p className="mt-1 text-muted">{data.interview.title}</p>
      <div className="mt-6 grid gap-4 text-left sm:grid-cols-3">
        <Stat label="Overall score" value={formatScore(r.overall_score)} hint="out of 100" />
        <Stat label="Answered" value={`${r.answered_count}/${r.total_questions}`} />
        <Stat label="Strong answers" value={r.strong_count} hint="70 or above" />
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
