import { Link } from "react-router-dom";
import { Card, PageHeader } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { EmptyState, ErrorMessage, Spinner } from "../../components/common/Feedback";
import { ScoreBadge } from "../../components/common/Badges";
import { ProgressLineChart } from "../../components/charts/Charts";
import { useApi } from "../../hooks/useApi";
import { reportService } from "../../services";
import { TYPE_LABELS } from "../../constants";
import { formatDate } from "../../utils";

export function ReportsPage() {
  const { data, error, loading, reload } = useApi(() => reportService.list(1, 50), []);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorMessage message={error ?? "Could not load reports."} onRetry={() => void reload()} />;
  const points = [...data.items].reverse().map((r) => ({ date: r.created_at, score: r.overall_score, title: r.interview?.title ?? "Interview" }));
  return (
    <>
      <PageHeader title="Performance reports" subtitle="Every completed interview has a detailed report with scores, feedback and study topics." />
      {!data.items.length ? <EmptyState title="No reports yet" text="Finish an interview to generate your first report." action={<Link to="/interviews/new"><Button>Start interview</Button></Link>} /> : (
        <>
          <Card title="Progress across interviews" className="mb-6">
            {points.length > 1 ? <ProgressLineChart points={points} /> : <p className="py-6 text-sm text-muted">Complete another interview to see a trend.</p>}
          </Card>
          <div className="grid gap-4 sm:grid-cols-2">
            {data.items.map((r) => (
              <Link key={r.id} to={`/reports/${r.interview_id}`} className="rounded-card border border-line bg-surface p-5 hover:border-brand-600">
                <div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{r.interview?.title ?? "Interview"}</h2><ScoreBadge score={r.overall_score} /></div>
                <p className="mt-1 text-xs text-muted">{r.interview ? TYPE_LABELS[r.interview.interview_type] : ""} · {formatDate(r.created_at)}</p>
                <p className="mt-3 text-sm text-muted">{r.answered_count}/{r.total_questions} answered · {r.strong_count} strong · {r.weak_count} weak</p>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
