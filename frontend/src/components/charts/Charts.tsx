import type { ReactNode } from "react";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis, Cell,
} from "recharts";
import type { SkillScore } from "../../types";
import { CRITERIA_LABELS } from "../../constants";
import { formatDate } from "../../utils";

const BRAND = "var(--color-brand-500)";
const GRID = "var(--color-line)";
const TICK = { fontSize: 12, fill: "var(--color-muted)" };
const TOOLTIP = {
  contentStyle: { background: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: 8, color: "var(--color-ink)" },
  labelStyle: { color: "var(--color-ink)" },
  itemStyle: { color: "var(--color-ink)" },
};

function Frame({ label, children, height = 260 }: { label: string; children: ReactNode; height?: number }) {
  return (
    <div role="img" aria-label={label} style={{ height }} className="w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">{children as React.ReactElement}</ResponsiveContainer>
    </div>
  );
}

export function SkillBarChart({ data }: { data: SkillScore[] }) {
  return (
    <Frame label="Bar chart of average score by skill">
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="skill" tick={TICK} interval={0} tickLine={false} />
        <YAxis domain={[0, 100]} tick={TICK} tickLine={false} axisLine={false} />
        <Tooltip {...TOOLTIP} formatter={(v) => [`${v}/100`, "Average score"]} cursor={{ fill: "var(--color-canvas)" }} />
        <Bar dataKey="average_score" name="Average score" radius={[4, 4, 0, 0]}>
          {data.map((d) => <Cell key={d.skill} fill={d.average_score >= 70 ? "#2e7d52" : d.average_score >= 50 ? "#c28a2b" : "#b4443a"} />)}
        </Bar>
      </BarChart>
    </Frame>
  );
}

export function CriteriaRadarChart({ scores }: { scores: Record<string, number> }) {
  const data = Object.entries(CRITERIA_LABELS).map(([k, label]) => ({ criterion: label, score: scores[k] ?? 0 }));
  return (
    <Frame label="Radar chart of evaluation criteria" height={300}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke={GRID} />
        <PolarAngleAxis dataKey="criterion" tick={TICK} />
        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
        <Tooltip {...TOOLTIP} formatter={(v) => [`${v}/100`, "Average"]} />
        <Radar dataKey="score" name="Average" stroke={BRAND} fill={BRAND} fillOpacity={0.25} />
      </RadarChart>
    </Frame>
  );
}

export function ProgressLineChart({ points }: { points: { date: string; score: number; title: string }[] }) {
  const data = points.map((p) => ({ ...p, label: formatDate(p.date) }));
  return (
    <Frame label="Line chart of interview scores over time">
      <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="label" tick={TICK} tickLine={false} />
        <YAxis domain={[0, 100]} tick={TICK} tickLine={false} axisLine={false} />
        <Tooltip {...TOOLTIP} formatter={(v) => [`${v}/100`, "Score"]} labelFormatter={(_l, p) => p?.[0]?.payload?.title ?? ""} />
        <Line type="monotone" dataKey="score" stroke={BRAND} strokeWidth={2.5} dot={{ r: 4, fill: BRAND }} activeDot={{ r: 6 }} />
      </LineChart>
    </Frame>
  );
}

export function ScoreDistributionChart({ data }: { data: { range: string; count: number }[] }) {
  return (
    <Frame label="Distribution of answer scores">
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="range" tick={TICK} tickLine={false} />
        <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} />
        <Tooltip {...TOOLTIP} formatter={(v) => [v, "Questions"]} cursor={{ fill: "var(--color-canvas)" }} />
        <Bar dataKey="count" name="Questions" fill={BRAND} radius={[4, 4, 0, 0]} />
      </BarChart>
    </Frame>
  );
}
