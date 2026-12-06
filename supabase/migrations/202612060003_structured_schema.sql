-- Clean Structured Relational PostgreSQL Schema for Robogenesis LMS (Replaces messy lms_state JSON dump)

DROP TABLE IF EXISTS public.lms_state CASCADE;
DROP TABLE IF EXISTS public.lms_submissions CASCADE;
DROP TABLE IF EXISTS public.lms_war_room_messages CASCADE;
DROP TABLE IF EXISTS public.lms_war_room_logs CASCADE;
DROP TABLE IF EXISTS public.lms_war_room_tasks CASCADE;
DROP TABLE IF EXISTS public.lms_war_room_members CASCADE;
DROP TABLE IF EXISTS public.lms_war_rooms CASCADE;
DROP TABLE IF EXISTS public.lms_newsletter_comments CASCADE;
DROP TABLE IF EXISTS public.lms_newsletter_posts CASCADE;
DROP TABLE IF EXISTS public.lms_competition_entries CASCADE;
DROP TABLE IF EXISTS public.lms_competitions CASCADE;
DROP TABLE IF EXISTS public.lms_messages CASCADE;
DROP TABLE IF EXISTS public.lms_message_threads CASCADE;
DROP TABLE IF EXISTS public.lms_recording_notes CASCADE;
DROP TABLE IF EXISTS public.lms_recordings CASCADE;
DROP TABLE IF EXISTS public.lms_attendance CASCADE;
DROP TABLE IF EXISTS public.lms_sessions CASCADE;
DROP TABLE IF EXISTS public.lms_assignments CASCADE;
DROP TABLE IF EXISTS public.lms_kits CASCADE;
DROP TABLE IF EXISTS public.lms_teams CASCADE;
DROP TABLE IF EXISTS public.lms_tasks CASCADE;
DROP TABLE IF EXISTS public.lms_support_tickets CASCADE;
DROP TABLE IF EXISTS public.lms_notifications CASCADE;
DROP TABLE IF EXISTS public.lms_audit_logs CASCADE;
DROP TABLE IF EXISTS public.lms_course_lessons CASCADE;
DROP TABLE IF EXISTS public.lms_course_modules CASCADE;
DROP TABLE IF EXISTS public.lms_badges CASCADE;
DROP TABLE IF EXISTS public.lms_consents CASCADE;
DROP TABLE IF EXISTS public.lms_data_requests CASCADE;
DROP TABLE IF EXISTS public.lms_sensor_calibrations CASCADE;
DROP TABLE IF EXISTS public.lms_content_blocks CASCADE;
DROP TABLE IF EXISTS public.lms_content_pipeline CASCADE;
DROP TABLE IF EXISTS public.lms_settings CASCADE;
DROP TABLE IF EXISTS public.lms_library_projects CASCADE;
DROP TABLE IF EXISTS public.lms_staff CASCADE;
DROP TABLE IF EXISTS public.lms_students CASCADE;
DROP TABLE IF EXISTS public.lms_classes CASCADE;
DROP TABLE IF EXISTS public.lms_users CASCADE;
DROP TABLE IF EXISTS public.lms_schools CASCADE;

-- 1. Partner Schools
CREATE TABLE public.lms_schools (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  board TEXT NOT NULL DEFAULT 'CBSE',
  level_label TEXT NOT NULL DEFAULT 'Grade',
  promotion_scheduled BOOLEAN NOT NULL DEFAULT FALSE,
  students_count INTEGER NOT NULL DEFAULT 0,
  active_pct INTEGER NOT NULL DEFAULT 0,
  completion_pct INTEGER NOT NULL DEFAULT 0,
  lead_mentor TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. User Accounts (Login / Sign Up)
CREATE TABLE public.lms_users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('student', 'parent', 'mentor', 'admin', 'hq')),
  label TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  student_code TEXT UNIQUE,
  pin_hash TEXT,
  sub_label TEXT NOT NULL DEFAULT '',
  school_name TEXT REFERENCES public.lms_schools(name) ON UPDATE CASCADE ON DELETE SET NULL,
  suspended BOOLEAN NOT NULL DEFAULT FALSE,
  theme TEXT NOT NULL DEFAULT 'light',
  language TEXT NOT NULL DEFAULT 'English',
  notif_email BOOLEAN NOT NULL DEFAULT TRUE,
  notif_wa BOOLEAN NOT NULL DEFAULT TRUE,
  notif_digest BOOLEAN NOT NULL DEFAULT TRUE,
  video_quality TEXT NOT NULL DEFAULT 'Data saver (360p)',
  weekly_goal_min INTEGER NOT NULL DEFAULT 60,
  avatar TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Classes & Sections
CREATE TABLE public.lms_classes (
  code TEXT PRIMARY KEY,
  school_name TEXT REFERENCES public.lms_schools(name) ON UPDATE CASCADE ON DELETE SET NULL,
  grade INTEGER NOT NULL,
  section TEXT NOT NULL DEFAULT '',
  mentor_name TEXT NOT NULL DEFAULT 'Unassigned',
  medium TEXT NOT NULL DEFAULT 'English',
  capacity INTEGER NOT NULL DEFAULT 40,
  room TEXT NOT NULL DEFAULT 'Lab 1',
  is_live INTEGER NOT NULL DEFAULT 0,
  comp_pct INTEGER NOT NULL DEFAULT 0,
  att_pct INTEGER NOT NULL DEFAULT 0,
  risk_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Students
CREATE TABLE public.lms_students (
  admission_no TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  class_code TEXT REFERENCES public.lms_classes(code) ON UPDATE CASCADE ON DELETE SET NULL,
  school_name TEXT REFERENCES public.lms_schools(name) ON UPDATE CASCADE ON DELETE SET NULL,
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
  attendance_history TEXT NOT NULL DEFAULT '',
  sk JSONB NOT NULL DEFAULT '[0,0,0,0,0,0]'::jsonb,
  high_fives INTEGER NOT NULL DEFAULT 0,
  avatar TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Staff & Trainers
CREATE TABLE public.lms_staff (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  school_name TEXT REFERENCES public.lms_schools(name) ON UPDATE CASCADE ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Project Library
CREATE TABLE public.lms_library_projects (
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
  created_by TEXT NOT NULL DEFAULT '',
  created_role TEXT NOT NULL DEFAULT 'hq',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Assignments
CREATE TABLE public.lms_assignments (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  due_date TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  submission_id TEXT,
  audience_type TEXT NOT NULL DEFAULT 'all',
  targets JSONB NOT NULL DEFAULT '[]'::jsonb,
  priority TEXT NOT NULL DEFAULT 'Normal',
  is_external BOOLEAN NOT NULL DEFAULT FALSE,
  return_reason TEXT,
  student_status TEXT NOT NULL DEFAULT 'Not started',
  draft_text TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL DEFAULT 0
);

-- 8. Student Project & Assignment Submissions
CREATE TABLE public.lms_submissions (
  id TEXT PRIMARY KEY,
  who TEXT NOT NULL,
  assignment_id TEXT REFERENCES public.lms_assignments(id) ON DELETE SET NULL,
  library_project_id TEXT REFERENCES public.lms_library_projects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  when_label TEXT NOT NULL DEFAULT 'Just now',
  ext BOOLEAN NOT NULL DEFAULT FALSE,
  build_mode TEXT,
  sw TEXT,
  url TEXT,
  file_name TEXT NOT NULL DEFAULT '',
  file_path TEXT NOT NULL DEFAULT '',
  media_files JSONB NOT NULL DEFAULT '[]'::jsonb,
  components_used TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL DEFAULT '',
  grade JSONB,
  earned_xp INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL DEFAULT 0
);

-- 9. Competitions & Entries
CREATE TABLE public.lms_competitions (
  id TEXT PRIMARY KEY,
  n TEXT NOT NULL,
  date TEXT NOT NULL,
  venue TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'Robotics',
  deadline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  grades TEXT NOT NULL DEFAULT 'Grades 5–10',
  updated_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_competition_entries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  competition_id TEXT NOT NULL REFERENCES public.lms_competitions(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  class_code TEXT NOT NULL DEFAULT '',
  preferred_role TEXT NOT NULL DEFAULT 'Builder / Coder',
  contact TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  is_interested BOOLEAN NOT NULL DEFAULT TRUE,
  is_registered BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL DEFAULT 0,
  UNIQUE (competition_id, student_name)
);

-- 10. War Rooms (Normalized Members, Checklist Tasks, Practice Logs, Chat)
CREATE TABLE public.lms_war_rooms (
  id TEXT PRIMARY KEY,
  comp TEXT NOT NULL REFERENCES public.lms_competitions(id) ON DELETE CASCADE,
  team_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'closed')),
  focus TEXT NOT NULL DEFAULT '',
  result TEXT,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_war_room_members (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  war_room_id TEXT NOT NULL REFERENCES public.lms_war_rooms(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  team_role TEXT NOT NULL DEFAULT 'Builder',
  UNIQUE (war_room_id, student_name)
);

CREATE TABLE public.lms_war_room_tasks (
  id TEXT PRIMARY KEY,
  war_room_id TEXT NOT NULL REFERENCES public.lms_war_rooms(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  done BOOLEAN NOT NULL DEFAULT FALSE,
  done_by TEXT NOT NULL DEFAULT '',
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_war_room_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  war_room_id TEXT NOT NULL REFERENCES public.lms_war_rooms(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  when_label TEXT NOT NULL DEFAULT 'Today',
  lap_sec NUMERIC(6, 1) NOT NULL,
  runs INTEGER NOT NULL DEFAULT 1,
  lost INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_war_room_messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  war_room_id TEXT NOT NULL REFERENCES public.lms_war_rooms(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  body TEXT NOT NULL,
  time_label TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL DEFAULT 0
);

-- 11. Newsletter & Community Chat
CREATE TABLE public.lms_newsletter_posts (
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
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_newsletter_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES public.lms_newsletter_posts(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  author_label TEXT NOT NULL DEFAULT '',
  school_name TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  time_label TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL DEFAULT 0
);

-- 12. Robotics Kits Inventory
CREATE TABLE public.lms_kits (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_name TEXT UNIQUE NOT NULL,
  kit_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Issued',
  note TEXT NOT NULL DEFAULT '',
  updated_at BIGINT NOT NULL DEFAULT 0
);

-- 13. Class Teams
CREATE TABLE public.lms_teams (
  name TEXT PRIMARY KEY,
  class_code TEXT REFERENCES public.lms_classes(code) ON UPDATE CASCADE ON DELETE SET NULL,
  members JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- 14. Sessions & Attendance
CREATE TABLE public.lms_sessions (
  n INTEGER PRIMARY KEY,
  d TEXT NOT NULL,
  tm TEXT NOT NULL DEFAULT '4:00 PM',
  topic TEXT NOT NULL,
  room TEXT NOT NULL DEFAULT 'Lab 1',
  x BOOLEAN NOT NULL DEFAULT FALSE,
  moved TEXT
);

CREATE TABLE public.lms_attendance (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_date TEXT NOT NULL,
  class_code TEXT NOT NULL DEFAULT '',
  student_admission_no TEXT NOT NULL DEFAULT '',
  student_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'P',
  present BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at BIGINT NOT NULL DEFAULT 0,
  UNIQUE (session_date, class_code, student_name)
);

-- 15. Recorded Sessions & Video Notes
CREATE TABLE public.lms_recordings (
  id TEXT PRIMARY KEY,
  sess INTEGER NOT NULL,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  dur INTEGER NOT NULL DEFAULT 45,
  pub BOOLEAN NOT NULL DEFAULT TRUE,
  src TEXT NOT NULL DEFAULT 'Class recording',
  res JSONB NOT NULL DEFAULT '[]'::jsonb,
  ch JSONB NOT NULL DEFAULT '[]'::jsonb,
  watch_pos INTEGER NOT NULL DEFAULT 0,
  watch_done BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_recording_notes (
  id BIGINT PRIMARY KEY,
  recording_id TEXT NOT NULL REFERENCES public.lms_recordings(id) ON DELETE CASCADE,
  at_sec INTEGER NOT NULL DEFAULT 0,
  text TEXT NOT NULL
);

-- 16. Direct & Announcement Messaging Threads
CREATE TABLE public.lms_message_threads (
  id TEXT PRIMARY KEY,
  thread_key TEXT,
  kind TEXT NOT NULL DEFAULT 'dm',
  author_role TEXT,
  title TEXT NOT NULL,
  aud TEXT,
  members JSONB NOT NULL DEFAULT '[]'::jsonb,
  unread JSONB NOT NULL DEFAULT '{}'::jsonb,
  seen JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_ts BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES public.lms_message_threads(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  body TEXT NOT NULL,
  time_label TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL DEFAULT 0
);

-- 17. Curriculum Modules & Lessons
CREATE TABLE public.lms_course_modules (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  lock_label TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_course_lessons (
  id TEXT PRIMARY KEY,
  module_id TEXT NOT NULL REFERENCES public.lms_course_modules(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  duration_min INTEGER,
  done BOOLEAN NOT NULL DEFAULT FALSE,
  kind TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 18. Badges, Consents, Data Requests
CREATE TABLE public.lms_badges (
  id TEXT PRIMARY KEY,
  t TEXT NOT NULL,
  d TEXT NOT NULL,
  unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  ic TEXT NOT NULL DEFAULT 'award',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_consents (
  id TEXT PRIMARY KEY,
  t TEXT NOT NULL,
  d TEXT NOT NULL,
  req BOOLEAN NOT NULL DEFAULT FALSE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_data_requests (
  id BIGINT PRIMARY KEY,
  kind TEXT NOT NULL,
  requested_by TEXT NOT NULL,
  requested_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Queued'
);

-- 19. Tasks, Support Tickets, Notifications, Audit Logs
CREATE TABLE public.lms_tasks (
  id TEXT PRIMARY KEY,
  t TEXT NOT NULL,
  d TEXT NOT NULL DEFAULT '',
  from_role TEXT NOT NULL,
  to_role TEXT NOT NULL,
  due TEXT NOT NULL,
  prio TEXT NOT NULL DEFAULT 'Normal',
  st TEXT NOT NULL DEFAULT 'Open',
  auto_rule TEXT,
  auto_note TEXT,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_support_tickets (
  id TEXT PRIMARY KEY,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  sch TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'Question',
  subj TEXT NOT NULL,
  body TEXT NOT NULL,
  st TEXT NOT NULL DEFAULT 'Open',
  time_label TEXT NOT NULL DEFAULT 'Today',
  qty INTEGER,
  replies JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_notifications (
  id BIGINT PRIMARY KEY,
  target_role TEXT NOT NULL,
  ic TEXT NOT NULL DEFAULT 'bell',
  t TEXT NOT NULL,
  d TEXT NOT NULL DEFAULT '',
  v TEXT NOT NULL DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE public.lms_audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  time_label TEXT NOT NULL,
  actor TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at BIGINT NOT NULL DEFAULT 0
);

-- 20. Lab Calibrations, Content Studio, Scalar Settings
CREATE TABLE public.lms_sensor_calibrations (
  id BIGINT PRIMARY KEY,
  f INTEGER NOT NULL,
  l INTEGER NOT NULL,
  when_label TEXT NOT NULL DEFAULT 'Today'
);

CREATE TABLE public.lms_content_blocks (
  id BIGINT PRIMARY KEY,
  k TEXT NOT NULL,
  t TEXT NOT NULL,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE public.lms_content_pipeline (
  id BIGINT PRIMARY KEY,
  t TEXT NOT NULL,
  st TEXT NOT NULL DEFAULT 'Draft'
);

CREATE TABLE public.lms_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast queries
CREATE INDEX idx_lms_users_school ON public.lms_users(school_name);
CREATE INDEX idx_lms_students_class ON public.lms_students(class_code);
CREATE INDEX idx_lms_submissions_lib ON public.lms_submissions(library_project_id);
CREATE INDEX idx_lms_submissions_asg ON public.lms_submissions(assignment_id);
CREATE INDEX idx_lms_comp_entries_comp ON public.lms_competition_entries(competition_id);
CREATE INDEX idx_lms_war_status ON public.lms_war_rooms(status);
CREATE INDEX idx_lms_war_members_room ON public.lms_war_room_members(war_room_id);
CREATE INDEX idx_lms_messages_thread ON public.lms_messages(thread_id);
CREATE INDEX idx_lms_notifications_role ON public.lms_notifications(target_role);
CREATE INDEX idx_lms_audit_created ON public.lms_audit_logs(created_at DESC);

-- Enable Row-Level Security on every table (accessed exclusively via service_role on Render backend)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'lms_schools','lms_users','lms_classes','lms_students','lms_staff',
    'lms_library_projects','lms_assignments','lms_submissions',
    'lms_competitions','lms_competition_entries',
    'lms_war_rooms','lms_war_room_members','lms_war_room_tasks','lms_war_room_logs','lms_war_room_messages',
    'lms_newsletter_posts','lms_newsletter_comments',
    'lms_kits','lms_teams','lms_sessions','lms_attendance',
    'lms_recordings','lms_recording_notes','lms_message_threads','lms_messages',
    'lms_course_modules','lms_course_lessons','lms_badges','lms_consents','lms_data_requests',
    'lms_tasks','lms_support_tickets','lms_notifications','lms_audit_logs',
    'lms_sensor_calibrations','lms_content_blocks','lms_content_pipeline','lms_settings'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated;', tbl);
  END LOOP;
END $$;

-- Initial clean baseline rows (settings, badges, consents)
INSERT INTO public.lms_badges (id, t, d, unlocked, ic, sort_order) VALUES
  ('first', 'First light', 'Blinked your first LED', FALSE, 'bolt', 1),
  ('motor', 'Motor mover', 'Drove a robot forward', FALSE, 'play', 2),
  ('line', 'Line follower', 'Finish the Rookie lap', FALSE, 'flag', 3),
  ('pro', 'Speed demon', 'Finish the Pro lap', FALSE, 'star', 4),
  ('debug', 'Bug hunter', 'Fix a failing program', FALSE, 'check', 5),
  ('team', 'Team builder', 'Finish a team project', FALSE, 'users', 6);

INSERT INTO public.lms_consents (id, t, d, req, enabled, sort_order) VALUES
  ('record', 'Learning records', 'Lessons, quiz scores, grades and attendance. Needed to run the course.', TRUE, TRUE, 1),
  ('analytics', 'Progress insights and nudges', 'Uses activity to flag who needs help and to send reminders.', FALSE, TRUE, 2),
  ('msg', 'Updates by WhatsApp or SMS', 'Weekly digest and absence alerts to your registered mobile number.', FALSE, TRUE, 3),
  ('media', 'Photos and videos of projects', 'Shown in the portfolio and to the class.', FALSE, FALSE, 4),
  ('ai', 'RoboBuddy hints', 'Automatic hints inside lessons. Personal details are removed first.', FALSE, TRUE, 5),
  ('board', 'Class leaderboard', 'Shows first name and XP to classmates.', FALSE, TRUE, 6);

INSERT INTO public.lms_settings (key, value) VALUES
  ('runtime', '{
    "schoolSettings": {"levelLabel": "Grade", "board": "CBSE", "promotionScheduled": false},
    "courseTitle": "Robotics Curriculum",
    "weekLessons": 0,
    "thr": 520,
    "attSent": false,
    "stock": 0,
    "boardOn": true,
    "chal": null,
    "warReq": null,
    "compAlert": null,
    "dismissedCompAlerts": {},
    "doneChallenge": {},
    "quiz": {"ans": {}, "graded": false, "score": 0},
    "robot": {"stage": 0, "parts": {}, "fixed": {}},
    "bchat": [],
    "planDone": {},
    "backlog": [],
    "repSched": {},
    "offline": {},
    "sectionRegisterDone": {}
  }'::jsonb);
