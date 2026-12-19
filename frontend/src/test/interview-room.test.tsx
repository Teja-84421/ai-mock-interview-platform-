import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const svc = vi.hoisted(() => ({
  get: vi.fn(), start: vi.fn(), saveAnswer: vi.fn(), complete: vi.fn(), abandon: vi.fn(),
}));
vi.mock("../services", () => ({ interviewService: svc }));
import { InterviewRoomPage } from "../pages/interview/InterviewRoomPage";

const interview = {
  id: "i1", title: "Backend Developer – Technical interview", role: "Backend Developer", interview_type: "technical", difficulty: "beginner",
  question_count: 2, duration_minutes: 10, status: "in_progress", topics: [], started_at: new Date().toISOString(), completed_at: null, created_at: "",
  questions: [
    { id: "q1", position: 1, question_text: "What is a deadlock?", topic: "Operating Systems", category: "technical" },
    { id: "q2", position: 2, question_text: "Explain 3NF.", topic: "DBMS", category: "technical" },
  ],
  answers: {},
};

function renderRoom() {
  return render(
    <MemoryRouter initialEntries={["/interviews/i1"]}>
      <Routes>
        <Route path="/interviews/:id" element={<InterviewRoomPage />} />
        <Route path="/interviews/:id/complete" element={<p>complete page</p>} />
        <Route path="/reports/:id" element={<p>report page</p>} />
        <Route path="/history" element={<p>history page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("interview room", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    svc.get.mockResolvedValue(structuredClone(interview));
    svc.saveAnswer.mockResolvedValue({ saved: true });
    svc.complete.mockResolvedValue({ interview_id: "i1" });
  });

  it("shows one question at a time with progress", async () => {
    renderRoom();
    expect(await screen.findByText("What is a deadlock?")).toBeInTheDocument();
    expect(screen.getByText(/question 1 of 2/i)).toBeInTheDocument();
    expect(screen.queryByText("Explain 3NF.")).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: /interview progress/i })).toHaveAttribute("aria-valuenow", "50");
    expect(screen.getByRole("button", { name: /previous/i })).toBeDisabled();
  });

  it("saves the answer before navigating to the next question", async () => {
    renderRoom();
    await userEvent.type(await screen.findByLabelText(/your answer/i), "A circular wait.");
    await userEvent.click(screen.getByRole("button", { name: /^next/i }));
    await waitFor(() => expect(svc.saveAnswer).toHaveBeenCalledWith("i1", "q1", "A circular wait."));
    expect(await screen.findByText("Explain 3NF.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /question 1, answered/i })).toBeInTheDocument();
  });

  it("autosaves after the user stops typing", async () => {
    renderRoom();
    await userEvent.type(await screen.findByLabelText(/your answer/i), "x");
    await waitFor(() => expect(svc.saveAnswer).toHaveBeenCalledWith("i1", "q1", "x"), { timeout: 3000 });
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });

  it("warns about unanswered questions, then completes the interview", async () => {
    renderRoom();
    await userEvent.type(await screen.findByLabelText(/your answer/i), "Answer");
    await userEvent.click(screen.getByRole("button", { name: /finish early/i }));
    expect(await screen.findByText(/answered 1 of 2/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /finish and get my report/i }));
    expect(await screen.findByText("complete page")).toBeInTheDocument();
    expect(svc.saveAnswer).toHaveBeenCalled();
    expect(svc.complete).toHaveBeenCalledWith("i1");
  });

  it("shows an error and stays in the room when evaluation fails", async () => {
    svc.complete.mockRejectedValue(new Error("The AI provider request failed."));
    renderRoom();
    await userEvent.click(await screen.findByRole("button", { name: /finish early/i }));
    await userEvent.click(await screen.findByRole("button", { name: /finish and get my report/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/AI provider request failed/i);
    expect(screen.getByText("What is a deadlock?")).toBeInTheDocument();
  });

  it("does not move on when saving fails", async () => {
    svc.saveAnswer.mockRejectedValue(new Error("offline"));
    renderRoom();
    await userEvent.type(await screen.findByLabelText(/your answer/i), "keep me");
    await userEvent.click(screen.getByRole("button", { name: /^next/i }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText(/your answer/i)).toHaveValue("keep me");
    expect(screen.queryByText("Explain 3NF.")).not.toBeInTheDocument();
  });

  it("redirects completed interviews to their report", async () => {
    svc.get.mockResolvedValue({ ...interview, status: "completed" });
    renderRoom();
    expect(await screen.findByText("report page")).toBeInTheDocument();
  });

  it("shows API load errors", async () => {
    svc.get.mockRejectedValue(new Error("Interview not found."));
    renderRoom();
    expect(await screen.findByRole("alert")).toHaveTextContent("Interview not found.");
  });
});
