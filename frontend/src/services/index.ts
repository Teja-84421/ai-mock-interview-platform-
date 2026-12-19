import { api, get, getPage, send } from "./api";
import type {
  Comparison, Dashboard, Interview, InterviewConfig, InterviewStatus, Profile, Recommendation, ReportDetail,
  ReportListItem, Resume, ResumeSuggestions,
} from "../types";

export const profileService = {
  get: () => get<Profile>("/profile"),
  update: (v: Partial<Pick<Profile, "full_name" | "education" | "preferred_role" | "technical_skills">>) =>
    send<Profile>("put", "/profile", v),
};

export const resumeService = {
  list: () => get<Resume[]>("/resumes"),
  get: (id: string) => get<Resume>(`/resumes/${id}`),
  upload: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return (await api.post<{ data: Resume }>("/resumes", form)).data.data;
  },
  replace: async (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return (await api.post<{ data: Resume }>(`/resumes/${id}/replace`, form)).data.data;
  },
  update: (id: string, v: Partial<Resume>) => send<Resume>("put", `/resumes/${id}`, v),
  remove: (id: string) => send<{ deleted: boolean }>("delete", `/resumes/${id}`),
  analyze: (id: string) => send<{ suggestions: ResumeSuggestions }>("post", `/resumes/${id}/analyze`),
  download: async (r: Resume) => {
    const res = await api.get<Blob>(`/resumes/${r.id}/file`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = r.file_name;
    a.click();
    URL.revokeObjectURL(url);
  },
};

export interface HistoryQuery { page: number; page_size?: number; q?: string; status?: InterviewStatus | ""; interview_type?: string }

export const interviewService = {
  create: (c: InterviewConfig) => send<Interview>("post", "/interviews", c),
  list: (p: HistoryQuery) =>
    getPage<Interview>("/interviews", Object.fromEntries(Object.entries({ page_size: 10, ...p }).filter(([, v]) => v !== "" && v !== undefined))),
  get: (id: string) => get<Interview>(`/interviews/${id}`),
  start: (id: string) => send<Interview>("post", `/interviews/${id}/start`),
  abandon: (id: string) => send<Interview>("post", `/interviews/${id}/abandon`),
  remove: (id: string) => send<{ deleted: boolean }>("delete", `/interviews/${id}`),
  saveAnswer: (id: string, qid: string, answer_text: string) =>
    send<{ saved: boolean }>("put", `/interviews/${id}/questions/${qid}/answer`, { answer_text }),
  complete: (id: string) => send<{ interview_id: string }>("post", `/interviews/${id}/complete`),
};

export const reportService = {
  dashboard: () => get<Dashboard>("/dashboard"),
  list: (page = 1, page_size = 50) => getPage<ReportListItem>("/reports", { page, page_size }),
  get: (id: string) => get<ReportDetail>(`/reports/${id}`),
  compare: (a: string, b: string) => get<Comparison>("/reports/compare", { a, b }),
};

export const recommendationService = {
  list: () => get<Recommendation[]>("/recommendations"),
  refresh: () => send<Recommendation[]>("post", "/recommendations/refresh"),
  setStatus: (id: string, status: "active" | "dismissed") => send<Recommendation>("patch", `/recommendations/${id}`, { status }),
  practice: (id: string) => send<Recommendation>("post", `/recommendations/${id}/practice`),
};
