-- AI Mock Interview Platform: schema. Run in the Supabase SQL editor (1 of 3).
create extension if not exists pgcrypto;

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- 1. profiles --------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 100),
  email text,
  education text check (char_length(education) <= 300),
  preferred_role text check (char_length(preferred_role) <= 60),
  technical_skills text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. resumes ---------------------------------------------------------------
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 255),
  storage_path text not null unique,
  file_type text not null check (file_type in ('pdf', 'docx')),
  file_size integer not null check (file_size > 0),
  extracted_text text,
  full_name text,
  email text,
  education jsonb not null default '[]',
  projects jsonb not null default '[]',
  experience jsonb not null default '[]',
  certifications jsonb not null default '[]',
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists resumes_user_idx on public.resumes (user_id, created_at desc);
create unique index if not exists resumes_one_primary_per_user on public.resumes (user_id) where is_primary;
create trigger resumes_updated before update on public.resumes
  for each row execute function public.set_updated_at();

-- 3. resume_skills (single source of truth for skills and languages) --------
create table if not exists public.resume_skills (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  skill text not null check (char_length(skill) between 1 and 60),
  category text not null check (category in ('skill', 'language')),
  unique (resume_id, skill, category)
);
create index if not exists resume_skills_resume_idx on public.resume_skills (resume_id);
create index if not exists resume_skills_user_idx on public.resume_skills (user_id);

-- 4. interviews ------------------------------------------------------------
create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resume_id uuid references public.resumes(id) on delete set null,
  title text not null,
  role text not null,
  interview_type text not null check (interview_type in ('technical', 'hr', 'mixed', 'resume', 'subject')),
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  question_count integer not null check (question_count in (5, 10, 15, 20)),
  duration_minutes integer not null check (duration_minutes > 0),
  answer_mode text not null default 'text' check (answer_mode in ('text', 'voice')),
  topics text[] not null default '{}',
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed', 'abandoned')),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists interviews_user_idx on public.interviews (user_id, created_at desc);
create index if not exists interviews_status_idx on public.interviews (user_id, status);
create trigger interviews_updated before update on public.interviews
  for each row execute function public.set_updated_at();

-- 5. interview_questions (+ private rubric) ----------------------------------
create table if not exists public.interview_questions (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  position smallint not null check (position > 0),
  question_text text not null,
  topic text not null,
  category text not null check (category in ('technical', 'hr', 'behavioral', 'resume', 'subject')),
  created_at timestamptz not null default now(),
  unique (interview_id, position)
);
create index if not exists questions_interview_idx on public.interview_questions (interview_id);
create index if not exists questions_user_idx on public.interview_questions (user_id);

-- Expected concepts are kept apart from questions so they are never readable by the browser
-- (no RLS policy grants access; only the backend service role can read them).
create table if not exists public.question_rubrics (
  question_id uuid primary key references public.interview_questions(id) on delete cascade,
  expected_concepts jsonb not null default '[]',
  evaluation_criteria text not null default ''
);

-- 6. interview_answers -------------------------------------------------------
create table if not exists public.interview_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null unique references public.interview_questions(id) on delete cascade,
  interview_id uuid not null references public.interviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answer_text text not null default '' check (char_length(answer_text) <= 6000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists answers_interview_idx on public.interview_answers (interview_id);
create index if not exists answers_user_idx on public.interview_answers (user_id);

-- 7. answer_evaluations ------------------------------------------------------
create table if not exists public.answer_evaluations (
  id uuid primary key default gen_random_uuid(),
  answer_id uuid not null unique references public.interview_answers(id) on delete cascade,
  interview_id uuid not null references public.interviews(id) on delete cascade,
  question_id uuid not null references public.interview_questions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null,  -- snapshot of the question topic for cross-interview aggregation
  is_blank boolean not null default false,
  overall_score numeric(5,2) not null check (overall_score between 0 and 100),
  correctness numeric(5,2) not null check (correctness between 0 and 100),
  relevance numeric(5,2) not null check (relevance between 0 and 100),
  depth numeric(5,2) not null check (depth between 0 and 100),
  clarity numeric(5,2) not null check (clarity between 0 and 100),
  examples numeric(5,2) not null check (examples between 0 and 100),
  strengths jsonb not null default '[]',
  weaknesses jsonb not null default '[]',
  missing_concepts jsonb not null default '[]',
  deduction_explanation text not null default '',
  improved_answer text not null default '',
  study_topics jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index if not exists evals_interview_idx on public.answer_evaluations (interview_id);
create index if not exists evals_user_idx on public.answer_evaluations (user_id, created_at desc);

-- 8. interview_reports -------------------------------------------------------
create table if not exists public.interview_reports (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null unique references public.interviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  overall_score numeric(5,2) not null check (overall_score between 0 and 100),
  average_answer_score numeric(5,2) not null check (average_answer_score between 0 and 100),
  total_questions integer not null check (total_questions >= 0),
  answered_count integer not null check (answered_count >= 0),
  strong_count integer not null default 0,
  weak_count integer not null default 0,
  criteria_scores jsonb not null default '{}',
  score_distribution jsonb not null default '[]',
  summary text not null default '',
  strengths jsonb not null default '[]',
  weaknesses jsonb not null default '[]',
  areas_to_improve jsonb not null default '[]',
  study_topics jsonb not null default '[]',
  ai_summary_generated boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists reports_user_idx on public.interview_reports (user_id, created_at desc);

-- 9. skill_performance -------------------------------------------------------
create table if not exists public.skill_performance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  interview_id uuid not null references public.interviews(id) on delete cascade,
  skill text not null,
  average_score numeric(5,2) not null check (average_score between 0 and 100),
  question_count integer not null check (question_count > 0),
  created_at timestamptz not null default now(),
  unique (interview_id, skill)
);
create index if not exists skill_perf_user_idx on public.skill_performance (user_id, skill);

-- 10. recommendations --------------------------------------------------------
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null,
  priority smallint not null check (priority > 0),
  reason text not null default '',
  average_score numeric(5,2) check (average_score between 0 and 100),
  missing_concepts jsonb not null default '[]',
  subtopics jsonb not null default '[]',
  practice_questions jsonb not null default '[]',
  status text not null default 'active' check (status in ('active', 'dismissed', 'improved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, topic)
);
create index if not exists recs_user_idx on public.recommendations (user_id, status, priority);
create trigger recommendations_updated before update on public.recommendations
  for each row execute function public.set_updated_at();
