-- Robogenesis LMS PostgreSQL Schema + RLS + Storage Bucket

CREATE TABLE IF NOT EXISTS public.lms_users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role TEXT NOT NULL,
  label TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  student_code TEXT UNIQUE,
  pin_hash TEXT,
  sub_label TEXT NOT NULL DEFAULT '',
  school_name TEXT NOT NULL DEFAULT 'Greenfield Public School',
  suspended BOOLEAN NOT NULL DEFAULT FALSE,
  theme TEXT NOT NULL DEFAULT 'auto',
  language TEXT NOT NULL DEFAULT 'English',
  notif_email BOOLEAN NOT NULL DEFAULT TRUE,
  notif_wa BOOLEAN NOT NULL DEFAULT TRUE,
  notif_digest BOOLEAN NOT NULL DEFAULT TRUE,
  video_quality TEXT NOT NULL DEFAULT 'Data saver (360p)',
  weekly_goal_min INTEGER NOT NULL DEFAULT 60,
  avatar TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lms_schools (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  city TEXT NOT NULL,
  students_count INTEGER NOT NULL DEFAULT 0,
  active_pct INTEGER NOT NULL DEFAULT 0,
  completion_pct INTEGER NOT NULL DEFAULT 0,
  lead_mentor TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.lms_classes (
  code TEXT PRIMARY KEY,
  grade INTEGER NOT NULL,
  section TEXT NOT NULL DEFAULT '',
  mentor_name TEXT NOT NULL DEFAULT 'Unassigned',
  medium TEXT NOT NULL DEFAULT 'English',
  capacity INTEGER NOT NULL DEFAULT 40,
  room TEXT NOT NULL DEFAULT 'Lab 1',
  is_live INTEGER NOT NULL DEFAULT 0,
  comp_pct INTEGER NOT NULL DEFAULT 60,
  att_pct INTEGER NOT NULL DEFAULT 90,
  risk_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.lms_students (
  admission_no TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  class_code TEXT NOT NULL,
  roll INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Active',
  parent_contact TEXT NOT NULL DEFAULT '',
  me BOOLEAN NOT NULL DEFAULT FALSE,
  new BOOLEAN NOT NULL DEFAULT FALSE,
  progress INTEGER NOT NULL DEFAULT 0,
  quiz_avg INTEGER NOT NULL DEFAULT 0,
  last_active_days INTEGER NOT NULL DEFAULT 0,
  xp INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  week_xp INTEGER NOT NULL DEFAULT 0,
  badges_count INTEGER NOT NULL DEFAULT 0,
  projects_count INTEGER NOT NULL DEFAULT 0,
  attendance_history TEXT NOT NULL DEFAULT 'PPPPPPPP',
  sk JSONB NOT NULL DEFAULT '[50,50,50,50,50,50]'::jsonb,
  high_fives INTEGER NOT NULL DEFAULT 0,
  avatar TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.lms_staff (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active'
);

CREATE TABLE IF NOT EXISTS public.lms_library_projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  grade INTEGER NOT NULL,
  mode TEXT NOT NULL DEFAULT 'both',
  difficulty TEXT NOT NULL DEFAULT 'Medium',
  max_xp INTEGER NOT NULL DEFAULT 100,
  category TEXT NOT NULL DEFAULT 'Building',
  tools TEXT NOT NULL DEFAULT '',
  components TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  expected_output TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  file_path TEXT NOT NULL DEFAULT '',
  assigned_to TEXT NOT NULL DEFAULT 'none',
  targets JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT NOT NULL DEFAULT 'Robogenesis Curriculum',
  created_role TEXT NOT NULL DEFAULT 'hq',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lms_competitions (
  id TEXT PRIMARY KEY,
  n TEXT NOT NULL,
  date TEXT NOT NULL,
  venue TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'Robotics',
  deadline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  grades TEXT NOT NULL DEFAULT 'Grades 5–10',
  interested JSONB NOT NULL DEFAULT '[]'::jsonb,
  registered JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.lms_newsletter_posts (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'announcement',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  author_label TEXT NOT NULL DEFAULT '',
  school_name TEXT NOT NULL DEFAULT 'All Partner Schools',
  media_name TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL DEFAULT '',
  media_kind TEXT NOT NULL DEFAULT '',
  reactions JSONB NOT NULL DEFAULT '{}'::jsonb,
  comments JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.lms_war_rooms (
  id TEXT PRIMARY KEY,
  comp TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'live',
  team JSONB NOT NULL DEFAULT '[]'::jsonb,
  roles JSONB NOT NULL DEFAULT '{}'::jsonb,
  focus TEXT NOT NULL DEFAULT '',
  list JSONB NOT NULL DEFAULT '[]'::jsonb,
  logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  chat JSONB NOT NULL DEFAULT '[]'::jsonb,
  xp_got JSONB NOT NULL DEFAULT '{}'::jsonb,
  result TEXT,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.lms_submissions (
  id TEXT PRIMARY KEY,
  who TEXT NOT NULL,
  assignment_id TEXT,
  library_project_id TEXT,
  title TEXT NOT NULL,
  when_label TEXT NOT NULL DEFAULT 'Just now',
  ext BOOLEAN NOT NULL DEFAULT FALSE,
  build_mode TEXT,
  sw TEXT,
  url TEXT,
  file_name TEXT,
  file_path TEXT,
  media_files JSONB NOT NULL DEFAULT '[]'::jsonb,
  components_used TEXT NOT NULL DEFAULT '',
  text TEXT,
  grade JSONB,
  earned_xp INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.lms_state (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_students_class ON public.lms_students(class_code);
CREATE INDEX IF NOT EXISTS idx_lms_submissions_lib ON public.lms_submissions(library_project_id);
CREATE INDEX IF NOT EXISTS idx_lms_submissions_asg ON public.lms_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_lms_war_status ON public.lms_war_rooms(status);

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'lms_users','lms_schools','lms_classes','lms_students','lms_staff',
    'lms_library_projects','lms_competitions','lms_newsletter_posts',
    'lms_war_rooms','lms_submissions','lms_state'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated;', tbl);
  END LOOP;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES ('lms-uploads', 'lms-uploads', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

DROP POLICY IF EXISTS "Public read lms-uploads" ON storage.objects;
CREATE POLICY "Public read lms-uploads"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'lms-uploads');
