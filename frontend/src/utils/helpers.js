export function getTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export const TODAY = getTodayIso();
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const SKILLS = ['Sensors', 'Motors', 'Loops', 'Logic', 'Debugging', 'Building'];
export const ME_NAME = '';
export const MENTOR_NAME = '';

export const NAV_BY_ROLE = {
  student: [
    ['home', 'Home', 'home'],
    ['course', 'My course', 'book'],
    ['projects', 'Project Library', 'lab'],
    ['coach', 'AI coach', 'spark'],
    ['robot', 'My robot', 'gear'],
    ['work', 'My work', 'upload'],
    ['recordings', 'Recordings', 'play'],
    ['board', 'Leaderboard', 'podium'],
    ['comps', 'Competitions', 'trophy'],
    ['newsletter', 'Newsletter', 'mega'],
    ['assign', 'Assignments', 'clip'],
    ['schedule', 'Schedule', 'cal'],
    ['messages', 'Messages', 'inbox'],
    ['portfolio', 'Portfolio', 'award'],
    ['profile', 'My Profile', 'user']
  ],
  parent: [
    ['home', 'Overview', 'home'],
    ['coach', 'Help at home', 'spark'],
    ['report', 'Term report', 'file'],
    ['recordings', 'Recordings', 'play'],
    ['schedule', 'Schedule', 'cal'],
    ['newsletter', 'Newsletter', 'mega'],
    ['messages', 'Messages', 'inbox'],
    ['consent', 'Consent centre', 'shield']
  ],
  mentor: [
    ['class', 'Class 7B', 'users'],
    ['sections', 'My sections', 'users'],
    ['projects', 'Project Library', 'lab'],
    ['copilot', 'AI copilot', 'spark'],
    ['attendance', 'Attendance', 'cal'],
    ['recordings', 'Recordings', 'play'],
    ['assign', 'Assignments', 'file'],
    ['grading', 'Evaluation', 'clip'],
    ['board', 'Leaderboard', 'podium'],
    ['comps', 'Competitions', 'trophy'],
    ['war', 'War Room', 'flag'],
    ['newsletter', 'Newsletter', 'mega'],
    ['schedule', 'Schedule', 'cal'],
    ['kits', 'Kits', 'box'],
    ['tasks', 'Tasks', 'list'],
    ['announce', 'Messages', 'inbox']
  ],
  admin: [
    ['school', 'School dashboard', 'chart'],
    ['insights', 'AI insights', 'spark'],
    ['projects', 'Project Library', 'lab'],
    ['classes', 'Classes', 'list'],
    ['structure', 'Grades and sections', 'list'],
    ['allot', 'Allotments', 'gear'],
    ['board', 'Leaderboard', 'podium'],
    ['comps', 'Competitions', 'trophy'],
    ['war', 'War Room', 'flag'],
    ['newsletter', 'Newsletter', 'mega'],
    ['people', 'People', 'users'],
    ['tasks', 'Tasks', 'list'],
    ['schedule', 'Schedule', 'cal'],
    ['recordings', 'Recordings', 'play'],
    ['kits', 'Kits', 'box'],
    ['reports', 'Reports', 'file'],
    ['records', 'Student records', 'shield'],
    ['messages', 'Messages', 'inbox']
  ],
  hq: [
    ['overview', 'Program overview', 'chart'],
    ['insights', 'AI insights', 'spark'],
    ['projects', 'Project Library', 'lab'],
    ['schools', 'Partner schools', 'school'],
    ['comps', 'Competitions', 'trophy'],
    ['newsletter', 'Newsletter', 'mega'],
    ['tasks', 'Tasks', 'list'],
    ['board', 'Leaderboard', 'podium'],
    ['reports', 'Reports', 'file'],
    ['users', 'Users and access', 'users'],
    ['messages', 'Messages', 'inbox'],
    ['support', 'Support', 'help'],
    ['content', 'Content studio', 'pen'],
    ['audit', 'Audit log', 'shield']
  ]
};

export const CRUMB = {
  student: 'Student',
  parent: 'Parent',
  mentor: 'Trainer',
  admin: 'School admin',
  hq: 'Robogenesis HQ'
};

export const HOLS = [
  ['2026-12-24', 'Christmas break begins', 'Sample. Each school sets its own dates.'],
  ['2027-01-14', 'Pongal and Sankranti break', 'Around 14 to 17 January in most southern states.'],
  ['2027-01-26', 'Republic Day', 'Fixed national holiday.'],
  ['2027-03-01', 'Annual exam period', 'Robogenesis sessions pause. Set by the school and board.']
];

export const VQ_OPTIONS = [
  ['Data saver (360p)', 0.7],
  ['Standard (480p)', 1.2],
  ['HD (720p)', 2.5]
];

export const FUNNEL = [
  ['What an IR sensor sees', 100],
  ['Reading sensors in code', 91],
  ['Line follower challenge', 74],
  ['Check-in with trainer', 68]
];

export const UXTREND = {
  4: [71, 72, 74, 73],
  12: [62, 63, 61, 65, 66, 68, 67, 70, 71, 72, 74, 76],
  26: [48, 51, 50, 54, 55, 53, 57, 58, 60, 59, 62, 63, 61, 65, 66, 68, 67, 70, 71, 70, 72, 73, 72, 74, 75, 76]
};

export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const initials = n => String(n || '').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
export const first = n => String(n || '').split(' ')[0];
export const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);

export const dparts = iso => {
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return null;
  return { w: DOW[d.getDay()], d: d.getDate(), m: MON[d.getMonth()] };
};
export const dlabel = iso => {
  if (!iso) return 'TBA';
  const p = dparts(iso);
  return p ? `${p.w} ${p.d} ${p.m}` : String(iso);
};
export const daysTo = d => {
  if (!d) return 0;
  const target = new Date(`${d}T00:00:00`);
  const today = new Date(`${getTodayIso()}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.round((target.getTime() - today.getTime()) / 864e5);
};
export const hms = s => {
  const sec = Math.floor(s);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};
export const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
};
export const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]);
export const maskE = e => (/@/.test(e) ? e.replace(/^(.)[^@]*/, '$1•••') : '+91 •••••' + String(e).slice(-4));

export const consentOn = (consents, id) => {
  const c = (consents || []).find(x => x.id === id);
  return c ? !!c.on : true;
};

export const attRate = s => {
  const a = s.attendance_history || 'PPPPPPPP';
  return pct([...a].filter(c => c !== 'A').length, a.length);
};

export function statusOf(s, consents) {
  const a = (s.attendance_history || 'PPPPPPPP').slice(-4);
  const miss = [...a].filter(c => c === 'A').length;
  const why = [];
  if (s.me && !consentOn(consents, 'analytics')) {
    return { k: '', t: 'Insights off', why: 'Parent turned off progress insights' };
  }
  if (s.last_active_days >= 10) why.push(`inactive ${s.last_active_days} days`);
  if (miss >= 2) why.push(`${miss} of last 4 sessions missed`);
  if (s.quiz_avg < 50) why.push(`quiz average ${s.quiz_avg}%`);
  if (why.length) return { k: 'bad', t: 'At risk', why: why.join(', ') };
  if (s.last_active_days >= 5) why.push(`inactive ${s.last_active_days} days`);
  if (s.quiz_avg < 60) why.push(`quiz average ${s.quiz_avg}%`);
  if (miss === 1 && s.quiz_avg < 70) why.push('one recent absence');
  if (why.length) return { k: 'warn', t: 'Watch', why: why.join(', ') };
  return { k: 'good', t: 'On track', why: 'No flags' };
}

export function riskOf(s, roster, consents) {
  if (s.me && !consentOn(consents, 'analytics')) return null;
  const a = [...(s.attendance_history || 'PPPPPPPP').slice(-4)];
  const miss = a.filter(c => c === 'A').length;
  const f = [];
  const cp = Math.round(avg(roster.map(x => x.progress)));
  const p1 = Math.min(30, s.last_active_days * 3);
  const p2 = Math.min(30, miss * 15);
  const p3 = s.quiz_avg < 65 ? Math.min(25, Math.round((65 - s.quiz_avg) * 1.2)) : 0;
  const p4 = Math.max(0, Math.min(15, Math.round((cp - s.progress) / 2)));
  if (p1) f.push([p1, `Inactive for ${s.last_active_days} ${s.last_active_days === 1 ? 'day' : 'days'}`]);
  if (p2) f.push([p2, `${miss} of the last 4 sessions missed`]);
  if (p3) f.push([p3, `Quiz average ${s.quiz_avg}%`]);
  if (p4) f.push([p4, `${cp - s.progress} points behind the class on progress`]);
  const score = Math.min(100, p1 + p2 + p3 + p4);
  const e = [...(s.attendance_history || 'PPPPPPPP').slice(0, 4)].filter(c => c !== 'A').length;
  const l = a.filter(c => c !== 'A').length;
  return {
    score,
    level: score >= 55 ? 'High' : score >= 30 ? 'Medium' : 'Low',
    f: f.sort((x, y) => y[0] - x[0]),
    trend: l > e ? 'improving' : l < e ? 'slipping' : 'steady'
  };
}

export const weakest = sk => sk.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

export const clsShort = (c, lv = 'Grade') => (c.section ? c.code : `${lv} ${c.grade}`);
export const clsName = (c, lv = 'Grade') => (c.section ? `Class ${c.code}` : `${lv} ${c.grade}`);

export const forName = (a, n, teams) =>
  a.to === 'all' ||
  (a.to === 'selected' && (a.targets || []).includes(n)) ||
  (a.to === 'teams' && (teams || []).some(t => (a.targets || []).includes(t.n) && t.members.includes(n)));

export function assignStatus(a, n, submissions, teams) {
  if (n === ME_NAME) {
    if (a.sid) {
      const sub = submissions.find(s => s.id === a.sid);
      return sub && sub.grade ? 'Graded' : 'Submitted';
    }
    if (a.ret) return 'Returned';
    return a.student_status === 'In progress' ? 'In progress' : 'Not started';
  }
  const tm = a.to === 'teams' ? teams.find(t => t.members.includes(n)) : null;
  const sub = submissions.find(s => s.title === a.title && (s.who === n || (tm && tm.members.includes(s.who))));
  if (sub) return sub.grade ? 'Graded' : 'Submitted';
  return hash(a.id + n) % 10 < 4 ? 'In progress' : 'Not started';
}

export function studentWatchPct(rec, watchMap) {
  const w = watchMap[rec.id];
  return w ? Math.min(100, Math.round((w.pos / (rec.duration_min ? rec.duration_min * 60 : rec.dur * 60)) * 100)) : 0;
}

export function studentWatchState(rec, watchMap) {
  const w = watchMap[rec.id];
  return w && w.done ? 'Completed' : w && w.pos > 5 ? 'In progress' : 'New';
}

export function spct(rec, name, watchMap) {
  if (name === ME_NAME) return studentWatchPct(rec, watchMap);
  const h = hash(rec.id + name) % 100;
  return h < 18 ? 0 : h < 58 ? 100 : 25 + (h % 70);
}

export function taskStatus(t, kv, recordings) {
  if (t.auto_rule === 'attSent' && kv.attSent) return 'Done';
  if (t.auto_rule === 'rec9' && recordings.some(r => r.sess === 9)) return 'Done';
  return t.st;
}

export const LANGS = [
  ['en', 'English'],
  ['ta', 'தமிழ்'],
  ['kn', 'ಕನ್ನಡ'],
  ['te', 'తెలుగు'],
  ['ml', 'മലയാളം']
];

const SK_L = {
  ta: ['சென்சார்கள்', 'மோட்டார்கள்', 'லூப்', 'லாஜிக்', 'பிழை திருத்தம்', 'உருவாக்கம்'],
  kn: ['ಸೆನ್ಸರ್‌ಗಳು', 'ಮೋಟಾರ್‌ಗಳು', 'ಲೂಪ್', 'ಲಾಜಿಕ್', 'ಡೀಬಗ್ಗಿಂಗ್', 'ನಿರ್ಮಾಣ'],
  te: ['సెన్సార్లు', 'మోటార్లు', 'లూప్స్', 'లాజిక్', 'డీబగ్గింగ్', 'నిర్మాణం'],
  ml: ['സെൻസറുകൾ', 'മോട്ടോറുകൾ', 'ലൂപ്പ്', 'ലോജിക്', 'ഡീബഗ്ഗിംഗ്', 'നിർമ്മാണം']
};

const DG = {
  ta: o => `இந்த வாரம் ${o.name} ${o.n} பாடங்களை முடித்தார், ${o.t} வகுப்புகளில் ${o.a} இல் கலந்துகொண்டார். வினாடி வினா சராசரி ${o.q}%. வலுவான திறன்: ${o.best}. அடுத்து பயிற்சி செய்ய வேண்டியது: ${o.weak}. அடுத்த வகுப்பு: திங்கள் 30 நவம்பர், மாலை 4:00.`,
  kn: o => `ಈ ವಾರ ${o.name} ${o.n} ಪಾಠಗಳನ್ನು ಪೂರ್ಣಗೊಳಿಸಿದರು ಮತ್ತು ${o.t} ತರಗತಿಗಳಲ್ಲಿ ${o.a} ರಲ್ಲಿ ಹಾಜರಾಗಿದ್ದರು. ರಸಪ್ರಶ್ನೆ ಸರಾಸರಿ ${o.q}%. ಬಲವಾದ ಕೌಶಲ್ಯ: ${o.best}. ಮುಂದೆ ಅಭ್ಯಾಸ ಮಾಡಬೇಕಾದದ್ದು: ${o.weak}. ಮುಂದಿನ ತರಗತಿ: ಸೋಮವಾರ 30 ನವೆಂಬರ್, ಸಂಜೆ 4:00.`,
  te: o => `ఈ వారం ${o.name} ${o.n} పాఠాలు పూర్తి చేశాడు, ${o.t} తరగతుల్లో ${o.a} కి హాజరయ్యాడు. క్విజ్ సగటు ${o.q}%. బలమైన నైపుణ్యం: ${o.best}. తర్వాత సాధన చేయాల్సింది: ${o.weak}. తదుపరి తరగతి: సోమవారం 30 నవంబర్, సాయంత్రం 4:00.`,
  ml: o => `ഈ ആഴ്ച ${o.name} ${o.n} പാഠങ്ങൾ പൂർത്തിയാക്കി, ${o.t} ക്ലാസുകളിൽ ${o.a} എണ്ണത്തിൽ പങ്കെടുത്തു. ക്വിസ് ശരാശരി ${o.q}%. ഏറ്റവും ശക്തമായ കഴിവ്: ${o.best}. അടുത്തതായി പരിശീലിക്കേണ്ടത്: ${o.weak}. അടുത്ത ക്ലാസ്: തിങ്കൾ 30 നവംബർ, വൈകുന്നേരം 4:00.`
};

export function digest(lang, me, kv) {
  const w = weakest(me.sk);
  const best = me.sk.indexOf(Math.max(...me.sk));
  const att = me.attendance_history || 'PPPPPPPP';
  const got = [...att].filter(c => c !== 'A').length;
  const n = kv.weekLessons || 2;
  if (DG[lang]) {
    return `${DG[lang]({ name: first(ME_NAME), n, t: att.length, a: got, q: me.quiz_avg, best: SK_L[lang][best], weak: SK_L[lang][w[0]] })}\n\n(Translation drafted by AI. The real build uses reviewed translations.)`;
  }
  return `This week ${first(ME_NAME)} finished ${n} lessons and attended ${got} of ${att.length} sessions. His quiz average is ${me.quiz_avg}%. His strongest skill is ${SKILLS[best]} and the one to practise next is ${SKILLS[w[0]]}. The next session is Mon 30 Nov, 4:00 PM.`;
}

export function digestPlain(me, kv, projCount) {
  const att = me.attendance_history || 'PPPPPPPP';
  const got = [...att].filter(c => c !== 'A').length;
  const strong = SKILLS[me.sk.indexOf(Math.max(...me.sk))];
  const weak = SKILLS[me.sk.indexOf(Math.min(...me.sk))];
  return `This week Aadhav finished ${kv.weekLessons || 2} lessons${projCount ? ` and shared ${projCount} ${projCount === 1 ? 'project' : 'projects'} he built in other software` : ''}. He attended ${got} of ${att.length} sessions and his quiz average is ${me.quiz_avg}%. His strongest skill is ${strong}; the next one to practise is ${weak}. The next session is Mon 30 Nov, 4:00 PM.`;
}

export function countdownParts(isoDate, nowMs = Date.now()) {
  if (!isoDate) return { past: true, days: 0, hours: 0, mins: 0, secs: 0, text: 'TBD', urgent: false };
  const target = new Date(`${isoDate}T09:00:00`).getTime();
  if (Number.isNaN(target)) return { past: true, days: 0, hours: 0, mins: 0, secs: 0, text: isoDate, urgent: false };
  const diff = target - nowMs;
  if (diff <= 0) return { past: true, days: 0, hours: 0, mins: 0, secs: 0, text: 'Competition Day!', urgent: true };
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = n => String(n).padStart(2, '0');
  return {
    past: false,
    days,
    hours,
    mins,
    secs,
    text: `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`,
    urgent: days <= 14
  };
}

export function formatClockTime(ts, fallback = '') {
  const num = Number(ts);
  if (!Number.isFinite(num) || num < 1e12) return fallback || '';
  return new Date(num).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
}

export function formatChatTime(ts, fallback = '') {
  const num = Number(ts);
  if (!Number.isFinite(num) || num < 1e12) return fallback || '';
  const dt = new Date(num);
  const todayStr = getTodayIso();
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yestStr = `${yestDate.getFullYear()}-${String(yestDate.getMonth() + 1).padStart(2, '0')}-${String(yestDate.getDate()).padStart(2, '0')}`;
  const msgDateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  const timeStr = dt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  if (msgDateStr === todayStr) return `Today, ${timeStr}`;
  if (msgDateStr === yestStr) return `Yesterday, ${timeStr}`;
  return `${dt.getDate()} ${MON[dt.getMonth()]}, ${timeStr}`;
}
