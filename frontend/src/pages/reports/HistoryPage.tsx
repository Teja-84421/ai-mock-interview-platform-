import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Card, PageHeader } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { EmptyState, ErrorMessage, Spinner } from "../../components/common/Feedback";
import { Pagination } from "../../components/common/Pagination";
import { ScoreBadge, StatusBadge } from "../../components/common/Badges";
import { useApi } from "../../hooks/useApi";
import { interviewService } from "../../services";
import { getErrorMessage } from "../../services/api";
import { DIFFICULTY_LABELS, STATUS_LABELS, TYPE_LABELS } from "../../constants";
import { formatDate } from "../../utils";
import type { Interview, InterviewStatus } from "../../types";

export function HistoryPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<InterviewStatus | "">("");
  const [type, setType] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [toDelete, setToDelete] = useState<Interview | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => { const t = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 350); return () => clearTimeout(t); }, [q]);
  const { data, error, loading, reload } = useApi(
    () => interviewService.list({ page, q: query, status, interview_type: type }), [page, query, status, type]);

  const toggle = (id: string) => setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id].slice(-2));

  return (
    <>
      <PageHeader title="Interview history" subtitle="Review past interviews, open reports and compare two completed interviews." />
      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" aria-hidden />
            <input aria-label="Search interviews" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title or role"
              className="w-full rounded-md border border-line py-2 pl-9 pr-3 text-sm" />
          </div>
          <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value as InterviewStatus | ""); setPage(1); }} className="rounded-md border border-line px-3 py-2 text-sm">
            <option value="">All statuses</option>{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select aria-label="Filter by type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className="rounded-md border border-line px-3 py-2 text-sm">
            <option value="">All types</option>{Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <Button variant="secondary" disabled={selected.length !== 2} onClick={() => navigate(`/reports/compare?a=${selected[0]}&b=${selected[1]}`)}>Compare selected</Button>
        </div>
      </Card>
      {actionError && <div className="mb-4"><ErrorMessage message={actionError} /></div>}
      {loading ? <Spinner /> : error ? <ErrorMessage message={error} onRetry={() => void reload()} /> :
        !data?.items.length ? <EmptyState title="No interviews found" text={query || status || type ? "Try changing your filters." : "Your interviews will appear here once you start one."} action={<Link to="/interviews/new"><Button>Start interview</Button></Link>} /> : (
          <>
            <div className="overflow-x-auto rounded-card border border-line bg-surface">
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="border-b border-line text-xs text-muted">
                  <tr><th className="p-3"><span className="sr-only">Select</span></th><th className="p-3 font-medium">Interview</th><th className="p-3 font-medium">Type</th><th className="p-3 font-medium">Level</th><th className="p-3 font-medium">Date</th><th className="p-3 font-medium">Status</th><th className="p-3 font-medium">Score</th><th className="p-3"><span className="sr-only">Actions</span></th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.items.map((i) => (
                    <tr key={i.id}>
                      <td className="p-3">{i.status === "completed" && <input type="checkbox" aria-label={`Select ${i.title} for comparison`} checked={selected.includes(i.id)} onChange={() => toggle(i.id)} />}</td>
                      <td className="p-3"><p className="font-medium">{i.title}</p><p className="text-xs text-muted">{i.question_count} questions</p></td>
                      <td className="p-3">{TYPE_LABELS[i.interview_type]}</td>
                      <td className="p-3">{DIFFICULTY_LABELS[i.difficulty]}</td>
                      <td className="p-3 whitespace-nowrap">{formatDate(i.created_at)}</td>
                      <td className="p-3"><StatusBadge status={i.status} /></td>
                      <td className="p-3"><ScoreBadge score={i.overall_score} /></td>
                      <td className="p-3 whitespace-nowrap text-right">
                        {i.status === "completed" && <Link className="mr-3 text-brand-700 hover:underline" to={`/reports/${i.id}`}>Report</Link>}
                        {(i.status === "in_progress" || i.status === "not_started") && <Link className="mr-3 text-brand-700 hover:underline" to={`/interviews/${i.id}`}>Continue</Link>}
                        <button className="text-bad hover:underline" onClick={() => setToDelete(i)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} totalPages={data.total_pages} onChange={setPage} />
          </>
        )}
      <ConfirmDialog open={!!toDelete} danger title="Delete this interview?" confirmLabel="Delete" onCancel={() => setToDelete(null)}
        onConfirm={() => { const t = toDelete; if (!t) return; interviewService.remove(t.id).then(() => { setToDelete(null); setSelected((s) => s.filter((x) => x !== t.id)); void reload(); }).catch((e) => { setActionError(getErrorMessage(e)); setToDelete(null); }); }}>
        <strong>{toDelete?.title}</strong>, its answers and its report will be permanently deleted.
      </ConfirmDialog>
    </>
  );
}
