import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, PageHeader } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { ErrorMessage, Notice, Spinner } from "../../components/common/Feedback";
import { SelectField, TextArea, TextField } from "../../components/forms/Field";
import { useApi } from "../../hooks/useApi";
import { profileService } from "../../services";
import { getErrorMessage } from "../../services/api";
import { profileSchema, ROLES, type ProfileValues } from "../../schemas";
import { initials, splitList } from "../../utils";

export function ProfilePage() {
  const { data, error, loading, reload } = useApi(() => profileService.get(), []);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema) });

  useEffect(() => {
    if (data) reset({ full_name: data.full_name ?? "", education: data.education ?? "", preferred_role: data.preferred_role ?? "", technical_skills: data.technical_skills.join(", ") });
  }, [data, reset]);

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorMessage message={error ?? "Could not load your profile."} onRetry={() => void reload()} />;
  const r = data.primary_resume;

  return (
    <>
      <PageHeader title="Profile" subtitle="Your details help tailor interviews and recommendations." />
      <div className="reveal mb-6 flex items-center gap-4 rounded-card border border-line bg-surface p-5 card-shadow">
        <span className="bg-brand-gradient grid h-16 w-16 shrink-0 place-items-center rounded-full text-xl font-bold text-white" aria-hidden>{initials(data.full_name, data.email)}</span>
        <div className="min-w-0">
          <p className="truncate text-xl font-bold" style={{ fontFamily: "var(--font-display)" }}>{data.full_name || "Your profile"}</p>
          <p className="truncate text-sm text-muted">{data.email}{data.preferred_role ? ` · ${data.preferred_role}` : ""}</p>
        </div>
      </div>
      {msg && <div className="mb-4">{msg.tone === "error" ? <ErrorMessage message={msg.text} /> : <Notice tone="success">{msg.text}</Notice>}</div>}
      <Card>
        <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
          setMsg(null);
          try {
            const p = await profileService.update({ full_name: v.full_name, education: v.education, preferred_role: v.preferred_role, technical_skills: splitList(v.technical_skills) });
            reset({ full_name: p.full_name ?? "", education: p.education ?? "", preferred_role: p.preferred_role ?? "", technical_skills: p.technical_skills.join(", ") });
            setMsg({ tone: "success", text: "Profile saved." });
          } catch (e) { setMsg({ tone: "error", text: getErrorMessage(e) }); }
        })}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Full name" error={errors.full_name?.message} {...register("full_name")} />
            <TextField label="Email" value={data.email ?? ""} readOnly disabled hint="Your sign-in email cannot be changed here." />
            <SelectField label="Preferred job role" {...register("preferred_role")}><option value="">Not set</option>{ROLES.filter((x) => x !== "Other").map((x) => <option key={x}>{x}</option>)}</SelectField>
            <TextField label="Education" placeholder="B.Tech Computer Science, 2027" error={errors.education?.message} {...register("education")} />
          </div>
          <TextArea label="Technical skills" hint="Separate with commas" rows={3} {...register("technical_skills")} />
          <div className="flex justify-end"><Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save profile</Button></div>
        </form>
      </Card>
      <Card title="Resume information" className="mt-6" action={<Link to="/resumes" className="text-sm text-brand-700 hover:underline">Manage</Link>}>
        {!r ? <p className="text-sm text-muted">No resume uploaded yet.</p> : (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-muted">File</dt><dd>{r.file_name}</dd></div>
            <div><dt className="text-muted">Languages</dt><dd>{r.programming_languages.join(", ") || "–"}</dd></div>
            <div><dt className="text-muted">Skills</dt><dd>{r.skills.join(", ") || "–"}</dd></div>
            <div><dt className="text-muted">Projects</dt><dd>{r.projects.length}</dd></div>
          </dl>
        )}
      </Card>
    </>
  );
}
