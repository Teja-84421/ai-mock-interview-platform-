import axios, { AxiosError, type AxiosAdapter } from "axios";
import { describe, expect, it, vi } from "vitest";
import { api, getErrorMessage, setUnauthorizedHandler } from "../services/api";
import { interviewSchema, passwordRules } from "../schemas";
import { validateResumeFile } from "../components/resume/ResumeUpload";
import { scoreTone, splitList } from "../utils";

function httpError(status: number, data?: unknown) {
  return new AxiosError("x", "ERR", undefined, undefined, { status, data, statusText: "", headers: {}, config: { headers: {} } as never });
}

describe("API error handling", () => {
  it("uses the backend message and field details", () => {
    expect(getErrorMessage(httpError(503, { error: { code: "ai_not_configured", message: "AI features are not configured." } }))).toBe("AI features are not configured.");
    expect(getErrorMessage(httpError(400, { error: { message: "Invalid", details: [{ field: "role", message: "bad" }] } }))).toContain("role bad");
  });
  it("explains network failures and unexpected errors", () => {
    expect(getErrorMessage(new AxiosError("Network Error", "ERR_NETWORK"))).toMatch(/cannot reach the server/i);
    expect(getErrorMessage(httpError(500))).toMatch(/HTTP 500/);
    expect(getErrorMessage(new Error("boom"))).toBe("boom");
    expect(axios.isAxiosError(httpError(400))).toBe(true);
  });
  it("signals session expiry on 401 responses", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const adapter: AxiosAdapter = (config) => Promise.reject(Object.assign(httpError(401, { error: { message: "expired" } }), { config }));
    await expect(api.get("/dashboard", { adapter })).rejects.toBeTruthy();
    expect(handler).toHaveBeenCalledOnce();
    setUnauthorizedHandler(null);
  });
});

describe("validation", () => {
  const base = { role: "Software Engineer", custom_role: "", interview_type: "technical", difficulty: "beginner", question_count: 5, duration_minutes: 20, topics: [], resume_id: "", answer_mode: "text" } as const;
  it("accepts a valid interview configuration", () => expect(interviewSchema.safeParse(base).success).toBe(true));
  it("requires conditional fields", () => {
    expect(interviewSchema.safeParse({ ...base, role: "Other" }).success).toBe(false);
    expect(interviewSchema.safeParse({ ...base, interview_type: "subject" }).success).toBe(false);
    expect(interviewSchema.safeParse({ ...base, interview_type: "resume" }).success).toBe(false);
    expect(interviewSchema.safeParse({ ...base, interview_type: "resume", resume_id: "abc" }).success).toBe(true);
  });
  it("checks password rules", () => {
    expect(passwordRules.safeParse("Abcdefg1").success).toBe(true);
    for (const bad of ["short1A", "alllowercase1", "ALLUPPERCASE1", "NoDigitsHere"]) expect(passwordRules.safeParse(bad).success).toBe(false);
  });
  it("validates resume files on the client", () => {
    expect(validateResumeFile(new File(["x"], "cv.pdf"))).toBeNull();
    expect(validateResumeFile(new File(["x"], "cv.txt"))).toMatch(/PDF and DOCX/);
    expect(validateResumeFile(new File([new Uint8Array(6 * 1024 * 1024)], "cv.docx"))).toMatch(/larger/);
    expect(validateResumeFile(new File([], "cv.pdf"))).toMatch(/empty/);
  });
  it("utility helpers behave", () => {
    expect(splitList("a, b,a\nc")).toEqual(["a", "b", "c"]);
    expect([scoreTone(90), scoreTone(60), scoreTone(10)]).toEqual(["good", "warn", "bad"]);
  });
});
