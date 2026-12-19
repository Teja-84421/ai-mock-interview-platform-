import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Card, PageHeader } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { ErrorMessage, Notice, Spinner } from "../../components/common/Feedback";
import { TextArea, TextField } from "../../components/forms/Field";
import { useApi } from "../../hooks/useApi";
import { resumeService } from "../../services";
import { getErrorMessage } from "../../services/api";
import { splitList } from "../../utils";
import type { ResumeSuggestions } from "../../types";

interface Form { full_name: string; email: string; education: string; projects: string; experience: string; certifications: string; skills: string; programming_languages: string }
const lines = (t: string) => Array.from(new Set(t.split("\n").map((s) => s.trim()).filter(Boolean)));

export function ResumeDetailPage() {
  const { id = "" } = useParams();
  const { data, error, loading, reload } = useApi(() => resumeService.get(id), [id]);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [suggestions, setSuggestions] = useState<ResumeSuggestions | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    if (data) setForm({
      full_name: data.full_name ?? "", email: data.email ?? "", education: data.education.join("\n"), projects: data.projects.join("\n"),
      experience: data.experience.join("\n"), certifications: data.certifications.join("\n"),
      skills: data.skills.join(", "), programming_languages: data.programming_languages.join(", "),
    });
  }, [data]);

  if (loading) return <Spinner />;
  if (error || !data || !form) return <ErrorMessage message={error ?? "Resume not found."} onRetry={() => void reload()} />;
  const set = (k: keyof Form) => (v: string) => setForm({ ...form, [k]: v });

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      await resumeService.update(id, {
        full_name: form.full_name.trim() || null, email: form.email.trim() || null,
        education: lines(form.education), projects: lines(form.projects), experience: lines(form.experience),
        certifications: lines(form.certifications), skills: splitList(form.skills), programming_languages: splitList(form.programming_languages),
      });
      setMsg({ tone: "success", text: "Changes saved." });
    } catch (e) { setMsg({ tone: "error", text: getErrorMessage(e) }); } finally { setSaving(false); }
  };

  const analyze = async () => {
    setAnalyzing(true); setMsg(null);
    try { setSuggestions((await resumeService.analyze(id)).suggestions); } catch (e) { setMsg({ tone: "error", text: getErrorMessage(e) }); } finally { setAnalyzing(false); }
  };
  const addAll = (field: "skills" | "programming_languages", items: string[]) => setForm({ ...form, [field]: splitList(`${form[field]}, ${items.join(", ")}`).join(", ") });
  const addLines = (field: "projects" | "experience", items: string[]) => setForm({ ...form, [field]: lines(`${form[field]}\n${items.join("\n")}`).join("\n") });

  return (
    <>
      <Link to="/resumes" className="mb-4 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" /> Resumes</Link>
      <PageHeader title="Resume analysis" subtitle={`Extracted from ${data.file_name}. Automatic extraction can miss or misread details, so check everything below. Your corrections are used for question generation.`}
        action={<Button variant="secondary" icon={<Sparkles className="h-4 w-4" />} loading={analyzing} onClick={() => void analyze()}>Review with AI</Button>} />
      {msg && <div className="mb-4">{msg.tone === "error" ? <ErrorMessage message={msg.text} /> : <Notice tone="success">{msg.text}</Notice>}</div>}

      {suggestions && (
        <Card title="AI suggestions" className="mb-6">
          <p className="mb-3 text-sm text-muted">Based only on the text of your resume. Nothing changes until you add it and save.</p>
          <div className="space-y-3 text-sm">
            {suggestions.skills.length > 0 && <div><span className="font-medium">Skills:</span> {suggestions.skills.join(", ")} <Button variant="ghost" size="sm" onClick={() => addAll("skills", suggestions.skills)}>Add to form</Button></div>}
            {suggestions.programming_languages.length > 0 && <div><span className="font-medium">Languages:</span> {suggestions.programming_languages.join(", ")} <Button variant="ghost" size="sm" onClick={() => addAll("programming_languages", suggestions.programming_languages)}>Add to form</Button></div>}
            {suggestions.projects.length > 0 && <div><span className="font-medium">Projects:</span> {suggestions.projects.length} found <Button variant="ghost" size="sm" onClick={() => addLines("projects", suggestions.projects)}>Add to form</Button></div>}
            {suggestions.experience.length > 0 && <div><span className="font-medium">Experience:</span> {suggestions.experience.length} found <Button variant="ghost" size="sm" onClick={() => addLines("experience", suggestions.experience)}>Add to form</Button></div>}
            {suggestions.notes.map((n) => <p key={n} className="text-muted">• {n}</p>)}
            {!suggestions.skills.length && !suggestions.programming_languages.length && !suggestions.notes.length && <p className="text-muted">No new suggestions.</p>}
          </div>
        </Card>
      )}

      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Full name" value={form.full_name} onChange={(e) => set("full_name")(e.target.value)} />
          <TextField label="Email" value={form.email} onChange={(e) => set("email")(e.target.value)} />
          <TextField label="Programming languages" hint="Separate with commas" value={form.programming_languages} onChange={(e) => set("programming_languages")(e.target.value)} />
          <TextField label="Technical skills" hint="Separate with commas" value={form.skills} onChange={(e) => set("skills")(e.target.value)} />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TextArea label="Education" hint="One entry per line" rows={4} value={form.education} onChange={(e) => set("education")(e.target.value)} />
          <TextArea label="Projects" hint="One entry per line" rows={4} value={form.projects} onChange={(e) => set("projects")(e.target.value)} />
          <TextArea label="Internships and experience" hint="One entry per line" rows={4} value={form.experience} onChange={(e) => set("experience")(e.target.value)} />
          <TextArea label="Certifications" hint="One entry per line" rows={4} value={form.certifications} onChange={(e) => set("certifications")(e.target.value)} />
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Link to="/interviews/new"><Button variant="secondary">Start interview</Button></Link>
          <Button loading={saving} onClick={() => void save()}>Save changes</Button>
        </div>
      </Card>
    </>
  );
}
