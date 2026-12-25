import { z } from "zod";

export const emailSchema = z.string().trim().min(1, "Enter your email").pipe(z.email("Enter a valid email address"));

export const passwordRules = z
  .string()
  .min(8, "Use at least 8 characters")
  .regex(/[a-z]/, "Include a lowercase letter")
  .regex(/[A-Z]/, "Include an uppercase letter")
  .regex(/[0-9]/, "Include a number");

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password") });

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Enter your full name").max(100),
    email: emailSchema,
    password: passwordRules,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export const forgotSchema = z.object({ email: emailSchema });

export const resetSchema = z
  .object({ password: passwordRules, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export const profileSchema = z.object({
  full_name: z.string().trim().min(1, "Enter your name").max(100),
  education: z.string().trim().max(300),
  preferred_role: z.string().trim().max(60),
  technical_skills: z.string().max(2000),
});

export const ROLES = [
  "Python Developer", "Java Developer", "Full Stack Developer", "Frontend Developer", "Backend Developer",
  "Software Engineer", "Data Analyst", "Machine Learning Engineer", "Other",
] as const;

export const interviewSchema = z
  .object({
    role: z.enum(ROLES),
    custom_role: z.string().trim().max(60),
    interview_type: z.enum(["technical", "hr", "mixed", "resume", "subject"]),
    difficulty: z.enum(["beginner", "intermediate", "advanced"]),
    question_count: z.number(),
    duration_minutes: z.number(),
    topics: z.array(z.string()).max(10),
    resume_id: z.string(),
    answer_mode: z.enum(["text", "voice"]),
  })
  .superRefine((v, ctx) => {
    if (v.role === "Other" && !v.custom_role) ctx.addIssue({ code: "custom", path: ["custom_role"], message: "Enter the role you are preparing for" });
    if (v.interview_type === "subject" && v.topics.length === 0) ctx.addIssue({ code: "custom", path: ["topics"], message: "Pick at least one topic" });
    if (v.interview_type === "resume" && !v.resume_id) ctx.addIssue({ code: "custom", path: ["resume_id"], message: "Upload and select a resume first" });
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type InterviewValues = z.infer<typeof interviewSchema>;
export type ProfileValues = z.infer<typeof profileSchema>;
