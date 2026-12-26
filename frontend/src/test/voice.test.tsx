import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const svc = vi.hoisted(() => ({ get: vi.fn(), start: vi.fn(), saveAnswer: vi.fn(), complete: vi.fn(), abandon: vi.fn() }));
vi.mock("../services", () => ({ interviewService: svc }));
import { InterviewRoomPage } from "../pages/interview/InterviewRoomPage";

let instances: FakeRecognition[] = [];
class FakeRecognition {
  lang = ""; continuous = false; interimResults = false;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  started = 0; stopped = false;
  constructor() { instances.push(this); }
  start() { this.started += 1; }
  stop() { this.stopped = true; this.onend?.(); }
  abort() { this.stopped = true; }
  say(transcript: string, isFinal = true) {
    this.onresult?.({ resultIndex: 0, results: { length: 1, 0: { isFinal, 0: { transcript } } } });
  }
}

const spoken: string[] = [];
function installSpeech() {
  (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
  (window as unknown as Record<string, unknown>).speechSynthesis = { speak: (u: { text: string }) => spoken.push(u.text), cancel: vi.fn() };
  (globalThis as unknown as Record<string, unknown>).SpeechSynthesisUtterance = class { text: string; constructor(t: string) { this.text = t; } };
}
function removeSpeech() {
  delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  delete (window as unknown as Record<string, unknown>).speechSynthesis;
  delete (globalThis as unknown as Record<string, unknown>).SpeechSynthesisUtterance;
}

const interview = (mode: "text" | "voice") => ({
  id: "i1", title: "Voice interview", role: "Backend Developer", interview_type: "technical", difficulty: "beginner", question_count: 2,
  duration_minutes: 10, answer_mode: mode, status: "in_progress", topics: [], started_at: new Date().toISOString(), completed_at: null, created_at: "",
  questions: [
    { id: "q1", position: 1, question_text: "What is a deadlock?", topic: "Operating Systems", category: "technical" },
    { id: "q2", position: 2, question_text: "Explain 3NF.", topic: "DBMS", category: "technical" },
  ],
  answers: {},
});

const renderRoom = () => render(
  <MemoryRouter initialEntries={["/interviews/i1"]}><Routes><Route path="/interviews/:id" element={<InterviewRoomPage />} /></Routes></MemoryRouter>,
);

describe("voice answer mode", () => {
  beforeEach(() => {
    vi.clearAllMocks(); instances = []; spoken.length = 0; localStorage.clear();
    svc.saveAnswer.mockResolvedValue({ saved: true });
    installSpeech();
  });
  afterEach(removeSpeech);

  it("does not show voice controls in text mode", async () => {
    svc.get.mockResolvedValue(interview("text"));
    renderRoom();
    await screen.findByText("What is a deadlock?");
    expect(screen.queryByRole("button", { name: /start voice answer/i })).not.toBeInTheDocument();
    expect(spoken).toHaveLength(0);
  });

  it("reads the question aloud automatically in voice mode", async () => {
    svc.get.mockResolvedValue(interview("voice"));
    renderRoom();
    await screen.findByRole("button", { name: /start voice answer/i });
    expect(spoken).toEqual(["What is a deadlock?"]);
  });

  it("turns dictated speech into the answer and saves it", async () => {
    svc.get.mockResolvedValue(interview("voice"));
    renderRoom();
    await userEvent.click(await screen.findByRole("button", { name: /start voice answer/i }));
    expect(instances).toHaveLength(1);
    expect(instances[0].continuous && instances[0].interimResults).toBe(true);
    expect(screen.getByText(/listening/i)).toBeInTheDocument();

    act(() => instances[0].say("a deadlock is when processes wait forever."));
    act(() => instances[0].say("they hold resources and wait for others"));
    expect(screen.getByLabelText(/your answer/i)).toHaveValue("A deadlock is when processes wait forever. They hold resources and wait for others");
    act(() => instances[0].say("partly said", false));
    expect(screen.getByText("partly said")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /stop voice answer/i }));
    expect(instances[0].stopped).toBe(true);
    await waitFor(() => expect(svc.saveAnswer).toHaveBeenCalledWith("i1", "q1", expect.stringContaining("A deadlock is when processes wait forever.")), { timeout: 3000 });
  });

  it("stops listening and reads the next question when moving on", async () => {
    svc.get.mockResolvedValue(interview("voice"));
    renderRoom();
    await userEvent.click(await screen.findByRole("button", { name: /start voice answer/i }));
    act(() => instances[0].say("some answer"));
    await userEvent.click(screen.getByRole("button", { name: /^next/i }));
    expect(await screen.findByText("Explain 3NF.")).toBeInTheDocument();
    expect(instances[0].stopped).toBe(true);
    await waitFor(() => expect(spoken).toContain("Explain 3NF."));
    expect(screen.getByRole("button", { name: /start voice answer/i })).toBeInTheDocument();
  });

  it("explains a blocked microphone and keeps typing available", async () => {
    svc.get.mockResolvedValue(interview("voice"));
    renderRoom();
    await userEvent.click(await screen.findByRole("button", { name: /start voice answer/i }));
    act(() => instances[0].onerror?.({ error: "not-allowed" }));
    expect(await screen.findByText(/microphone access is blocked/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/your answer/i), "typed instead");
    expect(screen.getByLabelText(/your answer/i)).toHaveValue("typed instead");
  });

  it("remembers the auto-read preference", async () => {
    svc.get.mockResolvedValue(interview("voice"));
    renderRoom();
    await userEvent.click(await screen.findByLabelText(/read each question automatically/i));
    expect(localStorage.getItem("voiceAutoRead")).toBe("off");
  });

  it("shows a helpful message when the browser has no speech recognition", async () => {
    removeSpeech();
    svc.get.mockResolvedValue(interview("voice"));
    renderRoom();
    expect(await screen.findByText(/voice input is not supported in this browser/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/your answer/i)).toBeInTheDocument();
  });

  it("explains that Brave blocks voice recognition instead of blaming the connection", async () => {
    (navigator as unknown as Record<string, unknown>).brave = { isBrave: () => Promise.resolve(true) };
    try {
      svc.get.mockResolvedValue(interview("voice"));
      renderRoom();
      expect(await screen.findByText(/you are using brave/i)).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: /start voice answer/i }));
      act(() => instances[0].onerror?.({ error: "network" }));
      expect(await screen.findByText(/brave blocks the speech service/i)).toBeInTheDocument();
      expect(screen.queryByText(/internet connection/i)).not.toBeInTheDocument();
    } finally {
      delete (navigator as unknown as Record<string, unknown>).brave;
    }
  });
});
