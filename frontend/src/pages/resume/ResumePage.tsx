import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText, RefreshCw, Star, Trash2 } from "lucide-react";
import { Card, PageHeader } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { EmptyState, ErrorMessage, Notice, Spinner } from "../../components/common/Feedback";
import { ResumeUpload, validateResumeFile } from "../../components/resume/ResumeUpload";
import { useApi } from "../../hooks/useApi";
import { resumeService } from "../../services";
import { getErrorMessage } from "../../services/api";
import { formatBytes, formatDate } from "../../utils";
import type { Resume } from "../../types";

export function ResumePage() {
  const { data, error, loading, reload } = useApi(() => resumeService.list(), []);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Resume | null>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const [replaceId, setReplaceId] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true); setActionError(null); setNotice(null);
    try { await fn(); await reload(); if (done) setNotice(done); } catch (e) { setActionError(getErrorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Resume" subtitle="Upload a resume to personalise your interview questions. We extract your skills and projects; you review and correct them." />
      {actionError && <div className="mb-4"><ErrorMessage message={actionError} /></div>}
      {notice && <div className="mb-4"><Notice tone="success">{notice}</Notice></div>}

      <ResumeUpload disabled={busy} onFile={(f) => void run(() => resumeService.upload(f), "Resume uploaded. Review the extracted details before using it.")} />

      <h2 className="mb-3 mt-8 text-base font-semibold">Your resumes</h2>
      {loading ? <Spinner /> : error ? <ErrorMessage message={error} onRetry={() => void reload()} /> :
        !data?.length ? <EmptyState title="No resumes yet" text="Upload a PDF or DOCX to get questions based on your own projects and skills." /> : (
          <div className="space-y-3">
            {data.map((r) => (
              <Card key={r.id}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="h-8 w-8 shrink-0 text-brand-600" aria-hidden />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{r.file_name} {r.is_primary && <span className="ml-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">Primary</span>}</p>
                      <p className="text-xs text-muted">{r.file_type.toUpperCase()} · {formatBytes(r.file_size)} · uploaded {formatDate(r.created_at)}</p>
                      <p className="mt-1 text-sm text-muted">{r.skills.length + r.programming_languages.length} skills found · {r.projects.length} projects</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link to={`/resumes/${r.id}`}><Button variant="secondary" size="sm">Review details</Button></Link>
                    {!r.is_primary && <Button variant="ghost" size="sm" icon={<Star className="h-4 w-4" />} disabled={busy} onClick={() => void run(() => resumeService.update(r.id, { is_primary: true }), "Primary resume updated.")}>Make primary</Button>}
                    <Button variant="ghost" size="sm" icon={<Download className="h-4 w-4" />} disabled={busy} onClick={() => void run(() => resumeService.download(r))}>Download</Button>
                    <Button variant="ghost" size="sm" icon={<RefreshCw className="h-4 w-4" />} disabled={busy} onClick={() => { setReplaceId(r.id); replaceInput.current?.click(); }}>Replace</Button>
                    <Button variant="ghost" size="sm" icon={<Trash2 className="h-4 w-4" />} disabled={busy} onClick={() => setToDelete(r)}>Delete</Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

      <input ref={replaceInput} type="file" hidden aria-label="Replacement resume file" accept=".pdf,.docx" onChange={(e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f || !replaceId) return;
        const problem = validateResumeFile(f);
        if (problem) { setActionError(problem); return; }
        void run(() => resumeService.replace(replaceId, f), "Resume replaced. Review the new extracted details.");
      }} />

      <ConfirmDialog open={!!toDelete} danger title="Delete this resume?" confirmLabel="Delete resume" loading={busy}
        onCancel={() => setToDelete(null)}
        onConfirm={() => { const r = toDelete; if (r) void run(() => resumeService.remove(r.id), "Resume deleted.").then(() => setToDelete(null)); }}>
        <strong>{toDelete?.file_name}</strong> and its extracted details will be permanently removed. Past interviews are kept.
      </ConfirmDialog>
    </>
  );
}
