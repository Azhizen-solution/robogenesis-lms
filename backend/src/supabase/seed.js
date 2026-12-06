export const SEED_AVATARS = [
  "bot:ocean", "cat:grape", "fox:sunny", "owl:mint", "dino:peach", "panda:berry",
  "bunny:ocean", "lion:mint", "frog:sunny", "unicorn:grape", "penguin:ocean", "dolphin:peach"
];

export const DEFAULT_RUNTIME_SETTINGS = {
  schoolSettings: { levelLabel: "Grade", board: "CBSE", promotionScheduled: false },
  courseTitle: "Robotics Curriculum",
  weekLessons: 0,
  thr: 520,
  attSent: false,
  stock: 0,
  boardOn: true,
  chal: null,
  warReq: null,
  compAlert: null,
  dismissedCompAlerts: {},
  doneChallenge: {},
  quiz: { ans: {}, graded: false, score: 0 },
  robot: { stage: 0, parts: {}, fixed: {} },
  bchat: [],
  planDone: {},
  backlog: [],
  repSched: {},
  offline: {},
  sectionRegisterDone: {}
};

export async function ensureSeeded(sb) {
  const { data: existing } = await sb.from("lms_settings").select("key").eq("key", "runtime").maybeSingle();
  if (!existing) {
    await sb.from("lms_settings").upsert({
      key: "runtime",
      value: DEFAULT_RUNTIME_SETTINGS,
      updated_at: new Date().toISOString()
    }, { onConflict: "key" });
  }
}
