import type { Difficulty, InterviewStatus, InterviewType } from "../types";

export const DURATIONS: Record<number, number[]> = { 5: [10, 15, 20], 10: [20, 30, 45], 15: [30, 45, 60], 20: [45, 60, 90] };
export const QUESTION_COUNTS = [5, 10, 15, 20];
export const TYPE_LABELS: Record<InterviewType, string> = {
  technical: "Technical", hr: "HR", mixed: "Mixed", resume: "Resume-based", subject: "Subject-based",
};
export const TYPE_HINTS: Record<InterviewType, string> = {
  technical: "Concepts, problem solving and trade-offs",
  hr: "Motivation, teamwork and communication",
  mixed: "A blend of technical and HR questions",
  resume: "Questions drawn from your own projects and skills",
  subject: "Deep dive into topics you choose",
};
export const DIFFICULTY_LABELS: Record<Difficulty, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };
export const STATUS_LABELS: Record<InterviewStatus, string> = {
  not_started: "Not started", in_progress: "In progress", completed: "Completed", abandoned: "Abandoned",
};
export const SUGGESTED_TOPICS = [
  "Python", "Java", "Data Structures", "Algorithms", "DBMS", "SQL", "Operating Systems", "Computer Networks",
  "OOP", "System Design", "JavaScript", "React", "Machine Learning",
];
export const CRITERIA_LABELS: Record<string, string> = {
  correctness: "Technical correctness", relevance: "Relevance", depth: "Depth", clarity: "Clarity", examples: "Examples",
};
export const CRITERIA_WEIGHTS: Record<string, number> = { correctness: 40, relevance: 20, depth: 15, clarity: 15, examples: 10 };
export const MAX_RESUME_MB = 5;
