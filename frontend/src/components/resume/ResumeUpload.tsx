import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { MAX_RESUME_MB } from "../../constants";

export function validateResumeFile(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext !== "pdf" && ext !== "docx") return "Only PDF and DOCX files are supported.";
  if (file.size === 0) return "The selected file is empty.";
  if (file.size > MAX_RESUME_MB * 1024 * 1024) return `The file is larger than ${MAX_RESUME_MB} MB.`;
  return null;
}

interface Props { onFile: (file: File) => void; disabled?: boolean; label?: string }

export function ResumeUpload({ onFile, disabled, label = "Upload resume" }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  const pick = (file?: File) => {
    if (!file) return;
    const problem = validateResumeFile(file);
    setError(problem);
    if (!problem) onFile(file);
  };

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (!disabled) pick(e.dataTransfer.files[0]); }}
        className={`flex flex-col items-center rounded-card border-2 border-dashed px-6 py-10 text-center transition-colors ${drag ? "border-brand-600 bg-brand-50" : "border-line bg-surface"}`}
      >
        <UploadCloud className="mb-3 h-8 w-8 text-brand-600" aria-hidden />
        <p className="font-medium">Drag a resume here, or</p>
        <button type="button" disabled={disabled} onClick={() => input.current?.click()}
          className="mt-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60">{label}</button>
        <p className="mt-3 text-xs text-muted">PDF or DOCX, up to {MAX_RESUME_MB} MB. Stored privately; only you can access it.</p>
        <input ref={input} type="file" aria-label="Resume file" hidden accept=".pdf,.docx" disabled={disabled}
          onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-bad">{error}</p>}
    </div>
  );
}
