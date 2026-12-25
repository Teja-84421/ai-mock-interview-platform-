export const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "–";

export const formatScore = (n: number | null | undefined) => (n === null || n === undefined ? "–" : String(Math.round(n * 10) / 10));

export type Tone = "good" | "warn" | "bad";
export const scoreTone = (n: number): Tone => (n >= 70 ? "good" : n >= 50 ? "warn" : "bad");

export const splitList = (text: string) =>
  Array.from(new Set(text.split(/[,\n]/).map((s) => s.trim()).filter(Boolean)));

export const formatBytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export function gradeLabel(score: number): { label: string; message: string } {
  if (score >= 80) return { label: "Excellent", message: "Outstanding work. You are interview ready on these topics." };
  if (score >= 65) return { label: "Good", message: "Solid performance. A little polish on the weak spots will make it great." };
  if (score >= 50) return { label: "Getting there", message: "You have the basics. Focus on depth and examples next time." };
  return { label: "Keep practising", message: "Every attempt improves you. Use the study topics below to level up." };
}

export const initials = (name?: string | null, email?: string | null) => {
  const source = (name || email || "?").trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[1][0] : "")).toUpperCase();
};
