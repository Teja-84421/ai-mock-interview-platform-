import { Link } from "react-router-dom";
import { PlayCircle } from "lucide-react";
import { Card, PageHeader, Stat } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { EmptyState, ErrorMessage, Spinner } from "../../components/common/Feedback";
import { ScoreBadge, SkillBar, StatusBadge } from "../../components/common/Badges";
import { ProgressLineChart } from "../../components/charts/Charts";
import { useApi } from "../../hooks/useApi";
import { reportService } from "../../services";
import { useAuth } from "../../contexts/AuthContext";
import { formatDate, formatScore } from "../../utils";
import { TYPE_LABELS } from "../../constants";

export function DashboardPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi(() => reportService.dashboard(), []);
  const name = (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0];

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorMessage message={error ?? "Could not load the dashboard."} onRetry={() => void reload()} />;

  const start = <Link to="/interviews/new"><Button icon={<PlayCircle className="h-4 w-4" />}>Start interview</Button></Link>;
  return (
    <>
      <PageHeader title={name ? `Hello, ${name}` : "Dashboard"} subtitle="Your interview practice at a glance." action={start} />

      {data.in_progress.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-card border border-brand-100 bg-brand-50 p-4 text-sm">
          <span>You have an unfinished interview: <strong>{data.in_progress[0].title}</strong></span>
          <Link to={`/interviews/${data.in_progress[0].id}`} className="font-medium text-brand-700 hover:underline">Continue</Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Interviews completed" value={data.total_completed} />
        <Stat label="Average score" value={formatScore(data.average_score)} hint={data.average_score === null ? "Complete an interview to see this" : "out of 100"} />
        <Stat label="Highest score" value={formatScore(data.highest_score)} hint={data.highest_score === null ? undefined : "out of 100"} />
      </div>

      {data.total_completed === 0 ? (
        <div className="mt-6"><EmptyState title="No completed interviews yet" text="Upload your resume, pick a role and answer a few questions. Your scores, strengths and study topics will appear here." action={start} /></div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          <Card title="Recent performance" className="lg:col-span-3">
            {data.recent_scores.length > 1 ? <ProgressLineChart points={data.recent_scores} /> : <p className="py-8 text-sm text-muted">Complete a second interview to see your progress over time.</p>}
          </Card>
          <Card title="Skills" className="lg:col-span-2">
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 text-sm font-medium text-good">Strongest</h3>
                <div className="space-y-3">{data.strongest_skills.length ? data.strongest_skills.map((s) => <SkillBar key={s.skill} skill={s.skill} score={s.average_score} count={s.question_count} />) : <p className="text-sm text-muted">No skill above 60 yet.</p>}</div>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-medium text-bad">Needs work</h3>
                <div className="space-y-3">{data.weakest_skills.map((s) => <SkillBar key={s.skill} skill={s.skill} score={s.average_score} count={s.question_count} />)}</div>
              </div>
            </div>
          </Card>
          <Card title="Recent interviews" className="lg:col-span-3" action={<Link className="text-sm text-brand-700 hover:underline" to="/history">View all</Link>}>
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
          <Card title="Topics to improve" className="lg:col-span-2" action={<Link className="text-sm text-brand-700 hover:underline" to="/recommendations">All</Link>}>
            {data.recommendations.length ? (
              <ul className="space-y-3">
                {data.recommendations.map((r) => (
                  <li key={r.id}><p className="font-medium">{r.topic}</p><p className="text-sm text-muted">{r.reason}</p></li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No weak topics detected. Keep practising to keep it that way.</p>}
          </Card>
        </div>
      )}
    </>
  );
}
