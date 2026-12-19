export const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "–";

export const formatScore = (n: number | null | undefined) => (n === null || n === undefined ? "–" : String(Math.round(n * 10) / 10));

export type Tone = "good" | "warn" | "bad";
export const scoreTone = (n: number): Tone => (n >= 70 ? "good" : n >= 50 ? "warn" : "bad");

export const splitList = (text: string) =>
  Array.from(new Set(text.split(/[,\n]/).map((s) => s.trim()).filter(Boolean)));

export const formatBytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
