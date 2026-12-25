export type Role =
  | "Python Developer" | "Java Developer" | "Full Stack Developer" | "Frontend Developer"
  | "Backend Developer" | "Software Engineer" | "Data Analyst" | "Machine Learning Engineer" | "Other";
export type InterviewType = "technical" | "hr" | "mixed" | "resume" | "subject";
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type InterviewStatus = "not_started" | "in_progress" | "completed" | "abandoned";

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  education: string | null;
  preferred_role: string | null;
  technical_skills: string[];
  primary_resume: Resume | null;
}

export interface Resume {
  id: string;
  file_name: string;
  file_type: "pdf" | "docx";
  file_size: number;
  full_name: string | null;
  email: string | null;
  education: string[];
  projects: string[];
  experience: string[];
  certifications: string[];
  skills: string[];
  programming_languages: string[];
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}

export interface ResumeSuggestions {
  skills: string[];
  programming_languages: string[];
  projects: string[];
  experience: string[];
  notes: string[];
}

export interface InterviewConfig {
  role: Role;
  custom_role?: string;
  interview_type: InterviewType;
  difficulty: Difficulty;
  question_count: number;
  duration_minutes: number;
  topics: string[];
  resume_id?: string;
  answer_mode: "text" | "voice";
}

export interface Question {
  id: string;
  position: number;
  question_text: string;
  topic: string;
  category: string;
}

export interface Interview {
  id: string;
  title: string;
  role: string;
  interview_type: InterviewType;
  difficulty: Difficulty;
  question_count: number;
  duration_minutes: number;
  answer_mode?: "text" | "voice";
  status: InterviewStatus;
  topics: string[];
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  overall_score?: number | null;
  questions?: Question[];
  answers?: Record<string, string>;
}

export type InterviewMeta = Pick<Interview, "id" | "title" | "role" | "interview_type" | "difficulty" | "question_count" | "status" | "created_at" | "completed_at">;

export interface Evaluation {
  overall_score: number;
  correctness: number;
  relevance: number;
  depth: number;
  clarity: number;
  examples: number;
  is_blank: boolean;
  strengths: string[];
  weaknesses: string[];
  missing_concepts: string[];
  deduction_explanation: string;
  improved_answer: string;
  study_topics: string[];
}

export interface Report {
  id: string;
  interview_id: string;
  overall_score: number;
  average_answer_score: number;
  total_questions: number;
  answered_count: number;
  strong_count: number;
  weak_count: number;
  criteria_scores: Record<string, number>;
  score_distribution: { range: string; count: number }[];
  summary: string;
  strengths: string[];
  weaknesses: string[];
  areas_to_improve: string[];
  study_topics: string[];
  ai_summary_generated: boolean;
  created_at: string;
}

export interface SkillScore { skill: string; average_score: number; question_count: number }

export interface ReportQuestion {
  position: number;
  question_id: string;
  question_text: string;
  topic: string;
  answer_text: string;
  expected_concepts: string[];
  evaluation: Evaluation | null;
}

export interface ReportDetail {
  interview: InterviewMeta;
  report: Report;
  skills: SkillScore[];
  questions: ReportQuestion[];
  disclaimer: string;
}

export interface Recommendation {
  id: string;
  topic: string;
  priority: number;
  reason: string;
  average_score: number | null;
  missing_concepts: string[];
  subtopics: string[];
  practice_questions: string[];
  status: "active" | "dismissed" | "improved";
}

export interface Dashboard {
  total_completed: number;
  average_score: number | null;
  highest_score: number | null;
  recent_interviews: (InterviewMeta & { overall_score: number })[];
  recent_scores: { interview_id: string; date: string; score: number; title: string }[];
  strongest_skills: SkillScore[];
  weakest_skills: SkillScore[];
  recommendations: Recommendation[];
  in_progress: InterviewMeta[];
}

export interface Paginated<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface ReportListItem extends Report { interview: InterviewMeta | null }

export interface Comparison {
  a: { interview: InterviewMeta; report: Report };
  b: { interview: InterviewMeta; report: Report };
  skill_comparison: { skill: string; a: number | null; b: number | null; delta: number | null }[];
  overall_delta: number;
}
