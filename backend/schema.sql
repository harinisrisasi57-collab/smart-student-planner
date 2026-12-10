-- ==========================================================
-- StudyFlow — Supabase PostgreSQL Schema (No-Auth Open Workspace)
-- Run this SQL once in your Supabase Dashboard -> SQL Editor
-- ==========================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. Daily Tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  date date not null,
  priority text not null default 'Medium' check (priority in ('High', 'Medium', 'Low')),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Weekly Timetable
create table if not exists public.timetable (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  day text not null check (day in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
  start_time text not null,
  end_time text not null,
  room text default '',
  created_at timestamptz not null default now()
);

-- 3. Assignments
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subject text not null,
  deadline date not null,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Exams
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subject text not null,
  date date not null,
  notes text default '',
  created_at timestamptz not null default now()
);

-- 5. Study Notes
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subject text default '',
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Attendance Tracker
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  total_classes integer not null default 0 check (total_classes >= 0),
  attended_classes integer not null default 0 check (attended_classes >= 0),
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Study Sessions (for Analytics)
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  duration_minutes integer not null check (duration_minutes > 0),
  date date not null,
  notes text default '',
  created_at timestamptz not null default now()
);

-- 8. Study Materials (PDFs + Extracted Text)
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subject text not null,
  description text default '',
  file_name text not null,
  file_size_bytes integer not null default 0,
  storage_path text default '',
  file_url text not null,
  extracted_text text default '',
  created_at timestamptz not null default now()
);

-- 9. Material Chunks (for RAG retrieval)
create table if not exists public.material_chunks (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  embedding jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_material_chunks_material_id on public.material_chunks(material_id);

-- 10. Sensei AI Chat History
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('user', 'assistant')),
  mode text not null default 'qa',
  subject text default 'General',
  content text not null,
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 11. Smart Reminders
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'custom',
  remind_at timestamptz not null,
  message text default '',
  repeat_daily boolean not null default false,
  is_completed boolean not null default false,
  notified boolean not null default false,
  created_at timestamptz not null default now()
);

-- 12. AI Quizzes
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  topic text not null,
  difficulty text not null default 'Medium',
  question_count integer not null default 5,
  questions jsonb not null default '[]'::jsonb,
  submitted boolean not null default false,
  score integer not null default 0,
  percentage integer not null default 0,
  created_at timestamptz not null default now()
);
