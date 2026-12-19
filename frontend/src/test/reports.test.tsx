import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

const svc = vi.hoisted(() => ({ get: vi.fn(), dashboard: vi.fn() }));
vi.mock("../services", () => ({ reportService: svc }));
import { ReportPage } from "../pages/reports/ReportPage";
import { DashboardPage } from "../pages/dashboard/DashboardPage";
import { ScoreBadge } from "../components/common/Badges";
vi.mock("../contexts/AuthContext", () => ({ useAuth: () => ({ user: { user_metadata: { full_name: "Asha Verma" } } }) }));

const evaluation = { overall_score: 62, correctness: 70, relevance: 60, depth: 50, clarity: 60, examples: 50, is_blank: false,
  strengths: ["Clear definition"], weaknesses: ["No example"], missing_concepts: ["Coffman conditions"], deduction_explanation: "Missing the four conditions.",
  improved_answer: "A deadlock needs mutual exclusion, hold and wait, no preemption and circular wait.", study_topics: ["Deadlock"] };
const detail = {
  interview: { id: "i1", title: "Backend – Technical interview", role: "Backend", interview_type: "technical", difficulty: "beginner", question_count: 1, status: "completed", created_at: "2026-12-01", completed_at: "2026-12-01" },
  report: { id: "r1", interview_id: "i1", overall_score: 62, average_answer_score: 62, total_questions: 1, answered_count: 1, strong_count: 0, weak_count: 0,
    criteria_scores: { correctness: 70, relevance: 60, depth: 50, clarity: 60, examples: 50 }, score_distribution: [{ range: "60-80", count: 1 }],
    summary: "Solid fundamentals.", strengths: ["Clarity"], weaknesses: ["Depth"], areas_to_improve: ["Deadlocks"], study_topics: ["OS"], ai_summary_generated: true, created_at: "2026-12-01" },
  skills: [{ skill: "Operating Systems", average_score: 62, question_count: 1 }],
  questions: [{ position: 1, question_id: "q1", question_text: "What is a deadlock?", topic: "Operating Systems", answer_text: "A stuck state.", expected_concepts: ["Mutual exclusion"], evaluation }],
  disclaimer: "AI-generated evaluations are estimates meant for practice.",
};

describe("report page", () => {
  it("renders scores, charts, feedback and the AI disclaimer", async () => {
    svc.get.mockResolvedValue(detail);
    render(<MemoryRouter initialEntries={["/reports/i1"]}><Routes><Route path="/reports/:id" element={<ReportPage />} /></Routes></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: /backend – technical interview/i })).toBeInTheDocument();
    expect(screen.getByText(/estimates meant for practice/i)).toBeInTheDocument();
    expect(screen.getByText("Solid fundamentals.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /bar chart of average score by skill/i })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /radar chart/i })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /distribution/i })).toBeInTheDocument();
  });

  it("expands a question to show evaluation details", async () => {
    svc.get.mockResolvedValue(detail);
    render(<MemoryRouter initialEntries={["/reports/i1"]}><Routes><Route path="/reports/:id" element={<ReportPage />} /></Routes></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: /what is a deadlock/i }));
    expect(screen.getByText("A stuck state.")).toBeInTheDocument();
    expect(screen.getByText("Missing the four conditions.")).toBeInTheDocument();
    expect(screen.getByText(/mutual exclusion, hold and wait/i)).toBeInTheDocument();
    expect(screen.getByText("Coffman conditions")).toBeInTheDocument();
  });

  it("shows an error with retry when loading fails", async () => {
    svc.get.mockRejectedValue(new Error("No report exists yet."));
    render(<MemoryRouter initialEntries={["/reports/i1"]}><Routes><Route path="/reports/:id" element={<ReportPage />} /></Routes></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("No report exists yet.");
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});

describe("dashboard", () => {
  it("shows statistics computed from the API data", async () => {
    svc.dashboard.mockResolvedValue({
      total_completed: 3, average_score: 71.5, highest_score: 88, in_progress: [],
      recent_interviews: [{ ...detail.interview, overall_score: 88 }],
      recent_scores: [{ interview_id: "a", date: "2026-11-01", score: 60, title: "A" }, { interview_id: "b", date: "2026-12-01", score: 88, title: "B" }],
      strongest_skills: [{ skill: "Python", average_score: 90, question_count: 4 }], weakest_skills: [{ skill: "DBMS", average_score: 40, question_count: 3 }],
      recommendations: [{ id: "r", topic: "DBMS", priority: 1, reason: "Average 40/100 across 2 interview(s).", status: "active", subtopics: [], missing_concepts: [], practice_questions: [], average_score: 40 }],
    });
    render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(await screen.findByText("71.5")).toBeInTheDocument();
    expect(screen.getByText("88")).toBeInTheDocument();
    expect(screen.getByText("Python", { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/average 40\/100/i)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /line chart/i })).toBeInTheDocument();
  });

  it("shows an error state", async () => {
    svc.dashboard.mockRejectedValue(new Error("Cannot reach the server."));
    render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent(/cannot reach the server/i);
  });
});

describe("score badge", () => {
  it("renders score and placeholder", () => {
    render(<><ScoreBadge score={85.25} /><ScoreBadge score={null} /></>);
    expect(screen.getByText("85.3/100")).toBeInTheDocument();
    expect(screen.getByText("–")).toBeInTheDocument();
  });
});
