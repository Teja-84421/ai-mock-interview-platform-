-- Row Level Security (2 of 3). The Flask backend uses the service-role key, which bypasses RLS and
-- enforces ownership in code. These policies protect against direct access with the anon key.
do $$
declare t text;
begin
  foreach t in array array['profiles','resumes','resume_skills','interviews','interview_questions',
    'question_rubrics','interview_answers','answer_evaluations','interview_reports','skill_performance','recommendations']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete on public.%I from authenticated', t);
  end loop;
end $$;

-- Read-only access to one's own rows (question_rubrics has no policy: backend only).
create policy "own profile read" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "own resumes read" on public.resumes for select to authenticated using (auth.uid() = user_id);
create policy "own resume skills read" on public.resume_skills for select to authenticated using (auth.uid() = user_id);
create policy "own interviews read" on public.interviews for select to authenticated using (auth.uid() = user_id);
create policy "own questions read" on public.interview_questions for select to authenticated using (auth.uid() = user_id);
create policy "own answers read" on public.interview_answers for select to authenticated using (auth.uid() = user_id);
create policy "own evaluations read" on public.answer_evaluations for select to authenticated using (auth.uid() = user_id);
create policy "own reports read" on public.interview_reports for select to authenticated using (auth.uid() = user_id);
create policy "own skill performance read" on public.skill_performance for select to authenticated using (auth.uid() = user_id);
create policy "own recommendations read" on public.recommendations for select to authenticated using (auth.uid() = user_id);

-- Profile edits are allowed directly, but only on editable columns (id and email stay protected).
grant update (full_name, education, preferred_role, technical_skills) on public.profiles to authenticated;
create policy "own profile update" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- Table privileges. New Supabase projects do not always grant these automatically for tables created
-- in the SQL editor, which causes "403 Forbidden" from the backend (service role).
grant usage on schema public to service_role, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
grant select on all tables in schema public to authenticated;
revoke select on public.question_rubrics from authenticated;   -- expected answers stay backend-only
