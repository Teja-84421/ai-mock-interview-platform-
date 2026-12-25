import { useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { Card, PageHeader } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { EmptyState, ErrorMessage, Spinner } from "../../components/common/Feedback";
import { useApi } from "../../hooks/useApi";
import { recommendationService } from "../../services";
import { getErrorMessage } from "../../services/api";
import type { Recommendation } from "../../types";

export function RecommendationsPage() {
  const { data, error, loading, reload, setData } = useApi(() => recommendationService.list(), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const replace = (r: Recommendation) => setData((d) => d && d.map((x) => (x.id === r.id ? r : x)));
  const act = async (key: string, fn: () => Promise<void>) => {
    setBusy(key); setActionError(null);
    try { await fn(); } catch (e) { setActionError(getErrorMessage(e)); } finally { setBusy(null); }
  };

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorMessage message={error ?? "Could not load recommendations."} onRetry={() => void reload()} />;
  const active = data.filter((r) => r.status === "active");
  const others = data.filter((r) => r.status !== "active");

  const card = (r: Recommendation) => (
    <Card key={r.id} className={`reveal border-l-4 ${r.status === "active" ? "!border-l-accent" : r.status === "improved" ? "!border-l-good" : "!border-l-line"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold">{r.status === "active" && <span className="mr-2 text-sm text-muted">#{r.priority}</span>}{r.topic}</h3>
          <p className="text-sm text-muted">{r.reason}</p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${r.status === "improved" ? "bg-good-bg text-good" : r.status === "dismissed" ? "bg-canvas text-muted" : "bg-warn-bg text-warn"}`}>
          {r.status === "improved" ? "Improving" : r.status === "dismissed" ? "Dismissed" : "Needs work"}
        </span>
      </div>
      {r.subtopics.length > 0 && <div className="mt-4"><h4 className="mb-1 text-sm font-semibold">Study in this order</h4><ol className="list-decimal space-y-0.5 pl-5 text-sm">{r.subtopics.map((s) => <li key={s}>{s}</li>)}</ol></div>}
      {r.missing_concepts.length > 0 && <div className="mt-4"><h4 className="mb-1 text-sm font-semibold">Concepts you keep missing</h4><p className="text-sm">{r.missing_concepts.join(", ")}</p></div>}
      {r.practice_questions.length > 0 && <div className="mt-4"><h4 className="mb-1 text-sm font-semibold">Practice questions</h4><ul className="list-disc space-y-0.5 pl-5 text-sm">{r.practice_questions.map((s) => <li key={s}>{s}</li>)}</ul></div>}
      <div className="mt-4 flex flex-wrap gap-2">
        {r.status === "active" && <Button variant="secondary" size="sm" loading={busy === `p${r.id}`} onClick={() => void act(`p${r.id}`, async () => replace(await recommendationService.practice(r.id)))}>{r.practice_questions.length ? "Generate new practice questions" : "Generate practice questions"}</Button>}
        {r.status !== "improved" && <Button variant="ghost" size="sm" loading={busy === `s${r.id}`} onClick={() => void act(`s${r.id}`, async () => replace(await recommendationService.setStatus(r.id, r.status === "active" ? "dismissed" : "active")))}>{r.status === "active" ? "Dismiss" : "Restore"}</Button>}
      </div>
    </Card>
  );

  return (
    <>
      <PageHeader title="Recommendations" subtitle="Topics where your interview answers repeatedly lost points, ranked by priority."
        action={<Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} loading={busy === "refresh"} onClick={() => void act("refresh", async () => setData(await recommendationService.refresh()))}>Refresh</Button>} />
      {actionError && <div className="mb-4"><ErrorMessage message={actionError} /></div>}
      {!data.length ? <EmptyState title="No weak topics found" text="Recommendations come from your completed interviews. Finish one and any topic scoring below 60 will show up here." action={<Link to="/interviews/new"><Button>Start interview</Button></Link>} /> : (
        <div className="space-y-4">
          {active.map(card)}
          {others.length > 0 && <h2 className="pt-4 text-base font-semibold text-muted">Improved or dismissed</h2>}
          {others.map(card)}
        </div>
      )}
    </>
  );
}
