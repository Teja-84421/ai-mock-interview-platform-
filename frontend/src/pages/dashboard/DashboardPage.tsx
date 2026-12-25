import { Link } from "react-router-dom";
import { BarChart3, FileText, Lightbulb, PlayCircle, Target, Trophy } from "lucide-react";
import { Card, Stat } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { EmptyState, ErrorMessage, Spinner } from "../../components/common/Feedback";
import { ScoreBadge, SkillBar, StatusBadge } from "../../components/common/Badges";
import { ProgressLineChart } from "../../components/charts/Charts";
import { useApi } from "../../hooks/useApi";
import { reportService } from "../../services";
import { useAuth } from "../../contexts/AuthContext";
import { formatDate, formatScore } from "../../utils";
import { TYPE_LABELS } from "../../constants";

const QUICK = [
  { to: "/resumes", icon: FileText, title: "Upload resume", text: "Get questions from your own projects" },
  { to: "/interviews/new", icon: PlayCircle, title: "New interview", text: "Pick a role and start practising" },
  { to: "/recommendations", icon: Lightbulb, title: "Study plan", text: "Work on your weakest topics" },
];

export function DashboardPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi(() => reportService.dashboard(), []);
  const name = (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0];

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorMessage message={error ?? "Could not load the dashboard."} onRetry={() => void reload()} />;

  const first = data.total_completed === 0;
  const start = <Link to="/interviews/new"><Button icon={<PlayCircle className="h-4 w-4" />}>Start interview</Button></Link>;
  return (
    <>
      <section className="bg-brand-gradient reveal relative mb-6 overflow-hidden rounded-card p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10" aria-hidden />
        <div className="pointer-events-none absolute -bottom-20 right-24 h-48 w-48 rounded-full bg-white/10" aria-hidden />
        <div className="relative max-w-xl">
          <h1 className="text-3xl font-bold sm:text-4xl">{name ? `Hello, ${name}` : "Welcome back"}</h1>
          <p className="mt-2 text-white/85">
            {first ? "Ready for your first mock interview? It takes about 15 minutes and you will get a full report." : "Every practice round makes the real interview easier. Pick up where you left off."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/interviews/new"><Button variant="light" icon={<PlayCircle className="h-4 w-4" />}>Start interview</Button></Link>
            {data.in_progress.length > 0 && (
              <Link to={`/interviews/${data.in_progress[0].id}`}>
                <Button variant="ghost" className="!text-white hover:!bg-white/15">Continue: {data.in_progress[0].title}</Button>
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat index={1} label="Interviews completed" value={data.total_completed} icon={<Target className="h-4 w-4" />} />
        <Stat index={2} tone="accent" label="Average score" value={formatScore(data.average_score)} icon={<BarChart3 className="h-4 w-4" />} hint={data.average_score === null ? "Complete an interview to see this" : "out of 100"} />
        <Stat index={3} tone="good" label="Highest score" value={formatScore(data.highest_score)} icon={<Trophy className="h-4 w-4" />} hint={data.highest_score === null ? undefined : "out of 100"} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {QUICK.map(({ to, icon: Icon, title, text }, i) => (
          <Link key={to} to={to} className="lift reveal card-shadow flex items-center gap-3 rounded-card border border-line bg-surface p-4" style={{ "--i": i + 4 } as React.CSSProperties}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon className="h-5 w-5" aria-hidden /></span>
            <span><span className="block text-sm font-semibold">{title}</span><span className="block text-xs text-muted">{text}</span></span>
          </Link>
        ))}
      </div>

      {first ? (
        <div className="mt-6"><EmptyState title="No completed interviews yet" text="Upload your resume, pick a role and answer a few questions. Your scores, strengths and study topics will appear here." action={start} /></div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          <Card title="Recent performance" className="lg:col-span-3">
            {data.recent_scores.length > 1 ? <ProgressLineChart points={data.recent_scores} /> : <p className="py-8 text-sm text-muted">Complete a second interview to see your progress over time.</p>}
          </Card>
          <Card title="Skills" className="lg:col-span-2">
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 text-sm font-semibold text-good">Strongest</h3>
                <div className="space-y-3">{data.strongest_skills.length ? data.strongest_skills.map((s) => <SkillBar key={s.skill} skill={s.skill} score={s.average_score} count={s.question_count} />) : <p className="text-sm text-muted">No skill above 60 yet.</p>}</div>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-bad">Needs work</h3>
                <div className="space-y-3">{data.weakest_skills.map((s) => <SkillBar key={s.skill} skill={s.skill} score={s.average_score} count={s.question_count} />)}</div>
              </div>
            </div>
          </Card>
          <Card title="Recent interviews" className="lg:col-span-3" action={<Link className="text-sm font-medium text-brand-700 hover:underline" to="/history">View all</Link>}>
            <ul className="divide-y divide-line">
              {data.recent_interviews.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link to={`/reports/${i.id}`} className="block truncate font-medium hover:text-brand-700">{i.title}</Link>
                    <p className="text-xs text-muted">{TYPE_LABELS[i.interview_type]} · {formatDate(i.completed_at ?? i.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-2"><StatusBadge status={i.status} /><ScoreBadge score={i.overall_score} /></div>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Topics to improve" className="lg:col-span-2" action={<Link className="text-sm font-medium text-brand-700 hover:underline" to="/recommendations">All</Link>}>
            {data.recommendations.length ? (
              <ul className="space-y-3">
                {data.recommendations.map((r) => (
                  <li key={r.id} className="border-l-4 border-accent pl-3"><p className="font-medium">{r.topic}</p><p className="text-sm text-muted">{r.reason}</p></li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No weak topics detected. Keep practising to keep it that way.</p>}
          </Card>
        </div>
      )}
    </>
  );
}
