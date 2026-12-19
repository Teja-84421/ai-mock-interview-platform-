import { Link, useSearchParams } from "react-router-dom";
import { Card, PageHeader } from "../../components/common/Card";
import { ErrorMessage, Spinner } from "../../components/common/Feedback";
import { useApi } from "../../hooks/useApi";
import { reportService } from "../../services";
import { formatDate, formatScore } from "../../utils";

export function ComparePage() {
  const [params] = useSearchParams();
  const a = params.get("a") ?? "", b = params.get("b") ?? "";
  const { data, error, loading, reload } = useApi(() => reportService.compare(a, b), [a, b]);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorMessage message={error ?? "Could not compare these interviews."} onRetry={() => void reload()} />;
  const delta = (d: number | null) => d === null ? "–" : `${d > 0 ? "+" : ""}${d}`;
  const tone = (d: number | null) => d === null || d === 0 ? "text-muted" : d > 0 ? "text-good" : "text-bad";
  return (
    <>
      <PageHeader title="Compare interviews" action={<Link to="/history" className="text-sm text-brand-700 hover:underline">Back to history</Link>} />
      <div className="grid gap-4 sm:grid-cols-2">
        {([data.a, data.b] as const).map((x, idx) => (
          <Card key={idx} title={idx === 0 ? "Earlier / first" : "Second"}>
            <p className="font-medium">{x.interview.title}</p>
            <p className="text-xs text-muted">{formatDate(x.interview.completed_at)}</p>
            <p className="mt-3 text-3xl font-semibold tabular-nums">{formatScore(x.report.overall_score)}</p>
            <p className="text-sm text-muted">{x.report.answered_count} answered · {x.report.strong_count} strong · {x.report.weak_count} weak</p>
          </Card>
        ))}
      </div>
      <p className="mt-4 text-sm">Overall change: <strong className={tone(data.overall_delta)}>{delta(data.overall_delta)}</strong> points (second minus first)</p>
      <Card title="Skill comparison" className="mt-4">
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="text-xs text-muted"><tr><th className="py-2 font-medium">Skill</th><th className="py-2 font-medium">First</th><th className="py-2 font-medium">Second</th><th className="py-2 font-medium">Change</th></tr></thead>
          <tbody className="divide-y divide-line">{data.skill_comparison.map((s) => (
            <tr key={s.skill}><td className="py-2">{s.skill}</td><td className="py-2 tabular-nums">{formatScore(s.a)}</td><td className="py-2 tabular-nums">{formatScore(s.b)}</td><td className={`py-2 tabular-nums ${tone(s.delta)}`}>{delta(s.delta)}</td></tr>
          ))}</tbody>
        </table></div>
      </Card>
    </>
  );
}
