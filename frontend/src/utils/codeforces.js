import { hash, avg } from './helpers';

export const CF_TIERS = [
  { min: 2400, name: 'Grandmaster', short: 'GM', color: '#DC2626', chip: 'bad' },
  { min: 2100, name: 'Master', short: 'M', color: '#EA580C', chip: 'warn' },
  { min: 1900, name: 'Candidate Master', short: 'CM', color: '#9333EA', chip: 'acc' },
  { min: 1600, name: 'Expert', short: 'EXP', color: '#2563EB', chip: 'info' },
  { min: 1400, name: 'Specialist', short: 'SPEC', color: '#0891B2', chip: 'acc' },
  { min: 1200, name: 'Pupil', short: 'PUP', color: '#16A34A', chip: 'good' },
  { min: 0, name: 'Newbie', short: 'NEW', color: '#64748B', chip: '' }
];

export function getCfTier(rating) {
  return CF_TIERS.find(t => rating >= t.min) || CF_TIERS[CF_TIERS.length - 1];
}

export function makeHandle(name = '') {
  const parts = String(name).trim().toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
  if (!parts.length) return 'coder_01';
  if (parts.length === 1) return parts[0];
  return `${parts[0]}_${parts[1][0]}`;
}

export const CONTEST_PROBLEMS = [
  { code: 'A', title: 'IR Threshold Calibration', pts: 500, topic: 'Sensors' },
  { code: 'B', title: 'Sensor Quiz Sprint', pts: 1000, topic: 'Logic' },
  { code: 'C', title: 'Rookie Line Follower', pts: 1500, topic: 'Control' },
  { code: 'D', title: 'Circuit & Code Build', pts: 2000, topic: 'Hardware' },
  { code: 'E', title: 'Pro Lap Speed Run', pts: 2500, topic: 'Optimization' }
];

export function computeCfStats(s, state = null) {
  const skillAvg = avg(s.sk || [50, 50, 50, 50, 50, 50]);
  const raw = Math.round(780 + (s.xp || 0) * 0.62 + (s.quiz_avg || 0) * 3.1 + (s.badges_count || 0) * 45 + (s.projects_count || 0) * 35 + skillAvg * 1.4);
  const rating = Math.max(850, Math.min(2650, raw));
  const deltaRaw = Math.round(((s.week_xp || 0) - 85) * 0.42 + (s.streak || 0) * 3 - (s.last_active_days >= 5 ? 28 : 0));
  const delta = deltaRaw === 0 ? 12 : deltaRaw;
  const maxRating = Math.max(rating, rating + (delta < 0 ? Math.abs(delta) + 18 : 24));
  const tier = getCfTier(rating);
  const maxTier = getCfTier(maxRating);

  // Build 6-round rating history ending cleanly at current rating
  const h = hash(s.name || s.admission_no || 'cf');
  const start = Math.max(800, rating - Math.max(80, Math.round((s.xp || 400) * 0.25)));
  const history = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const jitter = i === 5 ? 0 : ((h * (i + 3)) % 61) - 30;
    const val = i === 5 ? rating : Math.round(start + (rating - start) * t + jitter);
    history.push({
      round: `Round #${i + 4}`,
      date: ['19 Oct', '26 Oct', '2 Nov', '9 Nov', '16 Nov', '23 Nov'][i],
      rating: val,
      rank: Math.max(1, Math.min(12, 13 - Math.round((val - 800) / 130)))
    });
  }

  // Contest Problem Grid A-E
  const kv = state?.kv || {};
  const submissions = state?.submissions || [];
  const cals = state?.calibrations || [];
  const solveGrid = CONTEST_PROBLEMS.map((prob, idx) => {
    if (s.me && kv) {
      if (idx === 0) {
        const done = cals.length > 0;
        return done ? { ok: true, tries: 1, time: '00:09', pts: prob.pts } : { ok: false, tries: 0, time: '', pts: 0 };
      }
      if (idx === 1) {
        const passed = kv.quiz?.graded && kv.quiz?.score >= 2;
        return passed ? { ok: true, tries: kv.quiz.score === 3 ? 1 : 2, time: '00:18', pts: prob.pts - (kv.quiz.score === 3 ? 0 : 50) } : kv.quiz?.graded ? { ok: false, tries: 1, time: '', pts: 0 } : { ok: false, tries: 0, time: '', pts: 0 };
      }
      if (idx === 2) {
        return kv.doneChallenge?.rookie ? { ok: true, tries: 1, time: '00:31', pts: prob.pts - 40 } : { ok: false, tries: 0, time: '', pts: 0 };
      }
      if (idx === 3) {
        const extDone = submissions.some(x => x.who === s.name && x.ext);
        return extDone ? { ok: true, tries: 2, time: '00:46', pts: prob.pts - 120 } : { ok: false, tries: 1, time: '', pts: 0 };
      }
      if (idx === 4) {
        return kv.doneChallenge?.pro ? { ok: true, tries: 1, time: '01:08', pts: prob.pts - 180 } : { ok: false, tries: 0, time: '', pts: 0 };
      }
    }

    const seedScore = (s.progress || 0) + (s.quiz_avg || 0) * 0.4 - idx * 24 + ((h + idx * 17) % 21) - 10;
    if (seedScore >= 42) {
      const tries = ((h + idx) % 3) === 0 ? 2 : 1;
      const mins = 8 + idx * 14 + ((h + idx * 5) % 11);
      const hh = String(Math.floor(mins / 60)).padStart(2, '0');
      const mm = String(mins % 60).padStart(2, '0');
      return {
        ok: true,
        tries,
        time: `${hh}:${mm}`,
        pts: Math.max(Math.round(prob.pts * 0.45), prob.pts - mins * 4 - (tries - 1) * 50)
      };
    }
    if (seedScore >= 24) {
      return { ok: false, tries: 1 + ((h + idx) % 2), time: '', pts: 0 };
    }
    return { ok: false, tries: 0, time: '', pts: 0 };
  });

  const solvedCount = solveGrid.filter(x => x.ok).length;
  const contestScore = solveGrid.reduce((acc, x) => acc + x.pts, 0);
  const penalty = solveGrid.reduce((acc, x, i) => {
    if (!x.ok) return acc;
    const [hh, mm] = x.time.split(':').map(Number);
    return acc + hh * 60 + mm + (x.tries - 1) * 10;
  }, 0);

  return {
    handle: makeHandle(s.name),
    rating,
    maxRating,
    delta,
    tier,
    maxTier,
    history,
    solveGrid,
    solvedCount,
    contestScore,
    penalty
  };
}
