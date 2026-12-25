import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Clock, Flag } from "lucide-react";
import { Card } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { ErrorMessage, Notice, Spinner } from "../../components/common/Feedback";
import { LoadingScreen } from "../../components/common/LoadingScreen";
import { ProgressBar } from "../../components/common/Badges";
import { VoicePanel } from "../../components/interview/VoicePanel";
import { useApi } from "../../hooks/useApi";
import { interviewService } from "../../services";
import { getErrorMessage } from "../../services/api";
import type { Interview } from "../../types";

type SaveState = "idle" | "saving" | "saved" | "error";
const MAX_CHARS = 6000;
const AUTOSAVE_MS = 1500;

function useCountdown(totalMinutes: number, startedAt: string | null) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const end = (startedAt ? new Date(startedAt).getTime() : Date.now()) + totalMinutes * 60_000;
    const tick = () => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [totalMinutes, startedAt]);
  return left;
}
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function InterviewRoomPage() {
  const { id = "" } = useParams();
  const { data, error, loading, reload } = useApi(() => interviewService.get(id), [id]);
  if (loading) return <Spinner label="Loading your interview…" />;
  if (error || !data) return <ErrorMessage message={error ?? "Interview not found."} onRetry={() => void reload()} />;
  if (data.status === "completed") return <Navigate to={`/reports/${id}`} replace />;
  if (data.status === "abandoned") return (
    <Notice tone="warn">This interview was abandoned and can no longer be continued. <Link to="/interviews/new" className="font-medium underline">Start a new one</Link>.</Notice>
  );
  return <Room interview={data} />;
}

function Room({ interview }: { interview: Interview }) {
  const navigate = useNavigate();
  const questions = interview.questions ?? [];
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(interview.answers ?? {});
  const answersRef = useRef<Record<string, string>>({ ...(interview.answers ?? {}) });
  const saved = useRef<Record<string, string>>({ ...(interview.answers ?? {}) });
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [startedAt, setStartedAt] = useState<string | null>(interview.started_at);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const q = questions[index];
  const text = q ? answers[q.id] ?? "" : "";
  const left = useCountdown(interview.duration_minutes, startedAt);
  const answeredCount = questions.filter((x) => (answers[x.id] ?? "").trim()).length;
  const dirty = (qid: string) => (answers[qid] ?? "") !== (saved.current[qid] ?? "");
  const anyDirty = questions.some((x) => dirty(x.id));

  useEffect(() => {
    if (interview.status === "not_started") void interviewService.start(interview.id).then((i) => setStartedAt(i.started_at)).catch(() => undefined);
  }, [interview.id, interview.status]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (anyDirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  });

  const save = useCallback(async (qid: string, value: string) => {
    setSaveState("saving");
    try {
      await interviewService.saveAnswer(interview.id, qid, value);
      saved.current[qid] = value;
      setSaveState("saved");
      return true;
    } catch (e) {
      setSaveState("error");
      setError(getErrorMessage(e));
      return false;
    }
  }, [interview.id]);

  const setAnswer = (qid: string, value: string) => {
    answersRef.current = { ...answersRef.current, [qid]: value };
    setAnswers(answersRef.current);
    setSaveState("idle");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(qid, value), AUTOSAVE_MS);
  };
  const onChange = (value: string) => { if (q) setAnswer(q.id, value); };

  /** Append dictated text to the current answer, starting sentences with a capital letter. */
  const appendTranscript = (qid: string, chunk: string) => {
    const current = (answersRef.current[qid] ?? "").trimEnd();
    const text = !current || /[.!?]$/.test(current) ? chunk.charAt(0).toUpperCase() + chunk.slice(1) : chunk;
    setAnswer(qid, `${current}${current ? " " : ""}${text}`.slice(0, MAX_CHARS));
  };

  const flush = async () => {
    if (timer.current) clearTimeout(timer.current);
    for (const x of questions) if (dirty(x.id)) { if (!(await save(x.id, answers[x.id] ?? ""))) return false; }
    return true;
  };

  const go = async (to: number) => {
    if (to < 0 || to >= questions.length) return;
    setError(null);
    if (await flush()) setIndex(to);
  };

  const finish = async () => {
    setError(null);
    setConfirmFinish(false);
    if (!(await flush())) return;
    setEvaluating(true);
    try {
      await interviewService.complete(interview.id);
      navigate(`/interviews/${interview.id}/complete`, { replace: true });
    } catch (e) {
      setEvaluating(false);
      setError(getErrorMessage(e));
    }
  };

  const abandon = async () => {
    try { await interviewService.abandon(interview.id); navigate("/history", { replace: true }); } catch (e) { setError(getErrorMessage(e)); setConfirmLeave(false); }
  };

  if (evaluating) return <LoadingScreen title="Reviewing your answers" subtitle="Scoring each answer against the rubric and building your report." />;
  if (!q) return <ErrorMessage message="This interview has no questions." />;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">{interview.title}</h1>
          <p className="text-sm text-muted">Question {index + 1} of {questions.length} · {answeredCount} answered</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {left !== null && <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 tabular-nums ${left === 0 ? "border-warn/40 bg-warn-bg text-warn" : "border-line bg-surface"}`}><Clock className="h-4 w-4" aria-hidden /> {left === 0 ? "Suggested time is up" : mmss(left)}</span>}
          <Button variant="ghost" size="sm" onClick={() => setConfirmLeave(true)}>End without scoring</Button>
        </div>
      </div>
      <ProgressBar value={((index + 1) / questions.length) * 100} label="Interview progress" />
      {error && <div className="mt-4"><ErrorMessage message={error} /></div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_14rem]">
        <Card className="reveal relative overflow-hidden">
          <div className="bg-brand-gradient absolute inset-x-0 top-0 h-1.5" aria-hidden />
          <div className="mb-3 mt-1 flex items-center gap-2">
            <span className="bg-brand-gradient grid h-8 min-w-8 place-items-center rounded-lg px-2 text-sm font-bold text-white" aria-hidden>{index + 1}</span>
            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">{q.topic}</span>
          </div>
          <h2 className="text-2xl font-semibold leading-snug">{q.question_text}</h2>
          {interview.answer_mode === "voice" && (
            <div className="mt-5"><VoicePanel key={q.id} questionText={q.question_text} onTranscript={(chunk) => appendTranscript(q.id, chunk)} /></div>
          )}
          <label htmlFor="answer" className="mb-1.5 mt-6 block text-sm font-medium">Your answer</label>
          <textarea id="answer" value={text} maxLength={MAX_CHARS} rows={11} onChange={(e) => onChange(e.target.value)}
            placeholder="Type your answer as you would say it in an interview. Explain your reasoning and give an example where it helps."
            className="w-full rounded-xl border border-line p-4 text-base leading-relaxed focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20" />
          <div className="mt-1 flex justify-between text-xs text-muted" aria-live="polite">
            <span>{saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : saveState === "error" ? "Not saved" : dirty(q.id) ? "Unsaved changes" : ""}</span>
            <span>{text.trim() ? text.trim().split(/\s+/).length : 0} words · {text.length}/{MAX_CHARS}</span>
          </div>
          <p className="mt-3 rounded-lg bg-accent-bg px-3 py-2 text-xs text-accent">Tip: explain your reasoning first, then give a short real example.</p>
          <div className="mt-5 flex flex-wrap justify-between gap-2">
            <Button variant="secondary" icon={<ChevronLeft className="h-4 w-4" />} disabled={index === 0} onClick={() => void go(index - 1)}>Previous</Button>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => void save(q.id, text)} disabled={!dirty(q.id)}>Save answer</Button>
              {index < questions.length - 1
                ? <Button onClick={() => void go(index + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
                : <Button icon={<Flag className="h-4 w-4" />} onClick={() => setConfirmFinish(true)}>Finish interview</Button>}
            </div>
          </div>
        </Card>

        <Card title="Questions" className="h-fit">
          <div className="grid grid-cols-5 gap-2 lg:grid-cols-4">
            {questions.map((x, i) => {
              const done = (answers[x.id] ?? "").trim().length > 0;
              return (
                <button key={x.id} aria-label={`Question ${i + 1}${done ? ", answered" : ""}`} aria-current={i === index} onClick={() => void go(i)}
                  className={`aspect-square rounded-md border text-sm font-medium ${i === index ? "border-brand-600 bg-brand-600 text-white" : done ? "border-brand-100 bg-brand-50 text-brand-700" : "border-line hover:bg-canvas"}`}>{i + 1}</button>
              );
            })}
          </div>
          <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={() => setConfirmFinish(true)}>Finish early</Button>
        </Card>
      </div>

      <ConfirmDialog open={confirmFinish} title="Finish this interview?" confirmLabel="Finish and get my report" onCancel={() => setConfirmFinish(false)} onConfirm={() => void finish()}>
        {answeredCount < questions.length
          ? <>You have answered {answeredCount} of {questions.length} questions. Unanswered questions will score 0. </>
          : <>You have answered all {questions.length} questions. </>}
        You will not be able to edit your answers afterwards.
      </ConfirmDialog>
      <ConfirmDialog open={confirmLeave} danger title="End without scoring?" confirmLabel="End interview" onCancel={() => setConfirmLeave(false)} onConfirm={() => void abandon()}>
        This marks the interview as abandoned. It will not be evaluated and cannot be resumed.
      </ConfirmDialog>
    </div>
  );
}
