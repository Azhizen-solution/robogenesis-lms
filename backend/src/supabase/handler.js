import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";
import { loadDb, saveDb, saveUploadedFileToStorage, publicState } from "./db.js";
import { signJwt, verifyJwt } from "./jwt.js";
function getTodayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(/* @__PURE__ */ new Date());
}
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dlabel = (iso) => {
  if (!iso) return "TBA";
  const d = /* @__PURE__ */ new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`;
};
const NAME_BY_ROLE = {
  student: "Student",
  parent: "Parent",
  mentor: "Trainer",
  admin: "School admin",
  hq: "Robogenesis HQ"
};
const RLAB = {
  student: "Student",
  parent: "Parent",
  mentor: "Trainer",
  admin: "School office",
  hq: "Robogenesis HQ"
};
const MSGV = {
  student: "messages",
  parent: "messages",
  mentor: "announce",
  admin: "messages",
  hq: "messages"
};
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
};
const loginAttempts = /* @__PURE__ */ new Map();
function getJwtSecret() {
  return process.env.JWT_SECRET || "robogenesis-azhizen-dev-secret-2026";
}
function stamp() {
  return (/* @__PURE__ */ new Date()).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata"
  });
}
function sanitizeUser(u) {
  return {
    id: u.id,
    role: u.role,
    label: u.label,
    name: u.name,
    email: u.email,
    studentCode: u.student_code,
    sub: u.sub_label,
    schoolName: u.school_name,
    suspended: !!u.suspended,
    theme: u.theme,
    language: u.language,
    prefs: { email: !!u.notif_email, wa: !!u.notif_wa, digest: !!u.notif_digest },
    videoQuality: u.video_quality,
    weeklyGoalMin: u.weekly_goal_min,
    avatar: u.avatar || ""
  };
}
function addAudit(db, actor, text) {
  const now = Date.now();
  const t = stamp();
  db.audit.unshift({ id: now + Math.random(), t, ts: now, actor, text });
  if (db.audit.length > 100) db.audit.length = 100;
  if (!db._newAudits) db._newAudits = [];
  db._newAudits.push({ time_label: t, actor, text, created_at: now });
}
function addNote(db, role, ic, t, d, v = "") {
  const id = Math.floor(Date.now() * 10 + Math.floor(Math.random() * 1000));
  if (!db.notifications[role]) db.notifications[role] = [];
  db.notifications[role].unshift({ id, ic, t, d, v, read: false });
  if (!db._newNotes) db._newNotes = [];
  db._newNotes.push({ id, target_role: role, ic, t, d, v, is_read: false, created_at: Date.now() });
}
function addThreadMsg(db, { threadKey = null, kind = "dm", authorRole = null, title, audience = null, members, role, text, senderName }) {
  let th = threadKey ? db.threads.find((t) => t.key === threadKey) : null;
  const now = Date.now();
  if (!th) {
    th = {
      id: "th" + now + Math.floor(Math.random() * 1e3),
      key: threadKey,
      kind,
      author: authorRole,
      title,
      aud: audience,
      members,
      un: {},
      seen: {},
      last: now,
      msgs: []
    };
    db.threads.unshift(th);
  }
  th.members.forEach((m) => {
    if (m !== role) th.un[m] = (th.un[m] || 0) + 1;
  });
  th.last = now;
  const fromName = role === "system" ? "System" : (senderName || NAME_BY_ROLE[role] || role);
  const timeLabel = "Today, " + stamp();
  th.msgs.push({
    id: now + Math.random(),
    role,
    from: fromName,
    text,
    t: timeLabel,
    ts: now
  });
  if (!db._upsertThreads) db._upsertThreads = [];
  if (!db._upsertThreads.some((x) => x.id === th.id)) db._upsertThreads.push(th);
  if (!db._newMessages) db._newMessages = [];
  db._newMessages.push({
    thread_id: th.id,
    role,
    sender_name: fromName,
    body: text,
    time_label: timeLabel,
    created_at: now
  });
  return th.id;
}
function recalcClasses(db) {
  const touched = [];
  for (const c of db.classes) {
    if (c.is_live) continue;
    const active = db.students.filter((s) => s.class_code === c.code && s.status === "Active" && !s.new);
    c.comp_pct = active.length ? Math.round(active.reduce((a, s) => a + s.progress, 0) / active.length) : 0;
    c.att_pct = active.length ? Math.round(active.reduce((a, s) => {
      const h = s.attendance_history || "PPPPPPPP";
      return a + Math.round([...h].filter((x) => x !== "A").length / h.length * 100);
    }, 0) / active.length) : 0;
    c.risk_count = active.filter((s) => {
      const h = s.attendance_history || "PPPPPPPP";
      const attPct = Math.round([...h].filter((x) => x !== "A").length / h.length * 100);
      return attPct < 80 || s.last_active_days >= 9 || s.progress < 40;
    }).length;
    touched.push(c);
  }
  return touched;
}
function reroll(db, code) {
  const members = db.students.filter((s) => s.class_code === code && s.status !== "Left").sort((a, b) => a.name.localeCompare(b.name));
  members.forEach((m, i) => {
    m.roll = i + 1;
  });
  return members;
}
function nextAdm(db) {
  const used = new Set(db.students.map((s) => parseInt(String(s.admission_no).replace(/^(GF|RG)-/, ""), 10)).filter(Boolean));
  let n = 1;
  while (used.has(n)) n++;
  return "RG-" + String(n).padStart(4, "0");
}
function normMob(s) {
  const d = String(s || "").replace(/\D/g, "").slice(-10);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}
function recalcMeProg(db) {
  const lessons = db.course.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => l.done).length;
  const prog = lessons.length ? Math.round(done / lessons.length * 100) : 0;
  const me = db.students.find((s) => s.me);
  if (me) me.progress = prog;
  return prog;
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS }
  });
}
function err(message, status = 400, extra = {}) {
  return json({ error: message, ...extra }, status);
}
function getRoutePath(req) {
  const url = new URL(req.url);
  let p = url.pathname;
  if (p.startsWith("/functions/v1/robogenesis-api")) p = p.slice("/functions/v1/robogenesis-api".length);
  else if (p.startsWith("/robogenesis-api")) p = p.slice("/robogenesis-api".length);
  if (p.startsWith("/api")) p = p.slice("/api".length);
  return p || "/";
}
async function readBody(req) {
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return await req.json().catch(() => ({}));
  }
  return {};
}
export async function handleApiRequest(req, sbOverride = null) {
  if (req.method.toUpperCase() === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  try {
    const p = getRoutePath(req);
    const method = req.method.toUpperCase();
    const todayIso = getTodayIso();
    if (p === "/health" && method === "GET") {
      return json({ ok: true, service: "robogenesis-lms-render", database: "supabase-postgres", storage: "supabase-storage" });
    }
    const sbUrl = (process.env.SUPABASE_URL || "").trim().replace(/^["']|["']$/g, "");
    const sbServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim().replace(/^["']|["']$/g, "");
    if (!sbOverride && (!sbUrl || !sbServiceKey)) {
      return err("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.", 500);
    }
    const sb = sbOverride || createClient(sbUrl, sbServiceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    if (p.startsWith("/uploads/") && method === "GET") {
      const key = decodeURIComponent(p.slice("/uploads/".length));
      const { data } = sb.storage.from("lms-uploads").getPublicUrl(key);
      return Response.redirect(data.publicUrl, 302);
    }
    const db = await loadDb(sb);
    if (p === "/auth/login" && method === "POST") {
      const { mode = "email", identifier = "", secret = "", expectedRole = "" } = await readBody(req);
      const idClean = String(identifier).trim();
      const key = req.headers.get("x-forwarded-for") || "client";
      const entry = loginAttempts.get(key) || { fails: 0, lockUntil: 0 };
      if (Date.now() < entry.lockUntil) {
        const left = Math.ceil((entry.lockUntil - Date.now()) / 1e3);
        return err(`Too many attempts. Try again in ${left} s.`, 429, { lockSeconds: left });
      }
      if (!idClean || !secret) {
        return err(mode === "email" ? "Enter your email and password." : "Enter your student code and PIN.", 400);
      }
      let user2 = null;
      let valid = false;
      if (mode === "email") {
        user2 = db.users.find((u) => u.email.toLowerCase() === idClean.toLowerCase());
        if (user2) valid = bcrypt.compareSync(secret, user2.password_hash);
      } else {
        user2 = db.users.find((u) => u.student_code && u.student_code.toUpperCase() === idClean.toUpperCase());
        if (user2 && user2.pin_hash) valid = bcrypt.compareSync(secret, user2.pin_hash);
      }
      if (user2 && user2.suspended) return err("This account is suspended. Contact the Robogenesis program team.", 403);
      if (!user2 || !valid) {
        entry.fails += 1;
        if (entry.fails >= 5) {
          entry.lockUntil = Date.now() + 15e3;
          entry.fails = 0;
          loginAttempts.set(key, entry);
          return err("Too many attempts. Try again in 15 s.", 429, { lockSeconds: 15 });
        }
        loginAttempts.set(key, entry);
        const rem = 5 - entry.fails;
        return err(`${mode === "email" ? "Email or password" : "Student code or PIN"} is not right. ${rem} attempt${rem === 1 ? "" : "s"} left.`, 401);
      }
      if (expectedRole && user2.role !== expectedRole) {
        const targetLabel = user2.role === "admin" ? "School Admin" : user2.role === "hq" ? "Program HQ" : RLAB[user2.role] || user2.role;
        return err(`This account belongs to ${targetLabel}. Switch to the ${targetLabel} sign-in form.`, 403, { actualRole: user2.role });
      }
      loginAttempts.delete(key);
      addAudit(db, user2.name, "Signed in");
      await saveDb(sb, db);
      const token2 = await signJwt({ id: user2.id, role: user2.role, email: user2.email, name: user2.name }, getJwtSecret());
      return json({ token: token2, user: sanitizeUser(user2) });
    }
    if (p === "/auth/forgot" && method === "POST") {
      const { email = "" } = await readBody(req);
      if (!/.+@.+\..+/.test(String(email).trim())) return err("Enter a valid email address.", 400);
      return json({ ok: true, message: "If that account exists, a reset link is on its way." });
    }
    if (p === "/auth/schools" && method === "GET") {
      return json({
        schools: (db.schools || []).map((s) => ({
          id: s.id,
          name: s.name,
          city: s.city || "",
          lead_mentor: s.lead_mentor || ""
        })),
        classes: (db.classes || []).map((c) => ({
          code: c.code,
          grade: c.grade,
          section: c.section
        }))
      });
    }
    if (p === "/auth/register" && method === "POST") {
      const {
        role = "student",
        name = "",
        email = "",
        password = "",
        pin = "",
        schoolName = "",
        city = "",
        board = "CBSE",
        parentPhone = "",
        childCode = "",
        grade = "7",
        section = "A",
        avatar = "bot:ocean"
      } = await readBody(req);
      const cleanRole = ["student", "parent", "mentor", "admin", "hq"].includes(String(role)) ? String(role) : "student";
      const cleanName = String(name).trim();
      const cleanEmail = String(email).trim().toLowerCase();
      const cleanSchool = cleanRole === "hq" ? "Robogenesis" : (String(schoolName).trim() || "Partner School");
      const cleanCity = String(city).trim();
      if (cleanName.length < 2) return err("Enter your full name.", 400);
      if (!/.+@.+\..+/.test(cleanEmail)) return err("Enter a valid email address.", 400);
      if (String(password).length < 6) return err("Use a password with at least 6 characters.", 400);
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return err("An account with this email already exists.", 400);
      }
      const saveTargets = {};
      if (cleanRole !== "hq" && cleanSchool) {
        const existingSchool = db.schools.find((s) => s.name.toLowerCase() === cleanSchool.toLowerCase());
        if (!existingSchool) {
          const newSchool = {
            name: cleanSchool,
            city: cleanCity,
            board: String(board || "CBSE").trim(),
            students_count: 0,
            active_pct: 0,
            completion_pct: 0,
            lead_mentor: cleanRole === "mentor" ? cleanName : ""
          };
          db.schools.push(newSchool);
          saveTargets.schools = [newSchool];
        } else if (cleanRole === "mentor" && !existingSchool.lead_mentor) {
          existingSchool.lead_mentor = cleanName;
          saveTargets.schools = [existingSchool];
        }
      }
      const secClean = section === "-" || !section ? "" : String(section).toUpperCase();
      const classCode = secClean ? `${grade}${secClean}` : String(grade);
      let adm = "";
      let code = null;
      let cleanPin = "";
      let subLabel = cleanSchool;
      if (cleanRole === "student") {
        cleanPin = /^\d{4}$/.test(String(pin).trim()) ? String(pin).trim() : String(1e3 + Math.floor(Math.random() * 8999));
        adm = nextAdm(db);
        const numSuffix = adm.replace(/^[A-Z]+-/, "");
        code = `RG-${classCode}-${numSuffix}`;
        subLabel = `Grade ${classCode}, ${cleanSchool}`;
        if (!db.classes.some((c) => c.code === classCode)) {
          const newCls = {
            code: classCode,
            grade: Number(grade) || 7,
            section: secClean,
            mentor_name: "Unassigned",
            medium: "English",
            capacity: 40,
            room: "Lab 1",
            is_live: 1,
            comp_pct: 0,
            att_pct: 0,
            risk_count: 0
          };
          db.classes.push(newCls);
          saveTargets.classes = [newCls];
        }
      } else if (cleanRole === "mentor") {
        subLabel = `Trainer · ${cleanSchool}`;
      } else if (cleanRole === "admin") {
        subLabel = `School office · ${cleanSchool}`;
      } else if (cleanRole === "parent") {
        const linkedChild = childCode ? db.users.find((u) => u.student_code && u.student_code.toUpperCase() === String(childCode).trim().toUpperCase()) : null;
        if (linkedChild && parentPhone) {
          const stuRec = db.students.find((s) => s.name === linkedChild.name);
          if (stuRec && !stuRec.parent_contact) {
            stuRec.parent_contact = normMob(parentPhone) || String(parentPhone).trim();
            saveTargets.students = [stuRec];
          }
        }
        subLabel = linkedChild ? `Parent of ${linkedChild.name} · ${cleanSchool}` : `Parent · ${cleanSchool}`;
      } else {
        subLabel = "Program office";
      }
      const newUserPayload = {
        role: cleanRole,
        label: RLAB[cleanRole] || "User",
        name: cleanName,
        email: cleanEmail,
        password_hash: bcrypt.hashSync(password, 8),
        student_code: code,
        pin_hash: cleanPin ? bcrypt.hashSync(cleanPin, 8) : null,
        sub_label: subLabel,
        school_name: cleanSchool,
        suspended: false,
        theme: "light",
        language: "English",
        notif_email: true,
        notif_wa: true,
        notif_digest: true,
        video_quality: "Data saver (360p)",
        weekly_goal_min: 60,
        avatar: String(avatar || "")
      };
      const { data: insertedUser, error: insErr } = await sb.from("lms_users").insert(newUserPayload).select().single();
      if (insErr || !insertedUser) return err("Could not create account: " + (insErr?.message || "error"), 400);
      if (cleanRole === "student") {
        const rollCount = db.students.filter((s) => s.class_code === classCode && s.status !== "Left").length;
        const newStudent = {
          admission_no: adm,
          name: cleanName,
          class_code: classCode,
          school_name: cleanSchool,
          roll: rollCount + 1,
          status: "Active",
          parent_contact: "",
          me: db.students.length === 0,
          new: false,
          progress: 0,
          quiz_avg: 0,
          last_active_days: 0,
          xp: 0,
          streak: 0,
          week_xp: 0,
          badges_count: 0,
          projects_count: 0,
          attendance_history: "",
          sk: [0, 0, 0, 0, 0, 0],
          high_fives: 0,
          avatar: String(avatar || "bot:ocean")
        };
        db.students.push(newStudent);
        saveTargets.students = [newStudent];
      } else if (cleanRole === "mentor" || cleanRole === "admin") {
        if (!db.staff.some((s) => s.email.toLowerCase() === cleanEmail)) {
          const stRow = { name: cleanName, role: RLAB[cleanRole], email: cleanEmail, status: "Active" };
          db.staff.push(stRow);
          saveTargets.staff = [stRow];
        }
      }
      addAudit(db, cleanName, `Created ${RLAB[cleanRole] || cleanRole} account${code ? ` (${code})` : ""}`);
      await saveDb(sb, db, saveTargets);
      const tok = await signJwt({ id: insertedUser.id, role: insertedUser.role, email: insertedUser.email, name: insertedUser.name }, getJwtSecret());
      return json({ token: tok, user: sanitizeUser(insertedUser), studentCode: code, pin: cleanPin || null });
    }
    const authHdr = req.headers.get("authorization") || "";
    const token = authHdr.startsWith("Bearer ") ? authHdr.slice(7) : null;
    if (!token) return err("Authentication required", 401);
    let payload;
    try {
      payload = await verifyJwt(token, getJwtSecret());
    } catch {
      return err("Invalid or expired session", 401);
    }
    const user = db.users.find((u) => u.id === payload.id);
    if (!user) return err("Account not found", 401);
    if (user.suspended) return err("This account is suspended. Contact the Robogenesis program team.", 403);
    if (p === "/auth/me" && method === "GET") {
      return json({ user: sanitizeUser(user) });
    }
    if (p === "/auth/logout" && method === "POST") {
      addAudit(db, user.name, "Signed out");
      await saveDb(sb, db);
      return json({ ok: true });
    }
    if (p === "/auth/password" && method === "POST") {
      const { currentPassword = "", newPassword = "", confirmPassword = "" } = await readBody(req);
      if (!bcrypt.compareSync(currentPassword, user.password_hash)) return err("Current password is not right.", 400);
      if (newPassword.length < 8 || !/\d/.test(newPassword)) return err("Use 8 or more characters with at least one number.", 400);
      if (newPassword !== confirmPassword) return err("The new passwords do not match.", 400);
      if (newPassword === currentPassword) return err("Choose a password you have not used just now.", 400);
      user.password_hash = bcrypt.hashSync(newPassword, 8);
      addAudit(db, user.name, "Changed password");
      await saveDb(sb, db, { users: [user] });
      return json({ ok: true, message: "Password updated. Use it next time you sign in." });
    }
    if (p === "/auth/preferences" && method === "PATCH") {
      const { theme, language, prefs, videoQuality, weeklyGoalMin, avatar } = await readBody(req);
      if (theme !== void 0) user.theme = theme;
      if (language !== void 0) user.language = language;
      if (prefs) {
        if (prefs.email !== void 0) user.notif_email = !!prefs.email;
        if (prefs.wa !== void 0) user.notif_wa = !!prefs.wa;
        if (prefs.digest !== void 0) user.notif_digest = !!prefs.digest;
      }
      if (videoQuality !== void 0) user.video_quality = videoQuality;
      if (weeklyGoalMin !== void 0) user.weekly_goal_min = weeklyGoalMin;
      const touchedStu = [];
      if (avatar !== void 0) {
        user.avatar = String(avatar);
        if (user.role === "student") {
          const st = db.students.find((s) => s.name === user.name || s.me && user.name === "Aadhav Krishnan");
          if (st) {
            st.avatar = String(avatar);
            touchedStu.push(st);
          }
        }
      }
      await saveDb(sb, db, { users: [user], students: touchedStu });
      return json({ user: sanitizeUser(user) });
    }
    const lmsPath = p.startsWith("/lms") ? p.slice("/lms".length) || "/" : p;
    const me = db.students.find((s) => s.me);
    if (lmsPath === "/state" && method === "GET") {
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/lessons/threshold" && method === "POST") {
      const body = await readBody(req);
      db.kv.thr = Math.max(0, Math.min(1023, Number(body.thr) || 520));
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    let m;
    if ((m = lmsPath.match(/^\/lessons\/([^/]+)\/quiz$/)) && method === "POST") {
      const id = m[1];
      const { answers = {} } = await readBody(req);
      let score = 0;
      [1, 2, 1].forEach((a, i) => {
        if (Number(answers[i]) === a) score++;
      });
      db.kv.quiz = { ans: answers, graded: true, score };
      const lesson = db.course.modules.flatMap((mod) => mod.lessons).find((l) => l.id === id);
      let earnedXp = 0;
      const touchedStu = [];
      const touchedLes = [];
      if (id === "s2" && score >= 2 && lesson && !lesson.done) {
        lesson.done = true;
        touchedLes.push(lesson);
        if (me) {
          me.xp += 60;
          me.week_xp += 60;
          me.quiz_avg = Math.round((me.quiz_avg * 3 + score / 3 * 100) / 4);
          me.sk[0] = Math.min(100, me.sk[0] + 5);
          touchedStu.push(me);
        }
        recalcMeProg(db);
        db.kv.weekLessons = (db.kv.weekLessons || 0) + 1;
        earnedXp = 60;
        addAudit(db, user.name, `Completed lesson "${lesson.t}" with ${score} of 3`);
      }
      await saveDb(sb, db, { settings: true, students: touchedStu, lessons: touchedLes });
      return json({ score, earnedXp, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/lessons\/([^/]+)\/quiz\/retry$/)) && method === "POST") {
      db.kv.quiz = { ans: {}, graded: false, score: 0 };
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/lab/complete" && method === "POST") {
      const { challenge, lapTime, lostCount } = await readBody(req);
      const meta = { rookie: { t: "Rookie lap", xp: 150, badge: "line" }, pro: { t: "Pro lap", xp: 250, badge: "pro" } }[challenge];
      if (!meta) return err("Unknown challenge");
      let awarded = 0;
      const touchedStu = [];
      const touchedBadges = [];
      const touchedLes = [];
      if (!db.kv.doneChallenge[challenge]) {
        db.kv.doneChallenge[challenge] = true;
        awarded = meta.xp;
        if (me) {
          me.xp += awarded;
          me.week_xp += awarded;
          me.badges_count += 1;
          me.sk[0] = Math.min(100, me.sk[0] + 6);
          me.sk[3] = Math.min(100, me.sk[3] + 4);
          touchedStu.push(me);
        }
        const b = db.badges.find((x) => x.id === meta.badge);
        if (b) { b.on = true; touchedBadges.push(b); }
        if (challenge === "rookie") {
          const s3 = db.course.modules.flatMap((mod) => mod.lessons).find((l) => l.id === "s3");
          if (s3) { s3.done = true; touchedLes.push(s3); }
          db.kv.weekLessons = (db.kv.weekLessons || 0) + 1;
          recalcMeProg(db);
        }
        addAudit(db, user.name, `Passed the ${meta.t} in the simulator (${lapTime}s, lost ${lostCount})`);
      }
      await saveDb(sb, db, { settings: true, students: touchedStu, badges: touchedBadges, lessons: touchedLes });
      return json({ awarded, state: publicState(db) });
    }
    if (lmsPath === "/robot/calibration" && method === "POST") {
      const { floor, line } = await readBody(req);
      const f = Number(floor), l = Number(line);
      if (!Number.isInteger(f) || !Number.isInteger(l) || f < 0 || f > 1023 || l < 0 || l > 1023) return err("Enter two whole numbers from 0 to 1023");
      if (f === l) return err("Floor and line readings should be different");
      const cal = { id: Date.now(), f, l, when: "Today" };
      db.calibrations.unshift(cal);
      addAudit(db, user.name, "Saved sensor calibration");
      await saveDb(sb, db, { calibrations: [cal] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/robot/part" && method === "POST") {
      const { part } = await readBody(req);
      db.kv.robot.parts[part] = !db.kv.robot.parts[part];
      if (db.kv.robot.parts[part]) {
        addNote(db, "mentor", "box", "Kit part reported", `${user.name}: ${part}`, "kits");
        addAudit(db, user.name, `Reported kit part: ${part}`);
      }
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/robot/doctor-fixed" && method === "POST") {
      const { symptom } = await readBody(req);
      let awarded = 0;
      const touchedStu = [];
      const touchedBadges = [];
      if (symptom && !db.kv.robot.fixed[symptom]) {
        db.kv.robot.fixed[symptom] = true;
        awarded = 15;
        if (me) {
          me.xp += 15;
          me.week_xp += 15;
          me.sk[4] = Math.min(100, me.sk[4] + 2);
          touchedStu.push(me);
        }
        const dbg = db.badges.find((b) => b.id === "debug");
        if (dbg && !dbg.on) {
          dbg.on = true;
          touchedBadges.push(dbg);
          if (me) me.badges_count += 1;
          addAudit(db, user.name, "Unlocked badge: Bug hunter");
        }
      }
      await saveDb(sb, db, { settings: true, students: touchedStu, badges: touchedBadges });
      return json({ awarded, state: publicState(db) });
    }
    if (lmsPath === "/robot/doctor-ask" && method === "POST") {
      const { symptomLabel } = await readBody(req);
      addNote(db, "mentor", "help", "Robot help request", `${user.name}: ${symptomLabel}`, "class");
      addAudit(db, user.name, `Asked trainer for robot help: ${symptomLabel}`);
      await saveDb(sb, db);
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/coach/plan/done" && method === "POST") {
      const { key, skillIndex, skillName } = await readBody(req);
      const touchedStu = [];
      if (!db.kv.planDone[key]) {
        db.kv.planDone[key] = true;
        if (me) {
          me.xp += 20;
          me.week_xp += 20;
          me.sk[skillIndex] = Math.min(100, me.sk[skillIndex] + 3);
          touchedStu.push(me);
        }
        addAudit(db, user.name, `Finished plan step: ${skillName}`);
      }
      await saveDb(sb, db, { settings: true, students: touchedStu });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/coach/plan/reset" && method === "POST") {
      db.kv.planDone = {};
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/coach/chat" && method === "POST") {
      const { question = "", replyText = "", go = null, safetyAlert = false } = await readBody(req);
      const now = Date.now();
      db.kv.bchat.push({ role: "me", text: question, ts: now }, { role: "bot", text: replyText, go, ts: now });
      if (safetyAlert) {
        addNote(db, "mentor", "alert", "A student may need a caring check-in", "RoboBuddy noticed a worrying message from a student. Please check in gently.", "class");
        addAudit(db, "RoboBuddy", "Safety flag raised for a student");
      }
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/assignments" && method === "POST") {
      const { title, due, description, to = "all", targets = [], priority = "Normal", isExternal = false } = await readBody(req);
      if (!title || !due) return err("Add a title and a due date");
      const newAsg = {
        id: "a" + Date.now() % 1e5,
        title,
        due,
        desc: description || "See your trainer for details.",
        sid: null,
        to,
        targets,
        prio: priority,
        ext: !!isExternal,
        ret: null,
        student_status: "Not started",
        draft_text: ""
      };
      db.assignments.unshift(newAsg);
      addAudit(db, user.name, `Assigned "${title}"`);
      if (to === "all" || targets.length) {
        addNote(db, "student", "clip", "New assignment", `${title}, due ${dlabel(due)}`, "assign");
        addNote(db, "parent", "clip", "New assignment", `${title}, due ${dlabel(due)}`, "report");
      }
      if (to === "all") {
        addThreadMsg(db, { threadKey: "ann-par", kind: "announce", authorRole: "mentor", title: "Class announcements", audience: "All parents", members: ["mentor", "parent"], role: "mentor", senderName: user.name, text: `New assignment: ${title}. Due ${dlabel(due)}.` });
      }
      await saveDb(sb, db, { assignments: [newAsg] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/assignments\/([^/]+)\/start$/)) && method === "POST") {
      const a = db.assignments.find((x) => x.id === m[1]);
      if (a) a.student_status = "In progress";
      await saveDb(sb, db, { assignments: a ? [a] : [] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/assignments\/([^/]+)\/draft$/)) && method === "POST") {
      const a = db.assignments.find((x) => x.id === m[1]);
      const { text = "" } = await readBody(req);
      if (a) {
        a.draft_text = text;
        if (a.student_status === "Not started") a.student_status = "In progress";
      }
      await saveDb(sb, db, { assignments: a ? [a] : [] });
      return json({ ok: true });
    }
    if ((m = lmsPath.match(/^\/assignments\/([^/]+)\/submit$/)) && method === "POST") {
      const a = db.assignments.find((x) => x.id === m[1]);
      if (!a) return err("Assignment not found", 404);
      const { text = "" } = await readBody(req);
      if (text.trim().length < 15) return err("Write a little more first");
      let prefix = "";
      const touchedBadges = [];
      if (a.to === "teams") {
        const myT = db.teams.find((t) => t.members.includes(user.name));
        if (myT) prefix = `[Team ${myT.n}] `;
        const tb = db.badges.find((b) => b.id === "team");
        if (tb && !tb.on) {
          tb.on = true;
          touchedBadges.push(tb);
          if (me) me.badges_count += 1;
          addAudit(db, user.name, "Unlocked badge: Team builder");
        }
      }
      const subId = "g" + Date.now();
      const newSub = { id: subId, who: user.name, assignment_id: a.id, title: a.title, when: "Just now", ext: false, sw: null, url: null, file: "", file_path: "", text: prefix + text.trim(), grade: null, earnedXp: 0, createdAt: Date.now() };
      db.submissions.push(newSub);
      a.sid = subId;
      a.ret = null;
      a.draft_text = "";
      addAudit(db, user.name, `Submitted "${a.title}"`);
      addNote(db, "mentor", "clip", "New submission", `${user.name}: ${a.title}`, "grading");
      await saveDb(sb, db, { assignments: [a], submissions: [newSub], students: me ? [me] : [], badges: touchedBadges });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/assignments\/([^/]+)\/remind$/)) && method === "POST") {
      const a = db.assignments.find((x) => x.id === m[1]);
      if (!a) return err("Assignment not found", 404);
      addNote(db, "student", "alert", `Reminder from ${user.name}`, `${a.title} is due ${dlabel(a.due)}`, "assign");
      addNote(db, "parent", "alert", "Reminder: work pending", `${a.title}, due ${dlabel(a.due)}`, "report");
      addAudit(db, user.name, `Reminded pending students about "${a.title}"`);
      await saveDb(sb, db);
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/assignments\/([^/]+)\/return$/)) && method === "POST") {
      const a = db.assignments.find((x) => x.id === m[1]);
      if (!a || !a.sid) return err("No submission to return");
      const { reason = "" } = await readBody(req);
      const rTxt = reason.trim() || "Please add more detail and submit again.";
      const delId = a.sid;
      const oldSub = db.submissions.find((s) => s.id === delId);
      db.submissions = db.submissions.filter((s) => s.id !== delId);
      a.sid = null;
      a.ret = rTxt;
      addNote(db, "student", "alert", "Returned for revision", `${a.title}: ${rTxt}`, "assign");
      addNote(db, "parent", "alert", `${oldSub?.who || "Student"}\u2019s work was returned`, a.title, "report");
      addAudit(db, user.name, `Returned "${a.title}" to ${oldSub?.who || "student"}`);
      await saveDb(sb, db, { assignments: [a], deleteSubmissionId: delId });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/teams/reform" && method === "POST") {
      const { shuffle = false, classCode } = await readBody(req);
      const targetCode = classCode || db.classes[0]?.code || "";
      let order = db.students.filter((s) => (!targetCode || s.class_code === targetCode) && s.status !== "Left").sort((a, b) => b.xp - a.xp).map((s) => s.name);
      if (shuffle) order = order.sort(() => Math.random() - 0.5);
      const teamNames = ["Spark", "Torque", "Gear", "Pulse"];
      const buckets = teamNames.map((n) => ({ n, classCode: targetCode || null, members: [] }));
      order.forEach((n, i) => {
        const row = Math.floor(i / 4), k = i % 4;
        buckets[row % 2 ? 3 - k : k].members.push(n);
      });
      db.teams = buckets;
      if (me) {
        const mine = buckets.find((b) => b.members.includes(me.name));
        if (mine) addNote(db, "student", "users", "Your team changed", `You are now in Team ${mine.n}`, "assign");
      }
      addAudit(db, user.name, "Re-formed teams");
      await saveDb(sb, db, { replaceTeams: true, teams: buckets });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/work/submit" && method === "POST") {
      const form = await req.formData();
      const title = String(form.get("title") || "").trim();
      const software = String(form.get("software") || "Tinkercad");
      const url = String(form.get("url") || "").trim();
      const notes = String(form.get("notes") || "").trim();
      const assignmentId = String(form.get("assignmentId") || "");
      const file = form.get("file");
      if (title.length < 3) return err("Give your work a title");
      if (!url && !(file && typeof file !== "string")) return err("Add a link or attach a file");
      if (url && !/^https?:\/\/[^\s/]+\.[^\s]{2,}$/i.test(url)) return err("That link does not look right. It should start with https://");
      if (notes.length < 10) return err("Add a short note for your trainer");
      let fileName = "", filePath = "";
      if (file && typeof file !== "string") {
        fileName = file.name;
        const safeKey = `work-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        filePath = await saveUploadedFileToStorage(sb, safeKey, file);
      }
      const id = "g" + Date.now();
      const newSub = { id, who: user.name, assignment_id: assignmentId || null, title, when: "Just now", ext: true, sw: software, url, file: fileName, file_path: filePath, text: notes, grade: null, earnedXp: 0, createdAt: Date.now() };
      db.submissions.push(newSub);
      const touchedAsg = [];
      if (assignmentId) {
        const a = db.assignments.find((x) => x.id === assignmentId);
        if (a) { a.sid = id; a.ret = null; touchedAsg.push(a); }
      }
      if (me) me.projects_count += 1;
      addAudit(db, user.name, `Posted "${title}" (${software})`);
      addNote(db, "mentor", "clip", "New project to review", `${user.name}: ${title} (${software})`, "grading");
      addNote(db, "parent", "upload", `${user.name} shared a project`, `${title}, built in ${software}`, "report");
      await saveDb(sb, db, { submissions: [newSub], assignments: touchedAsg, students: me ? [me] : [] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/projects/create" && method === "POST") {
      if (!["mentor", "admin", "hq"].includes(user.role)) {
        return err("Only trainers or school admins can create library projects.", 403);
      }
      const form = await req.formData();
      const title = String(form.get("title") || "").trim();
      const grade = Number(form.get("grade")) || 7;
      const mode = String(form.get("mode") || "both");
      const difficulty = String(form.get("difficulty") || "Medium");
      const maxXp = Math.max(40, Math.min(500, Number(form.get("maxXp")) || 100));
      const category = String(form.get("category") || "Building");
      const tools = String(form.get("tools") || "").trim();
      const components = String(form.get("components") || "").trim();
      const description = String(form.get("description") || "").trim();
      const expectedOutput = String(form.get("expectedOutput") || "").trim();
      const assignTo = String(form.get("assignTo") || "none");
      const due = String(form.get("due") || "2026-12-18");
      let targets = [];
      try {
        targets = JSON.parse(String(form.get("targets") || "[]"));
      } catch {
      }
      const file = form.get("file");
      if (title.length < 3) return err("Give the project a title (at least 3 characters).");
      if (description.length < 10) return err("Add a short project description for students.");
      let fileName = "", filePath = "";
      if (file && typeof file !== "string") {
        fileName = file.name;
        const safeKey = `proj-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        filePath = await saveUploadedFileToStorage(sb, safeKey, file);
      }
      const id = "lib-custom-" + Date.now();
      const newProj = {
        id,
        title,
        grade,
        mode,
        difficulty,
        max_xp: maxXp,
        category,
        tools,
        components,
        description,
        expected_output: expectedOutput,
        file_name: fileName,
        file_path: filePath,
        assigned_to: assignTo,
        targets,
        created_by: user.name,
        created_role: user.role
      };
      db.libraryProjects.unshift(newProj);
      let newAsg = null;
      if (assignTo && assignTo !== "none") {
        newAsg = {
          id: "asg-" + Date.now(),
          title,
          due,
          desc: description,
          sid: null,
          to: assignTo,
          targets,
          prio: difficulty === "Hard" || difficulty === "Grandmaster" ? "High" : "Normal",
          ext: true,
          ret: null
        };
        db.assignments.unshift(newAsg);
        addNote(db, "student", "lab", `New project assigned by Trainer ${user.name}`, `${title} (Grade ${grade}, up to ${maxXp} XP)`, "projects");
        addNote(db, "parent", "lab", "New robotics project assigned", `${title} by ${user.name}`, "schedule");
      }
      addAudit(db, user.name, `Created project "${title}" (Grade ${grade}${assignTo !== "none" ? ", assigned to students" : ""})`);
      await saveDb(sb, db, { libraryProjects: [newProj], assignments: newAsg ? [newAsg] : [] });
      return json({ projectId: id, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/projects\/([^/]+)\/submit$/)) && method === "POST") {
      const proj = (db.libraryProjects || []).find((p2) => p2.id === m[1]);
      if (!proj) return err("Project not found", 404);
      const form = await req.formData();
      const buildMode = String(form.get("buildMode") || "hardware");
      const software = String(form.get("software") || "Arduino IDE");
      const url = String(form.get("url") || "").trim();
      const componentsUsed = String(form.get("componentsUsed") || "").trim();
      const notes = String(form.get("notes") || "").trim();
      const collect = async (field, roleLabel) => {
        const list = form.getAll(field).filter((f) => f instanceof File && f.size > 0);
        const out = [];
        for (const f of list) {
          const safeKey = `sub-${Date.now()}-${Math.floor(Math.random() * 1e3)}-${f.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
          const pubUrl = await saveUploadedFileToStorage(sb, safeKey, f);
          const kind = /\.(mp4|mov|webm|m4v)$/i.test(f.name) ? "video" : /\.(png|jpe?g|gif|webp)$/i.test(f.name) ? "image" : "file";
          out.push({ name: f.name, url: pubUrl, kind, roleLabel });
        }
        return out;
      };
      const mediaFiles = [
        ...await collect("projectFile", buildMode === "hardware" ? "Hardware Build" : "Project File"),
        ...await collect("outputFile", "Working Output"),
        ...await collect("file", "Attachment")
      ];
      if (buildMode === "hardware" && mediaFiles.length === 0) {
        return err("Upload at least one photo or video of your hardware project or working output.");
      }
      if (buildMode === "software" && !url && mediaFiles.length === 0) {
        return err("Add a simulation/project link or attach a file/screenshot.");
      }
      if (notes.length < 8) {
        return err("Write a short explanation of how your solution works.");
      }
      const subId = "g" + Date.now();
      const swLabel = buildMode === "hardware" ? `Hardware (${componentsUsed || proj.components || "Real-time kit"})` : software;
      const firstFile = mediaFiles[0] || null;
      const newSub = {
        id: subId,
        who: user.name,
        assignment_id: null,
        title: proj.title,
        when: "Just now",
        ext: true,
        sw: swLabel,
        url,
        file: firstFile ? firstFile.name : "",
        file_path: firstFile ? firstFile.url : "",
        text: notes,
        libraryProjectId: proj.id,
        buildMode,
        mediaFiles,
        componentsUsed,
        earnedXp: 0,
        grade: null,
        createdAt: Date.now()
      };
      db.submissions.push(newSub);
      const targetStu = db.students.find((s) => s.name === user.name || (s.me && user.role === "student"));
      if (targetStu) targetStu.projects_count += 1;
      addAudit(db, user.name, `Solved "${proj.title}" (${buildMode === "hardware" ? "Real-time hardware" : software})`);
      addNote(db, "mentor", "lab", `New ${buildMode} project to evaluate`, `${user.name}: ${proj.title} (${mediaFiles.length} media file${mediaFiles.length === 1 ? "" : "s"})`, "grading");
      addNote(db, "parent", "upload", `${user.name} submitted a project`, `${proj.title} (${buildMode})`, "report");
      await saveDb(sb, db, { submissions: [newSub], students: targetStu ? [targetStu] : [] });
      return json({ submissionId: subId, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/submissions\/([^/]+)\/grade$/)) && method === "POST") {
      const sub = db.submissions.find((s) => s.id === m[1]);
      if (!sub) return err("Submission not found", 404);
      const { d = 2, c = 2, n = 2, comment = "" } = await readBody(req);
      const total = Number(d) + Number(c) + Number(n);
      const wasGraded = !!sub.grade;
      let earnedXp = 0;
      if (!wasGraded) {
        const libProj = sub.libraryProjectId ? (db.libraryProjects || []).find((p2) => p2.id === sub.libraryProjectId) : null;
        const baseMax = libProj ? libProj.max_xp : sub.ext ? 100 : 80;
        const hwBonus = sub.buildMode === "hardware" ? 20 : 0;
        const distBonus = total >= 10 ? 25 : 0;
        earnedXp = Math.max(10, Math.round(total / 12 * baseMax) + hwBonus + distBonus);
      }
      sub.earnedXp = wasGraded ? sub.earnedXp || 0 : earnedXp;
      sub.grade = { d: Number(d), c: Number(c), n: Number(n), total, comment: comment.trim(), graded_at: "Today" };
      addAudit(db, user.name || "Trainer", `Evaluated ${sub.who}: ${total}/12${earnedXp ? ` (+${earnedXp} XP)` : ""}`);
      let targetStu = null;
      if (!wasGraded && earnedXp > 0) {
        targetStu = db.students.find((s) => s.name === sub.who || (s.me && sub.who === s.name));
        if (targetStu) {
          targetStu.xp += earnedXp;
          targetStu.week_xp += earnedXp;
          targetStu.sk[5] = Math.min(100, targetStu.sk[5] + 4);
          targetStu.sk[0] = Math.min(100, targetStu.sk[0] + 3);
        }
      }
      addThreadMsg(db, { kind: "dm", title: `${sub.who}\u2019s evaluation`, members: ["mentor", "parent"], role: "mentor", senderName: user.name || "Trainer", text: `${sub.who}\u2019s \u201C${sub.title}\u201D scored ${total} of 12${earnedXp ? ` (+${earnedXp} XP earned)` : ""}.${comment.trim() ? " " + comment.trim() : ""}` });
      addNote(db, "student", "award", `Project evaluated: ${total}/12${earnedXp ? ` (+${earnedXp} XP)` : ""}`, sub.title, "board");
      addNote(db, "parent", "award", `${sub.who}\u2019s work evaluated`, `${sub.title}: ${total}/12`, "report");
      await saveDb(sb, db, { submissions: [sub], students: targetStu ? [targetStu] : [] });
      return json({ earnedXp, total, state: publicState(db) });
    }
    if (lmsPath === "/attendance/mark" && method === "POST") {
      const { studentName, status, allPresent, classCode } = await readBody(req);
      const targetClass = classCode || (db.students.some((s) => s.class_code === "7B") ? "7B" : db.classes[0]?.code || "7B");
      const attRows = [];
      if (allPresent) {
        db.students.filter((s) => s.class_code === targetClass && s.status !== "Left").forEach((s) => {
          db.attToday[s.name] = "P";
          attRows.push({ session_date: todayIso, class_code: s.class_code || targetClass, student_admission_no: s.admission_no || "", student_name: s.name, status: "P", present: true, updated_at: Date.now() });
        });
      } else if (studentName && ["P", "L", "A"].includes(status)) {
        db.attToday[studentName] = status;
        const st = db.students.find((s) => s.name === studentName);
        attRows.push({ session_date: todayIso, class_code: st?.class_code || targetClass, student_admission_no: st?.admission_no || "", student_name: studentName, status, present: status !== "A", updated_at: Date.now() });
      }
      await saveDb(sb, db, { attendance: attRows });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/attendance/restore" && method === "POST") {
      const { snapshot = {} } = await readBody(req);
      db.attToday = { ...snapshot };
      const attRows = Object.entries(db.attToday).map(([name, stCode]) => {
        const st = db.students.find((s) => s.name === name);
        return { session_date: todayIso, class_code: st?.class_code || db.classes[0]?.code || "", student_admission_no: st?.admission_no || "", student_name: name, status: stCode, present: stCode !== "A", updated_at: Date.now() };
      });
      await saveDb(sb, db, { attendance: attRows });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/attendance/submit" && method === "POST") {
      const targetClass = db.students.some((s) => s.class_code === "7B") ? "7B" : db.classes[0]?.code || "7B";
      const roster = db.students.filter((s) => s.class_code === targetClass && s.status !== "Left");
      if (Object.keys(db.attToday).length < roster.length) return err(`Mark all ${roster.length} students before submitting`);
      let abs = 0;
      const attRows = [];
      for (const s of roster) {
        const c = db.attToday[s.name] || "P";
        if (c === "A") abs++;
        s.attendance_history = (s.attendance_history + c).slice(-8);
        if (c !== "A") s.last_active_days = 0;
        attRows.push({ session_date: todayIso, class_code: s.class_code || targetClass, student_admission_no: s.admission_no || "", student_name: s.name, status: c, present: c !== "A", updated_at: Date.now() });
      }
      db.kv.attSent = true;
      const actor = user.name || NAME_BY_ROLE[user.role] || "Trainer";
      addAudit(db, actor, `Submitted attendance for ${targetClass} (${roster.length - abs} present, ${abs} absent)`);
      const absentNames = roster.filter((s) => db.attToday[s.name] === "A").map((s) => s.name);
      if (absentNames.length) {
        addThreadMsg(db, { kind: "dm", title: `${targetClass} attendance`, members: ["mentor", "parent"], role: "mentor", senderName: actor, text: `${absentNames.join(", ")} marked absent for today\u2019s session. Please let me know if everything is fine.` });
        addNote(db, "parent", "alert", `Attendance update (${targetClass})`, `${absentNames.join(", ")} marked absent today`, "messages");
      }
      await saveDb(sb, db, { students: roster, attendance: attRows, settings: true });
      return json({ present: roster.length - abs, absent: abs, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/sections\/([^/]+)\/register$/)) && method === "POST") {
      const code = m[1];
      const { admissionNo, present, submit } = await readBody(req);
      const actor = user.name || NAME_BY_ROLE[user.role] || "Trainer";
      if (submit) {
        db.sectionRegisterDone[code] = todayIso;
        const members = db.students.filter((s) => s.class_code === code && s.status !== "Left");
        const absent = members.filter((x) => db.sectionRegisters[x.admission_no] === false).length;
        const attRows = members.map((x) => {
          const pres = db.sectionRegisters[x.admission_no] !== false;
          return { session_date: todayIso, class_code: code, student_admission_no: x.admission_no, student_name: x.name, status: pres ? "P" : "A", present: pres, updated_at: Date.now() };
        });
        addAudit(db, actor, `Submitted register for ${code}: ${members.length - absent} present, ${absent} absent`);
        await saveDb(sb, db, { attendance: attRows, settings: true });
        return json({ present: members.length - absent, absent, state: publicState(db) });
      }
      if (admissionNo !== void 0) {
        db.sectionRegisters[admissionNo] = !!present;
        const st = db.students.find((s) => s.admission_no === admissionNo);
        const attRows = st ? [{ session_date: todayIso, class_code: code, student_admission_no: admissionNo, student_name: st.name, status: present ? "P" : "A", present: !!present, updated_at: Date.now() }] : [];
        await saveDb(sb, db, { attendance: attRows });
      }
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/sessions" && method === "POST") {
      const { date, topic } = await readBody(req);
      if (!date || !topic) return err("Add a date and a topic");
      if (date < todayIso) return err("Pick a date in the future");
      const n = Math.max(0, ...db.sessions.map((s) => s.n)) + 1;
      const newSess = { n, d: date, tm: "4:00 PM", topic, room: "Lab 2", x: false, moved: null };
      db.sessions.push(newSess);
      addAudit(db, user.name || "Trainer", `Added Session ${n}: ${topic}`);
      addNote(db, "student", "cal", "New session added", `${topic}, ${dlabel(date)}`, "schedule");
      addNote(db, "parent", "cal", "New session added", `${topic}, ${dlabel(date)}`, "schedule");
      await saveDb(sb, db, { sessions: [newSess] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/sessions\/(\d+)\/reschedule$/)) && method === "PATCH") {
      const n = Number(m[1]);
      const { date } = await readBody(req);
      const s = db.sessions.find((x) => x.n === n);
      if (!s) return err("Session not found", 404);
      if (!date || date === s.d) return err("Pick a different date first");
      if (date < todayIso) return err("Pick a date in the future");
      const old = dlabel(s.d);
      s.moved = s.d;
      s.d = date;
      const actor = user.name || "Trainer";
      addAudit(db, actor, `Moved Session ${n} from ${old} to ${dlabel(date)}`);
      addThreadMsg(db, { threadKey: "ann-par", kind: "announce", authorRole: "mentor", title: "Class parents", audience: "All parents", members: ["mentor", "parent"], role: "mentor", senderName: actor, text: `Session ${n} (${s.topic}) has moved from ${old} to ${dlabel(date)}, ${s.tm}.` });
      addNote(db, "student", "cal", `Session ${n} moved`, `Now ${dlabel(date)}, ${s.tm}`, "schedule");
      addNote(db, "parent", "cal", `Session ${n} moved`, `Now ${dlabel(date)}, ${s.tm}`, "schedule");
      await saveDb(sb, db, { sessions: [s] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/sessions\/(\d+)\/cancel$/)) && method === "POST") {
      const n = Number(m[1]);
      const s = db.sessions.find((x) => x.n === n);
      if (!s) return err("Session not found", 404);
      s.x = true;
      const actor = user.name || "Trainer";
      addAudit(db, actor, `Cancelled Session ${n}`);
      addThreadMsg(db, { threadKey: "ann-par", kind: "announce", authorRole: "mentor", title: "Class parents", audience: "All parents", members: ["mentor", "parent"], role: "mentor", senderName: actor, text: `Session ${n} (${s.topic}) on ${dlabel(s.d)} is cancelled. A new date will follow.` });
      addNote(db, "student", "alert", `Session ${n} cancelled`, dlabel(s.d), "schedule");
      addNote(db, "parent", "alert", `Session ${n} cancelled`, dlabel(s.d), "schedule");
      await saveDb(sb, db, { sessions: [s] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/recordings" && method === "POST") {
      const form = await req.formData();
      const sessionNo = Number(form.get("sessionNo"));
      const s = db.sessions.find((x) => x.n === sessionNo);
      if (!s) return err("Choose a valid session");
      const dur = Math.round(Number(form.get("durationMin") || 45));
      if (!(dur >= 5 && dur <= 180)) return err("Length must be 5 to 180 minutes");
      const title = String(form.get("title") || "").trim() || s.topic;
      const ch = String(form.get("chapters") || "").split("\n").map((l) => l.trim().match(/^(\d+):(\d{2})\s+(.+)$/)).filter((x) => !!x).map((mt) => [Math.round((+mt[1] * 60 + +mt[2]) / 60 * 100) / 100, mt[3], "In this part: " + mt[3] + "."]).filter((c) => Number(c[0]) < dur);
      if (!ch.length || ch[0][0] !== 0) ch.unshift([0, "Full session", "The whole class, from start to finish."]);
      const res = String(form.get("resources") || "").split(",").map((x) => x.trim()).filter(Boolean);
      const file = form.get("file");
      let src = String(form.get("url") || "").trim() || "Class recording";
      if (file && typeof file !== "string") {
        const safeKey = `rec-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        src = await saveUploadedFileToStorage(sb, safeKey, file);
      }
      const newRec = { id: "v" + sessionNo, sess: sessionNo, title, date: s.d, dur, pub: true, src, res, ch, createdAt: Date.now() };
      db.recordings = db.recordings.filter((x) => x.id !== newRec.id);
      db.recordings.unshift(newRec);
      db.recordings.sort((a, b) => b.sess - a.sess);
      const actor = user.name || "Trainer";
      addAudit(db, actor, `Published recording for Session ${sessionNo}: ${title}`);
      addNote(db, "student", "play", `New recording: Session ${sessionNo}`, title, "recordings");
      addNote(db, "parent", "play", `New recording: Session ${sessionNo}`, `${title}. Available to catch up.`, "recordings");
      addThreadMsg(db, { threadKey: "ann-par", kind: "announce", authorRole: "mentor", title: "Class parents", audience: "All parents", members: ["mentor", "parent"], role: "mentor", senderName: actor, text: `The recording for Session ${sessionNo} (${title}) is ready. Students can watch it under Recordings.` });
      await saveDb(sb, db, { recordings: [newRec] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/recordings\/([^/]+)\/visibility$/)) && method === "PATCH") {
      const r = db.recordings.find((x) => x.id === m[1]);
      if (!r) return err("Not found", 404);
      r.pub = !r.pub;
      addAudit(db, user.name || "Trainer", `${r.pub ? "Showed" : "Hid"} recording "${r.title}"`);
      await saveDb(sb, db, { recordings: [r] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/recordings\/([^/]+)$/)) && method === "DELETE") {
      const r = db.recordings.find((x) => x.id === m[1]);
      if (!r) return err("Not found", 404);
      db.recordings = db.recordings.filter((x) => x.id !== r.id);
      addAudit(db, user.name || "Trainer", `Deleted recording "${r.title}"`);
      await saveDb(sb, db, { deleteRecordingId: r.id });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/recordings\/([^/]+)\/progress$/)) && method === "POST") {
      const r = db.recordings.find((x) => x.id === m[1]);
      if (!r) return err("Not found", 404);
      const { pos = 0 } = await readBody(req);
      const cur = db.watch[r.id] || { pos: 0, done: false };
      let awarded = 0;
      const touchedStu = [];
      if (!cur.done && Number(pos) >= r.dur * 60 * 0.9) {
        cur.done = true;
        awarded = 20;
        if (me) {
          me.xp += 20;
          me.week_xp += 20;
          touchedStu.push(me);
        }
        addAudit(db, user.name || "Student", `Finished recording "${r.title}"`);
        addNote(db, "mentor", "check", `${user.name || "Student"} caught up`, `Finished the Session ${r.sess} recording`, "recordings");
      }
      cur.pos = Number(pos);
      db.watch[r.id] = cur;
      await saveDb(sb, db, { recordings: [r], students: touchedStu });
      return json({ awarded, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/recordings\/([^/]+)\/notes$/)) && method === "POST") {
      const { at = 0, text = "" } = await readBody(req);
      if (!text.trim()) return err("Write a note first");
      if (!db.vnotes[m[1]]) db.vnotes[m[1]] = [];
      const noteRow = { id: Date.now(), recording_id: m[1], at_sec: Math.floor(Number(at)), text: text.trim() };
      db.vnotes[m[1]].push({ id: noteRow.id, at: noteRow.at_sec, text: noteRow.text });
      await saveDb(sb, db, { recordingNotes: [noteRow] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/recordings\/([^/]+)\/ask$/)) && method === "POST") {
      const r = db.recordings.find((x) => x.id === m[1]);
      const { timeLabel = "0:00", question = "" } = await readBody(req);
      if (!r || !question.trim()) return err("Write your question first");
      const actor = user.name || "Student";
      addThreadMsg(db, { kind: "dm", title: `Question on "${r.title}" at ${timeLabel}`, members: ["student", "mentor"], role: "student", senderName: actor, text: question.trim() });
      addNote(db, "mentor", "inbox", `New message from ${actor}`, `Question on "${r.title}" at ${timeLabel}`, "announce");
      addAudit(db, actor, `Asked a question on "${r.title}"`);
      await saveDb(sb, db);
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/recordings/offline" && method === "POST") {
      const { mb } = await readBody(req);
      db.kv.offline = { n: 1, mb: mb || 34 };
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/kits" && method === "POST") {
      const { studentName = "", kitId = "", status = "Issued", note = "" } = await readBody(req);
      const n = String(studentName).trim();
      const id = String(kitId).trim();
      if (!n || !id) return err("Enter both student name and kit ID");
      let savedKit = db.kits.find((k) => k.n.toLowerCase() === n.toLowerCase());
      if (savedKit) {
        savedKit.id = id;
        savedKit.st = status;
        savedKit.note = String(note || "").trim();
      } else {
        savedKit = { n, id, st: status, note: String(note || "").trim() };
        db.kits.push(savedKit);
      }
      addAudit(db, user.name, `Saved kit ${id} for ${n} (${status})`);
      await saveDb(sb, db, { kits: [savedKit] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/kits/stock" && method === "POST") {
      const { stock } = await readBody(req);
      db.kv.stock = Math.max(0, Number(stock) || 0);
      addAudit(db, user.name, `Updated storeroom spare kits to ${db.kv.stock}`);
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/kits\/([^/]+)\/status$/)) && method === "POST") {
      const studentName = decodeURIComponent(m[1]);
      const kit = db.kits.find((k) => k.n === studentName);
      if (!kit) return err("Kit not found", 404);
      const { to } = await readBody(req);
      if (to === "Issued") kit.note = "";
      else if (to === "Damaged") {
        kit.note = "Reported damaged today";
        addNote(db, "admin", "alert", "Kit damaged", `${studentName}: ${kit.id}`, "kits");
      } else if (to === "Returned") {
        kit.note = "Returned in good order";
      }
      kit.st = to;
      addAudit(db, user.name, `Kit ${kit.id} for ${studentName}: ${to}`);
      await saveDb(sb, db, { kits: [kit] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/kits/request" && method === "POST") {
      const body = await readBody(req);
      const qty = Math.max(1, Math.min(20, Number(body.qty) || 6));
      const reason = body.reason || "New batch";
      const sch = user.school_name || db.schools[0]?.name || "Partner School";
      const id = "T-" + (1042 + db.tickets.length);
      const newTicket = { id, from: user.name, role: user.role, sch, kind: "Kit request", subj: `${qty} kits requested: ${reason}`, body: `Please dispatch ${qty} robotics kits to ${sch}. Reason: ${reason}.`, st: "Open", t: "Today", qty, rep: [] };
      db.tickets.unshift(newTicket);
      addAudit(db, user.name, `Requested ${qty} kits (${id})`);
      addNote(db, "hq", "box", "Kit request", `${sch}: ${qty} kits`, "support");
      await saveDb(sb, db, { tickets: [newTicket] });
      return json({ ticketId: id, state: publicState(db) });
    }
    if (lmsPath === "/threads" && method === "POST") {
      const { title = "", text = "", kind = "dm", audience = "", members = [] } = await readBody(req);
      if (!title.trim() || !text.trim()) return err("Add a subject and a message");
      const r = user.role;
      const actor = user.name || NAME_BY_ROLE[r] || "Member";
      const mems = Array.from(/* @__PURE__ */ new Set([r, ...members]));
      const threadId = addThreadMsg(db, { kind, authorRole: r, title: title.trim(), audience: audience || null, members: mems, role: r, senderName: actor, text: text.trim() });
      mems.forEach((mem) => {
        if (mem !== r) addNote(db, mem, "inbox", `New message from ${actor}`, title.trim(), MSGV[mem]);
      });
      addAudit(db, actor, `Sent ${kind === "announce" ? "an announcement" : "a message"} to ${audience || mems.join(", ")}`);
      await saveDb(sb, db);
      return json({ threadId, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/threads\/([^/]+)\/read$/)) && method === "POST") {
      const th = db.threads.find((t) => t.id === m[1]);
      if (th) {
        th.un[user.role] = 0;
        th.seen[user.role] = true;
      }
      await saveDb(sb, db, th ? { threads: [th] } : {});
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/threads\/([^/]+)\/reply$/)) && method === "POST") {
      const th = db.threads.find((t) => t.id === m[1]);
      if (!th) return err("Thread not found", 404);
      const { text = "" } = await readBody(req);
      if (!text.trim()) return err("Write a reply first");
      const now = Date.now();
      const actor = user.name || NAME_BY_ROLE[user.role] || "Member";
      const timeLabel = "Today, " + stamp();
      th.last = now;
      th.msgs.push({
        id: now + Math.random(),
        role: user.role,
        from: actor,
        text: text.trim(),
        t: timeLabel,
        ts: now
      });
      th.members.forEach((mem) => {
        if (mem !== user.role) {
          th.un[mem] = (th.un[mem] || 0) + 1;
          addNote(db, mem, "inbox", `New message from ${actor}`, th.title, MSGV[mem]);
        }
      });
      addAudit(db, actor, `Replied in "${th.title}"`);
      await saveDb(sb, db, {
        threads: [th],
        messages: [{ thread_id: th.id, role: user.role, sender_name: actor, body: text.trim(), time_label: timeLabel, created_at: now }]
      });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/threads\/([^/]+)\/escalate$/)) && method === "POST") {
      const th = db.threads.find((t) => t.id === m[1]);
      if (!th) return err("Thread not found", 404);
      const { to } = await readBody(req);
      const msgRows = [];
      if (!th.members.includes(to)) {
        th.members.push(to);
        th.un[to] = 1;
        const now = Date.now();
        const actor = user.name || NAME_BY_ROLE[user.role] || "Member";
        const timeLabel = "Today, " + stamp();
        const bodyTxt = `${actor} added ${RLAB[to]} to this conversation.`;
        th.last = now;
        th.msgs.push({ id: now, role: "system", from: "System", text: bodyTxt, t: timeLabel, ts: now });
        msgRows.push({ thread_id: th.id, role: "system", sender_name: "System", body: bodyTxt, time_label: timeLabel, created_at: now });
        addNote(db, to, "alert", "Escalated conversation", `${th.title}, from ${actor}`, MSGV[to]);
        addAudit(db, actor, `Added ${RLAB[to]} to "${th.title}"`);
      }
      await saveDb(sb, db, { threads: [th], messages: msgRows });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/consents\/([^/]+)\/toggle$/)) && method === "POST") {
      const c = db.consents.find((x) => x.id === m[1]);
      if (!c) return err("Consent not found", 404);
      if (c.req) return err("Required consent cannot be disabled");
      const { enabled } = await readBody(req);
      c.on = enabled !== void 0 ? !!enabled : !c.on;
      const actor = user.name || "Parent";
      addAudit(db, actor, `${c.on ? "Gave" : "Withdrew"} consent: ${c.t}`);
      addNote(db, "mentor", "shield", "A parent changed consent", `${c.t} is now ${c.on ? "on" : "off"}`);
      addNote(db, "admin", "shield", "Consent change logged", `${c.t}: ${c.on ? "on" : "off"}`, "records");
      await saveDb(sb, db, { consents: [c] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/data-requests" && method === "POST") {
      const { kind } = await readBody(req);
      const label = kind === "export" ? "Data export" : "Erasure request";
      const reqRow = { id: Date.now(), kind: label, requested_by: user.name || "Parent", requested_at: "Requested today", status: "Queued" };
      db.dataRequests.unshift(reqRow);
      const sch = user.school_name || db.schools[0]?.name || "Partner School";
      addAudit(db, reqRow.requested_by, `${label} requested`);
      addNote(db, "admin", "shield", "Data request from a parent", `${reqRow.requested_by}: see audit log`, "records");
      addNote(db, "hq", "shield", "Data request raised", sch, "audit");
      await saveDb(sb, db, { dataRequests: [reqRow] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/leaderboard/hifive" && method === "POST") {
      const { studentName } = await readBody(req);
      const st = db.students.find((s) => s.name === studentName);
      if (st) st.high_fives += 1;
      await saveDb(sb, db, { students: st ? [st] : [] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/leaderboard/toggle" && method === "POST") {
      const { on } = await readBody(req);
      db.kv.boardOn = on !== void 0 ? !!on : !db.kv.boardOn;
      addAudit(db, user.name || "Trainer", db.kv.boardOn ? "Showed the class leaderboard" : "Paused the class leaderboard");
      addNote(db, "student", "award", db.kv.boardOn ? "Leaderboard is back" : "Leaderboard paused", "Set by your trainer", "board");
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/challenges" && method === "POST") {
      const { t, end } = await readBody(req);
      if (!t || !end) return err("Add a name and an end date");
      db.kv.chal = { t, end };
      addAudit(db, user.name || "Robogenesis HQ", `Started program challenge "${t}"`);
      addNote(db, "student", "bolt", "New program challenge", `${t}. Most projects shared wins.`, "board");
      addNote(db, "mentor", "bolt", "New program challenge", t, "board");
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/challenges" && method === "DELETE") {
      if (db.kv.chal) addAudit(db, user.name || "Robogenesis HQ", `Ended program challenge "${db.kv.chal.t}"`);
      db.kv.chal = null;
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/competitions" && method === "POST") {
      if (!["mentor", "admin", "hq"].includes(user.role)) {
        return err("Only trainers, school admins, or HQ can create competitions.", 403);
      }
      const { name = "", date = "", venue = "", kind = "Robotics", deadline = "", description = "", grades = "Grades 5\u201310" } = await readBody(req);
      if (!String(name).trim() || !String(date).trim() || !String(venue).trim()) {
        return err("Enter competition name, competition date, and venue.");
      }
      const now = Date.now();
      const id = "comp-" + now;
      const dl = String(deadline || date).trim();
      const desc = String(description || "").trim();
      const comp = {
        id,
        n: String(name).trim(),
        date: String(date).trim(),
        venue: String(venue).trim(),
        kind: String(kind || "Robotics").trim(),
        deadline: dl,
        description: desc,
        grades: String(grades || "Grades 5\u201310").trim(),
        interested: [],
        registered: [],
        updatedAt: now
      };
      db.competitions.unshift(comp);
      db.kv.compAlert = {
        id,
        name: comp.n,
        date: comp.date,
        deadline: dl,
        venue: comp.venue,
        kind: comp.kind,
        updatedAt: now,
        message: desc || `New competition scheduled at ${comp.venue}. Show your interest before registration closes!`
      };
      addAudit(db, user.name || "Trainer", `Published upcoming competition "${comp.n}" (${dlabel(comp.date)})`);
      addNote(db, "student", "flag", `New competition: ${comp.n}`, `${dlabel(comp.date)} \xB7 ${comp.venue} \xB7 Show interest!`, "comps");
      addNote(db, "parent", "flag", `Upcoming competition: ${comp.n}`, `${dlabel(comp.date)} at ${comp.venue}`, "schedule");
      addNote(db, "admin", "flag", `Competition listed: ${comp.n}`, `${dlabel(comp.date)} \xB7 ${comp.venue}`, "comps");
      addNote(db, "hq", "flag", `School competition added: ${comp.n}`, `${comp.venue} \xB7 ${dlabel(comp.date)}`, "comps");
      await saveDb(sb, db, { competitions: [comp], settings: true });
      return json({ competitionId: id, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/competitions\/([^/]+)$/)) && method === "PATCH") {
      if (!["mentor", "admin", "hq"].includes(user.role)) {
        return err("Only trainers, school admins, or HQ can update competitions.", 403);
      }
      const comp = db.competitions.find((c) => c.id === m[1]);
      if (!comp) return err("Competition not found", 404);
      const { name, date, venue, kind, deadline, description, grades } = await readBody(req);
      if (name !== void 0 && String(name).trim()) comp.n = String(name).trim();
      if (date !== void 0 && String(date).trim()) comp.date = String(date).trim();
      if (venue !== void 0 && String(venue).trim()) comp.venue = String(venue).trim();
      if (kind !== void 0 && String(kind).trim()) comp.kind = String(kind).trim();
      if (deadline !== void 0) comp.deadline = String(deadline).trim();
      if (description !== void 0) comp.description = String(description).trim();
      if (grades !== void 0) comp.grades = String(grades).trim();
      const now = Date.now();
      comp.updatedAt = now;
      db.kv.compAlert = {
        id: comp.id,
        name: comp.n,
        date: comp.date,
        deadline: comp.deadline || "",
        venue: comp.venue,
        kind: comp.kind,
        updatedAt: now,
        message: comp.description || `Updated by ${user.name || "Trainer"}: ${comp.n} on ${dlabel(comp.date)} at ${comp.venue}.`
      };
      addAudit(db, user.name || "Trainer", `Updated competition "${comp.n}" (${dlabel(comp.date)}, ${comp.venue})`);
      addNote(db, "student", "flag", `Competition updated: ${comp.n}`, `Date: ${dlabel(comp.date)} \xB7 Venue: ${comp.venue}. Show interest!`, "comps");
      addNote(db, "parent", "flag", `Competition updated: ${comp.n}`, `${dlabel(comp.date)} \xB7 ${comp.venue}`, "schedule");
      addNote(db, "admin", "flag", `Competition updated: ${comp.n}`, `${dlabel(comp.date)} \xB7 ${comp.venue}`, "comps");
      await saveDb(sb, db, { competitions: [comp], settings: true });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/competitions\/([^/]+)\/interest$/)) && method === "POST") {
      const comp = db.competitions.find((c) => c.id === m[1]);
      if (!comp) return err("Competition not found", 404);
      const { name = "", classCode = "", preferredRole = "Builder / Coder", contact = "", notes = "" } = await readBody(req);
      const stuName = String(name).trim() || user.name || "Student";
      comp.interested = (comp.interested || []).filter((x) => x.name !== stuName);
      const nowInt = Date.now();
      const atStr = new Date(nowInt).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) + ", " + stamp();
      const clsStr = String(classCode || db.students.find((s) => s.name === stuName)?.class_code || "").trim();
      const roleStr = String(preferredRole || "Builder / Coder").trim();
      const contactStr = String(contact || "").trim();
      const notesStr = String(notes || "").trim();
      comp.interested.unshift({
        name: stuName,
        classCode: clsStr,
        preferredRole: roleStr,
        contact: contactStr,
        notes: notesStr,
        ts: nowInt,
        at: atStr
      });
      if (!db.kv.dismissedCompAlerts) db.kv.dismissedCompAlerts = {};
      const userKey = String(user.id || user.name || "student");
      db.kv.dismissedCompAlerts[userKey] = `${comp.id}:${comp.updatedAt || 0}`;
      addAudit(db, stuName, `Expressed interest in "${comp.n}" (${roleStr})`);
      addNote(db, "mentor", "flag", `Student interested: ${stuName}`, `${comp.n} \xB7 Role: ${roleStr}`, "comps");
      addNote(db, "admin", "flag", `Competition interest: ${stuName}`, `${comp.n}`, "comps");
      const entryRow = {
        competition_id: comp.id,
        student_name: stuName,
        class_code: clsStr,
        preferred_role: roleStr,
        contact: contactStr,
        notes: notesStr,
        is_interested: true,
        is_registered: (comp.registered || []).includes(stuName),
        submitted_at: atStr,
        created_at: nowInt
      };
      await saveDb(sb, db, { competitionEntries: [entryRow], settings: true });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/competitions\/([^/]+)\/dismiss-alert$/)) && method === "POST") {
      const comp = db.competitions.find((c) => c.id === m[1]);
      const body = await readBody(req);
      if (!db.kv.dismissedCompAlerts) db.kv.dismissedCompAlerts = {};
      const userKey = String(user.id || user.name || user.role || "student");
      db.kv.dismissedCompAlerts[userKey] = `${m[1]}:${comp?.updatedAt || body?.updatedAt || 0}`;
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/competitions\/([^/]+)\/register$/)) && method === "POST") {
      if (!["mentor", "admin", "hq"].includes(user.role)) {
        return err("Only trainers or school admins can register students.", 403);
      }
      const comp = db.competitions.find((c) => c.id === m[1]);
      if (!comp) return err("Competition not found", 404);
      const { students = [] } = await readBody(req);
      const incoming = Array.isArray(students) ? students.map((s) => String(s).trim()).filter(Boolean) : [];
      if (!incoming.length) return err("Select at least one student to register.");
      comp.registered = Array.from(/* @__PURE__ */ new Set([...comp.registered || [], ...incoming]));
      const entryRows = incoming.map((stuName) => {
        const intItem = (comp.interested || []).find((x) => x.name === stuName);
        const stuObj = db.students.find((s) => s.name === stuName);
        return {
          competition_id: comp.id,
          student_name: stuName,
          class_code: intItem?.classCode || stuObj?.class_code || "",
          preferred_role: intItem?.preferredRole || "Builder / Coder",
          contact: intItem?.contact || "",
          notes: intItem?.notes || "",
          is_interested: !!intItem,
          is_registered: true,
          submitted_at: intItem?.at || "",
          created_at: intItem?.ts || Date.now()
        };
      });
      addAudit(db, user.name || "Trainer", `Registered ${incoming.length} student(s) for "${comp.n}": ${incoming.join(", ")}`);
      addNote(db, "student", "check", `Registered for ${comp.n}!`, `Confirmed roster includes: ${incoming.join(", ")}`, "comps");
      addNote(db, "parent", "check", "Competition registration confirmed", `${comp.n} (${dlabel(comp.date)})`, "schedule");
      addNote(db, "admin", "check", `${incoming.length} registered for ${comp.n}`, incoming.join(", "), "comps");
      await saveDb(sb, db, { competitionEntries: entryRows });
      return json({ registered: comp.registered, state: publicState(db) });
    }
    if (lmsPath === "/newsletter" && method === "POST") {
      if (!["mentor", "admin", "hq"].includes(user.role)) {
        return err("Only trainers, school admins, or HQ can publish newsletter announcements.", 403);
      }
      const ct = req.headers.get("content-type") || "";
      let kind = "announcement", title = "", body = "", schoolName = "";
      let mediaFile = null;
      if (ct.includes("multipart/form-data")) {
        const form = await req.formData();
        kind = String(form.get("kind") || "announcement");
        title = String(form.get("title") || "").trim();
        body = String(form.get("body") || "").trim();
        schoolName = String(form.get("schoolName") || "").trim();
        const mf = form.get("media");
        if (mf instanceof File && mf.size > 0) mediaFile = mf;
      } else {
        const parsed = await readBody(req);
        kind = String(parsed.kind || "announcement");
        title = String(parsed.title || "").trim();
        body = String(parsed.body || "").trim();
        schoolName = String(parsed.schoolName || "").trim();
      }
      if (!title || !body) return err("Add a headline and message for the community newsletter.");
      let mediaName = "", mediaUrl = "", mediaKind = "";
      if (mediaFile) {
        mediaName = mediaFile.name;
        const safeKey = `nl-${Date.now()}-${mediaFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        mediaUrl = await saveUploadedFileToStorage(sb, safeKey, mediaFile);
        mediaKind = /\.(mp4|mov|webm|m4v)$/i.test(mediaFile.name) ? "video" : /\.(png|jpe?g|gif|webp)$/i.test(mediaFile.name) ? "image" : "file";
      }
      const id = "nl-" + Date.now();
      const sch = schoolName || user.school_name || "All Partner Schools";
      const label = user.role === "mentor" ? "Trainer" : user.label || RLAB[user.role] || "Staff";
      if (!Array.isArray(db.newsletter)) db.newsletter = [];
      const newPost = {
        id,
        kind,
        title,
        body,
        authorName: user.name || "Trainer",
        authorRole: user.role,
        authorLabel: label,
        schoolName: sch,
        mediaName,
        mediaUrl,
        mediaKind,
        reactions: { "\u{1F3C6}": 1, "\u{1F44F}": 1, "\u{1F525}": 0 },
        comments: [],
        createdAt: Date.now()
      };
      db.newsletter.unshift(newPost);
      const tag = kind === "winning" ? "Winning Moment" : "Newsletter";
      ["student", "parent", "mentor", "admin", "hq"].forEach((r) => {
        addNote(db, r, kind === "winning" ? "award" : "mega", `${tag}: ${title}`, `By ${user.name} \xB7 ${sch}`, "newsletter");
      });
      addAudit(db, user.name || "Trainer", `Published newsletter ${kind}: "${title}"`);
      await saveDb(sb, db, { newsletter: [newPost] });
      return json({ postId: id, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/newsletter\/([^/]+)\/comment$/)) && method === "POST") {
      const post = (db.newsletter || []).find((p2) => p2.id === m[1]);
      if (!post) return err("Newsletter post not found", 404);
      const { text = "" } = await readBody(req);
      if (!String(text).trim()) return err("Write a message first");
      if (!Array.isArray(post.comments)) post.comments = [];
      const label = user.role === "mentor" ? "Trainer" : user.label || RLAB[user.role] || user.role;
      const nowNl = Date.now();
      const timeLabel = "Today, " + stamp();
      const sch = user.school_name || db.schools[0]?.name || "Partner School";
      const commentId = "nc-" + nowNl;
      post.comments.push({
        id: commentId,
        authorName: user.name || "Member",
        authorRole: user.role,
        authorLabel: label,
        schoolName: sch,
        text: String(text).trim(),
        ts: nowNl,
        at: timeLabel
      });
      const commentRow = {
        id: commentId,
        post_id: post.id,
        author_name: user.name || "Member",
        author_role: user.role,
        author_label: label,
        school_name: sch,
        body: String(text).trim(),
        time_label: timeLabel,
        created_at: nowNl
      };
      await saveDb(sb, db, { newsletterComments: [commentRow] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/newsletter\/([^/]+)\/react$/)) && method === "POST") {
      const post = (db.newsletter || []).find((p2) => p2.id === m[1]);
      if (!post) return err("Newsletter post not found", 404);
      const { emoji = "\u{1F44F}" } = await readBody(req);
      if (!post.reactions) post.reactions = {};
      post.reactions[emoji] = (post.reactions[emoji] || 0) + 1;
      await saveDb(sb, db, { newsletter: [post] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/war-room/push" && method === "POST") {
      const { compId } = await readBody(req);
      const comp = db.competitions.find((c) => c.id === compId);
      if (!comp) return err("Competition not found", 404);
      db.kv.warReq = { comp: comp.id, note: `${comp.n} is on ${dlabel(comp.date)}. Please pick the team and open it.` };
      const sch = user.school_name || db.schools[0]?.name || "Partner School";
      addAudit(db, user.name || "Robogenesis HQ", `Pushed War Room for ${comp.n} to ${sch}`);
      addNote(db, "mentor", "flag", "Open a War Room", `HQ pushed ${comp.n}. Pick your team.`, "war");
      addNote(db, "admin", "flag", "War Room requested", comp.n, "war");
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    const getActiveWar = (reqUrl, warId) => {
      const rooms = Array.isArray(db.warRooms) ? db.warRooms : db.war ? [db.war] : [];
      const wid = warId || reqUrl.searchParams.get("warId") || "";
      return (wid ? rooms.find((x) => x.id === wid) : rooms[0]) || null;
    };
    const syncPrimaryWar = () => {
      const rooms = Array.isArray(db.warRooms) ? db.warRooms : [];
      db.war = rooms[0] || null;
    };
    if (lmsPath === "/war-room/open" && method === "POST") {
      const { compId, teamName = "", team = [], focus = "" } = await readBody(req);
      if (team.length < 1 || team.length > 6) return err("Choose 1 to 6 students");
      const comp = db.competitions.find((c) => c.id === compId);
      if (!comp) return err("Competition not found", 404);
      const WR_ROLES = ["Driver", "Builder", "Coder", "Tester", "Strategist", "Scribe"];
      const WR_LIST = ["Robot completes 3 clean laps in a row", "Battery charged and one spare packed", "Code frozen and backed up", "Everyone has read the rulebook", "Permission slips received from parents", "Travel and reporting time confirmed", "Spare parts and tools packed"];
      const roles = {};
      team.forEach((n, i) => {
        roles[n] = WR_ROLES[i % WR_ROLES.length];
      });
      const now = Date.now();
      const warId = "w" + now;
      if (!Array.isArray(db.warRooms)) db.warRooms = db.war ? [db.war] : [];
      const sameCompCount = db.warRooms.filter((x) => x.comp === comp.id).length;
      const tName = String(teamName || "").trim() || `Team ${sameCompCount + 1}`;
      const actor = user.name || "Trainer";
      const sch = user.school_name || db.schools[0]?.name || "Partner School";
      const welcomeMsg = { role: user.role || "mentor", from: actor, text: `Welcome to the War Room (${tName}) for ${comp.n}. Log every practice and tick the checklist as you finish things.`, t: "Today, " + stamp(), ts: now };
      const newWar = {
        id: warId,
        comp: comp.id,
        teamName: tName,
        team,
        roles,
        focus,
        list: WR_LIST.map((t, i) => ({ id: `${warId}-i${i}`, t, done: false, by: "" })),
        logs: [],
        chat: [welcomeMsg],
        xpGot: {},
        createdAt: now
      };
      db.warRooms.unshift(newWar);
      syncPrimaryWar();
      db.kv.warReq = null;
      addAudit(db, actor, `Opened War Room "${tName}" for ${comp.n} (${team.length} students)`);
      addNote(db, "student", "flag", `War Room opened (${tName})`, `${comp.n} \xB7 ${dlabel(comp.date)}`, "war");
      addNote(db, "parent", "flag", `Competition team War Room (${tName})`, `${comp.n}. Permission slips will be needed.`, "home");
      addNote(db, "admin", "flag", `War Room opened (${tName})`, `${comp.n} \xB7 ${team.length} students`, "war");
      addNote(db, "hq", "flag", `${sch} opened a War Room`, `${comp.n} \xB7 ${tName}`, "comps");
      await saveDb(sb, db, { war: { row: newWar, members: true, tasks: true, newMsg: welcomeMsg }, settings: true });
      return json({ warId: newWar.id, state: publicState(db) });
    }
    if (lmsPath === "/war-room/focus" && method === "PATCH") {
      const { warId, focus = "" } = await readBody(req);
      if (!focus.trim()) return err("Write the focus first");
      const targetWar = getActiveWar(new URL(req.url), warId);
      if (!targetWar) return err("No active War Room", 404);
      targetWar.focus = focus.trim();
      const actor = user.name || "Trainer";
      const focusMsg = { role: "system", from: `${actor} (pinned)`, text: "Today\u2019s focus: " + focus.trim(), t: "Today, " + stamp(), ts: Date.now() };
      targetWar.chat.push(focusMsg);
      addAudit(db, actor, `Updated War Room focus (${targetWar.teamName || "Team"})`);
      addNote(db, "student", "flag", "New focus for today", focus.trim(), "war");
      await saveDb(sb, db, { war: { row: targetWar, newMsg: focusMsg } });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/war-room/checklist" && method === "POST") {
      const { warId, title = "" } = await readBody(req);
      if (!title.trim()) return err("Write the item first");
      const targetWar = getActiveWar(new URL(req.url), warId);
      if (!targetWar) return err("No active War Room", 404);
      targetWar.list.push({ id: `${targetWar.id}-i${Date.now()}`, t: title.trim(), done: false, by: "" });
      addAudit(db, user.name || "Trainer", "Added checklist item");
      await saveDb(sb, db, { war: { row: targetWar, tasks: true } });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/war-room\/checklist\/([^/]+)$/)) && method === "PATCH") {
      const { warId, done } = await readBody(req);
      const targetWar = getActiveWar(new URL(req.url), warId);
      if (!targetWar) return err("No active War Room", 404);
      const item = targetWar.list.find((x) => x.id === m[1]);
      if (!item) return err("Item not found", 404);
      const actor = user.name || NAME_BY_ROLE[user.role] || "Member";
      item.done = !!done;
      item.by = item.done ? actor.split(" ")[0] : "";
      let awarded = 0;
      const touchedStu = [];
      if (item.done && user.role === "student" && !targetWar.xpGot[item.id]) {
        targetWar.xpGot[item.id] = 1;
        awarded = 10;
        if (me) {
          me.xp += 10;
          me.week_xp += 10;
          touchedStu.push(me);
        }
      }
      addAudit(db, actor, `${item.done ? "Ticked" : "Unticked"} "${item.t}"`);
      if (user.role === "student") addNote(db, "mentor", "flag", "War Room checklist", `${actor} ticked: ${item.t}`, "war");
      await saveDb(sb, db, { war: { row: targetWar, tasks: true }, students: touchedStu });
      return json({ awarded, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/war-room\/checklist\/([^/]+)$/)) && method === "DELETE") {
      const targetWar = getActiveWar(new URL(req.url));
      if (targetWar) targetWar.list = targetWar.list.filter((x) => x.id !== m[1]);
      await saveDb(sb, db, targetWar ? { war: { row: targetWar, deleteTaskId: m[1] } } : {});
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/war-room/logs" && method === "POST") {
      const { warId, lap, runs, lost = 0, note = "" } = await readBody(req);
      const targetWar = getActiveWar(new URL(req.url), warId);
      if (!targetWar) return err("No active War Room", 404);
      const t = Number(lap), r = Number(runs), l = Number(lost);
      if (!(t >= 3 && t <= 120)) return err("Enter a lap time between 3 and 120 seconds");
      if (!(r >= 1)) return err("How many runs did you do?");
      const actor = user.name || "Member";
      const logObj = { who: actor, when: "Today", t: +t.toFixed(1), r, l, n: note.trim() || "\u2014" };
      targetWar.logs.push(logObj);
      addAudit(db, actor, `Logged practice: ${t} s best lap`);
      if (user.role === "student") addNote(db, "mentor", "bolt", "New practice logged", `${actor}: ${t} s best lap`, "war");
      await saveDb(sb, db, { war: { row: targetWar, newLog: logObj } });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/war-room/roles" && method === "PATCH") {
      const { warId, studentName, role } = await readBody(req);
      const targetWar = getActiveWar(new URL(req.url), warId);
      if (!targetWar) return err("No active War Room", 404);
      targetWar.roles[studentName] = role;
      addAudit(db, user.name || "Trainer", `Set ${studentName} as ${role}`);
      await saveDb(sb, db, { war: { row: targetWar, members: true } });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/war-room/chat" && method === "POST") {
      const { warId, text = "" } = await readBody(req);
      const targetWar = getActiveWar(new URL(req.url), warId);
      if (!targetWar) return err("No active War Room", 404);
      if (!text.trim()) return err("Write a message");
      const actor = user.name || "Member";
      const chatMsg = { role: user.role, from: actor, text: text.trim(), t: "Today, " + stamp(), ts: Date.now() };
      targetWar.chat.push(chatMsg);
      if (user.role === "student") addNote(db, "mentor", "inbox", "War Room message", `${actor}: ${text.trim().slice(0, 60)}`, "war");
      if (user.role === "mentor") addNote(db, "student", "inbox", "War Room message", `${actor}: ${text.trim().slice(0, 60)}`, "war");
      await saveDb(sb, db, { war: { row: targetWar, newMsg: chatMsg } });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/war-room/close" && method === "POST") {
      const { warId, result = "" } = await readBody(req);
      const targetWar = getActiveWar(new URL(req.url), warId);
      if (!targetWar) return err("No active War Room", 404);
      const comp = db.competitions.find((c) => c.id === targetWar.comp);
      const resTxt = result.trim() || "Closed";
      const closeId = targetWar.id;
      const teamLabel = targetWar.teamName ? `${comp ? comp.n : targetWar.comp} (${targetWar.teamName})` : comp ? comp.n : targetWar.comp;
      db.warPast.unshift({ id: closeId, n: teamLabel, comp: targetWar.comp, teamName: targetWar.teamName || "", team: targetWar.team, result: resTxt });
      db.warRooms = (db.warRooms || []).filter((x) => x.id !== closeId);
      syncPrimaryWar();
      const sch = user.school_name || db.schools[0]?.name || "Partner School";
      addAudit(db, user.name || "Trainer", `Closed War Room for ${teamLabel}: ${resTxt}`);
      addNote(db, "student", "award", "War Room closed", `${teamLabel}: ${resTxt}`, "board");
      addNote(db, "hq", "award", `${sch} result`, `${teamLabel}: ${resTxt}`, "comps");
      await saveDb(sb, db, { war: { closeId, result: resTxt } });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/tasks" && method === "POST") {
      const { title, description = "", to, due, priority = "Normal" } = await readBody(req);
      if (!title || !due) return err("Add a task and a due date");
      const actor = user.name || NAME_BY_ROLE[user.role] || "Staff";
      const newTask = { id: "k" + Date.now(), t: title, d: description || "See details with the sender.", from: user.role, to, due, prio: priority, st: "Open", auto_rule: null, autoNote: null };
      db.tasks.unshift(newTask);
      addAudit(db, actor, `Assigned task "${title}" to ${RLAB[to] || to}`);
      addNote(db, to, "list", "New task from " + (RLAB[user.role] || actor), title, "tasks");
      await saveDb(sb, db, { tasks: [newTask] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/tasks\/([^/]+)$/)) && method === "PATCH") {
      const t = db.tasks.find((x) => x.id === m[1]);
      if (!t) return err("Task not found", 404);
      const { status } = await readBody(req);
      t.st = status;
      const actor = user.name || NAME_BY_ROLE[user.role] || "Staff";
      addAudit(db, actor, `Task "${t.t}" is ${status}`);
      if (status === "Done") addNote(db, t.from, "check", "Task completed", `${actor}: ${t.t}`, "tasks");
      await saveDb(sb, db, { tasks: [t] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/tickets" && method === "POST") {
      const { kind = "Question", subject = "", body = "" } = await readBody(req);
      if (!subject.trim() || !body.trim()) return err("Add a subject and some details.");
      const id = "T-" + (1042 + db.tickets.length);
      const sch = user.role === "hq" ? "Robogenesis" : user.school_name || db.schools[0]?.name || "Partner School";
      const newTicket = { id, from: user.name, role: user.role, sch, kind, subj: subject.trim(), body: body.trim(), st: "Open", t: "Today", qty: null, rep: [] };
      db.tickets.unshift(newTicket);
      addAudit(db, user.name, `Raised ${id}: ${subject.trim()}`);
      addNote(db, "hq", "help", "New support request", `${user.name}: ${subject.trim()}`, "support");
      await saveDb(sb, db, { tickets: [newTicket] });
      return json({ ticketId: id, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/tickets\/([^/]+)\/reply$/)) && method === "POST") {
      const t = db.tickets.find((x) => x.id === m[1]);
      if (!t) return err("Ticket not found", 404);
      const { text = "" } = await readBody(req);
      if (!text.trim()) return err("Write a reply first");
      t.rep.push({ by: user.name || "Robogenesis", text: text.trim() });
      if (t.st === "Open") t.st = "In progress";
      addAudit(db, user.name || "Robogenesis HQ", `Replied on ${t.id}`);
      addNote(db, t.role, "inbox", "Reply from Robogenesis", t.subj);
      await saveDb(sb, db, { tickets: [t] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/tickets\/([^/]+)\/status$/)) && method === "PATCH") {
      const t = db.tickets.find((x) => x.id === m[1]);
      if (!t) return err("Ticket not found", 404);
      const { status } = await readBody(req);
      t.st = status;
      let saveSettings = false;
      if (status === "Resolved" && t.kind === "Kit request" && t.qty) {
        db.kv.stock = (db.kv.stock || 0) + t.qty;
        saveSettings = true;
        t.rep.push({ by: "Robogenesis", text: `${t.qty} kits dispatched. They will reach the school in 5 working days.` });
        addNote(db, "admin", "box", "Kits dispatched", `${t.qty} kits added to your stock`, "kits");
      } else {
        addNote(db, t.role, "check", `Ticket ${status.toLowerCase()}`, t.subj);
      }
      addAudit(db, user.name || "Robogenesis HQ", `${t.id} marked ${status}`);
      await saveDb(sb, db, { tickets: [t], settings: saveSettings });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/admin/students" && method === "POST") {
      const { name = "", grade, section = "", parentMobile = "", avatar = "" } = await readBody(req);
      const mob = normMob(parentMobile);
      const lv = db.schoolSettings.levelLabel || "Grade";
      if (!name.trim() || !grade || !mob) return err(`Add a name, ${lv.toLowerCase()}, section and a valid 10-digit parent mobile number`);
      const code = section === "-" || !section ? String(grade) : `${grade}${section}`;
      const cls = db.classes.find((c) => c.code === code);
      if (!cls) return err("Class not found");
      const cnt = db.students.filter((s) => s.class_code === code && s.status !== "Left").length;
      if (cnt >= cls.capacity) return err(`${code} is full. Choose another section or add seats.`);
      const id = nextAdm(db);
      const stu = {
        admission_no: id,
        name: name.trim(),
        class_code: code,
        school_name: user.school_name || db.schools[0]?.name || null,
        roll: 0,
        status: "Awaiting consent",
        parent_contact: mob,
        me: db.students.length === 0,
        new: true,
        progress: 0,
        quiz_avg: 0,
        last_active_days: 0,
        xp: 0,
        streak: 0,
        week_xp: 0,
        badges_count: 0,
        projects_count: 0,
        attendance_history: "",
        sk: [0, 0, 0, 0, 0, 0],
        high_fives: 0,
        avatar: String(avatar || "")
      };
      db.students.push(stu);
      const rolled = reroll(db, code);
      const clsList = recalcClasses(db);
      addAudit(db, user.name, `Admitted ${name.trim()} to ${code} (${id}).`);
      await saveDb(sb, db, { students: rolled, classes: clsList });
      return json({ admissionNo: id, state: publicState(db) });
    }
    if (lmsPath === "/admin/students/import" && method === "POST") {
      const { csv = "" } = await readBody(req);
      const lines = String(csv).split("\n").map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return err("Paste at least one line");
      const lv = db.schoolSettings.levelLabel || "Grade";
      const errors = [];
      let ok = 0;
      const touched = /* @__PURE__ */ new Set();
      lines.forEach((line, idx) => {
        const [n, g, s, e] = line.replace(/\s+(?=\d{5}\s?\d)/g, " ").split(",").map((x) => (x || "").trim());
        const mob = normMob(e);
        const secClasses = db.classes.filter((c) => c.grade === Number(g));
        const cls = secClasses.find((k) => s ? k.section === s.toUpperCase() : !k.section);
        if (!n || !mob) {
          errors.push(`Line ${idx + 1}: needs a name and a valid 10-digit parent mobile number`);
          return;
        }
        if (!secClasses.length) {
          errors.push(`Line ${idx + 1}: ${lv} ${g} does not exist yet`);
          return;
        }
        if (!cls) {
          errors.push(`Line ${idx + 1}: ${lv} ${g} ${s ? "has no section " + s : "needs a section"}`);
          return;
        }
        const cnt = db.students.filter((st) => st.class_code === cls.code && st.status !== "Left").length;
        if (cnt >= cls.capacity) {
          errors.push(`Line ${idx + 1}: ${cls.code} is full`);
          return;
        }
        db.students.push({
          admission_no: nextAdm(db),
          name: n,
          class_code: cls.code,
          school_name: user.school_name || db.schools[0]?.name || null,
        roll: 0,
          status: "Awaiting consent",
          parent_contact: mob,
          me: false,
          new: true,
          progress: 0,
          quiz_avg: 0,
          last_active_days: 0,
          xp: 0,
          streak: 0,
          week_xp: 0,
          badges_count: 0,
          projects_count: 0,
          attendance_history: "",
          sk: [0, 0, 0, 0, 0, 0],
          high_fives: 0,
          avatar: ""
        });
        touched.add(cls.code);
        ok++;
      });
      const updatedStu = [];
      touched.forEach((c) => updatedStu.push(...reroll(db, c)));
      const clsList = recalcClasses(db);
      addAudit(db, user.name, `Imported ${ok} students${errors.length ? `, ${errors.length} skipped` : ""}`);
      await saveDb(sb, db, { students: updatedStu, classes: clsList });
      return json({ imported: ok, errors, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/admin\/students\/([^/]+)\/consent$/)) && method === "POST") {
      const s = db.students.find((x) => x.admission_no === m[1]);
      if (!s) return err("Student not found", 404);
      s.status = "Active";
      const clsList = recalcClasses(db);
      addAudit(db, "Parent of " + s.name, "Gave verified consent for " + s.name);
      await saveDb(sb, db, { students: [s], classes: clsList });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/admin\/students\/([^/]+)\/left$/)) && method === "POST") {
      const s = db.students.find((x) => x.admission_no === m[1]);
      if (!s) return err("Student not found", 404);
      s.status = "Left";
      const rolled = [s, ...reroll(db, s.class_code)];
      const clsList = recalcClasses(db);
      addAudit(db, user.name || "School Admin", `Marked ${s.name} as left ${s.class_code}. Record kept`);
      await saveDb(sb, db, { students: rolled, classes: clsList });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/admin\/students\/([^/]+)\/move$/)) && method === "PATCH") {
      const s = db.students.find((x) => x.admission_no === m[1]);
      const { targetClass } = await readBody(req);
      const to = db.classes.find((c) => c.code === targetClass);
      if (!s || !to) return err("Not found", 404);
      const cnt = db.students.filter((st) => st.class_code === to.code && st.status !== "Left").length;
      if (cnt >= to.capacity) return err(`${to.code} is full`);
      const from = s.class_code;
      s.class_code = to.code;
      const rolled = [...reroll(db, from), ...reroll(db, to.code)];
      const clsList = recalcClasses(db);
      addAudit(db, user.name || "School Admin", `Moved ${s.name} from ${from} to ${to.code}`);
      await saveDb(sb, db, { students: rolled, classes: clsList });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/admin/staff" && method === "POST") {
      const { name = "", email = "", role = "Trainer" } = await readBody(req);
      if (!name.trim() || !/.+@.+\..+/.test(email.trim())) return err("Add a name and a valid email");
      if (db.staff.some((s) => s.email.toLowerCase() === email.trim().toLowerCase())) return err("Staff email already exists");
      const st = { id: Date.now(), name: name.trim(), role, email: email.trim(), school_name: user.school_name || db.schools[0]?.name || null, status: "Invited" };
      db.staff.push(st);
      addAudit(db, user.name || "School Admin", `Invited ${name.trim()} as ${role}`);
      await saveDb(sb, db, { staff: [st] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/admin/classes/split" && method === "POST") {
      const { grade } = await readBody(req);
      const g = Number(grade);
      const cs = db.classes.filter((c) => c.grade === g);
      if (cs.length !== 1 || cs[0].section || cs[0].is_live) return err("Cannot split this grade");
      const oldCode = cs[0].code;
      const movedStu = [];
      db.students.forEach((s) => {
        if (s.class_code === oldCode) {
          s.class_code = `${g}A`;
          movedStu.push(s);
        }
      });
      cs[0].code = `${g}A`;
      cs[0].section = "A";
      cs[0].capacity = 40;
      const clsB = { code: `${g}B`, grade: g, section: "B", mentor_name: "Unassigned", medium: "English", capacity: 40, room: "Lab 1", is_live: 0, comp_pct: 0, att_pct: 0, risk_count: 0 };
      db.classes.push(clsB);
      await sb.from("lms_classes").delete().eq("code", oldCode);
      recalcClasses(db);
      addAudit(db, user.name || "School Admin", `Split Grade ${g} into sections A and B`);
      await saveDb(sb, db, { students: movedStu, classes: [cs[0], clsB] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/admin/classes/add-section" && method === "POST") {
      const g = Number((await readBody(req)).grade);
      const cs = db.classes.filter((c) => c.grade === g).sort((a, b) => a.section.localeCompare(b.section));
      const letter = String.fromCharCode(65 + cs.length);
      const newCls = { code: `${g}${letter}`, grade: g, section: letter, mentor_name: "Unassigned", medium: "English", capacity: cs[0]?.capacity || 40, room: "Lab 1", is_live: 0, comp_pct: 0, att_pct: 0, risk_count: 0 };
      db.classes.push(newCls);
      addAudit(db, user.name || "School Admin", `Added section ${g}${letter}`);
      await saveDb(sb, db, { classes: [newCls] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/admin\/classes\/([^/]+)$/)) && method === "DELETE") {
      const cls = db.classes.find((c) => c.code === m[1]);
      if (!cls || cls.is_live) return err("Cannot delete this class");
      if (db.students.some((s) => s.class_code === cls.code && s.status !== "Left")) return err("Cannot delete non-empty section");
      db.classes = db.classes.filter((c) => c.code !== cls.code);
      addAudit(db, user.name || "School Admin", `Deleted empty section ${cls.code}`);
      await saveDb(sb, db, { deleteClassCode: cls.code });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/admin/classes/rebalance" && method === "POST") {
      const g = Number((await readBody(req)).grade);
      const cs = db.classes.filter((c) => c.grade === g).sort((a, b) => a.section.localeCompare(b.section));
      if (!cs.length || cs.some((c) => c.is_live)) return err("Cannot balance this grade");
      const codes = cs.map((c) => c.code);
      const mem = db.students.filter((s) => codes.includes(s.class_code) && s.status !== "Left").sort((a, b) => b.progress - a.progress);
      let moved = 0;
      mem.forEach((x, i) => {
        const r = Math.floor(i / cs.length), k = i % cs.length;
        const target = cs[r % 2 ? cs.length - 1 - k : k];
        if (x.class_code !== target.code) {
          moved++;
          x.class_code = target.code;
        }
      });
      const updatedStu = [];
      codes.forEach((c) => updatedStu.push(...reroll(db, c)));
      const clsList = recalcClasses(db);
      addAudit(db, user.name || "School Admin", `Balanced Grade ${g}: ${moved} students moved between sections`);
      await saveDb(sb, db, { students: updatedStu, classes: clsList });
      return json({ moved, state: publicState(db) });
    }
    if (lmsPath === "/admin/grades" && method === "POST") {
      const { grade, sections = 0, capacity = 40 } = await readBody(req);
      const g = Number(grade), secN = Number(sections), cap = Math.max(10, Math.min(120, Number(capacity) || 40));
      if (!g) return err("Choose a valid grade");
      const newCls = [];
      if (secN === 0) newCls.push({ code: String(g), grade: g, section: "", school_name: user.school_name || db.schools[0]?.name || null, mentor_name: "Unassigned", medium: "English", capacity: cap, room: "Lab 1", is_live: 0, comp_pct: 0, att_pct: 0, risk_count: 0 });
      else for (let i = 0; i < secN; i++) {
        const letter = String.fromCharCode(65 + i);
        newCls.push({ code: `${g}${letter}`, grade: g, section: letter, school_name: user.school_name || db.schools[0]?.name || null, mentor_name: "Unassigned", medium: "English", capacity: cap, room: `Lab ${1 + i % 3}`, is_live: 0, comp_pct: 0, att_pct: 0, risk_count: 0 });
      }
      db.classes.push(...newCls);
      addAudit(db, user.name || "School Admin", `Created Grade ${g} with ${secN || "no"} sections`);
      await saveDb(sb, db, { classes: newCls });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/admin\/classes\/([^/]+)$/)) && method === "PATCH") {
      const cls = db.classes.find((c) => c.code === m[1]);
      if (!cls) return err("Class not found", 404);
      const { mentor_name, room, capacity, medium } = await readBody(req);
      const actor = user.name || "School Admin";
      if (mentor_name !== void 0) {
        const old = cls.mentor_name;
        cls.mentor_name = mentor_name;
        addAudit(db, actor, `Allotted Class ${cls.code} to ${mentor_name} (was ${old})`);
        addNote(db, "mentor", "users", "Class allotment changed", `Class ${cls.code} is now with ${mentor_name}`, "class");
      }
      if (room !== void 0) {
        cls.room = room;
        addAudit(db, actor, `Moved Class ${cls.code} to ${room}`);
      }
      if (capacity !== void 0) {
        const cnt = db.students.filter((s) => s.class_code === cls.code && s.status !== "Left").length;
        cls.capacity = Math.max(Math.max(1, cnt), Math.min(120, Number(capacity) || cls.capacity));
        addAudit(db, actor, `Set seats in ${cls.code} to ${cls.capacity}`);
      }
      if (medium !== void 0) {
        cls.medium = medium;
        addAudit(db, actor, `Set medium of ${cls.code} to ${medium}`);
      }
      await saveDb(sb, db, { classes: [cls] });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/admin/settings" && method === "PATCH") {
      const { levelLabel, board, promotionScheduled } = await readBody(req);
      const actor = user.name || "School Admin";
      if (levelLabel !== void 0) db.schoolSettings.levelLabel = levelLabel;
      if (board !== void 0) {
        db.schoolSettings.board = board;
        addAudit(db, actor, "Set school board to " + board);
      }
      if (promotionScheduled !== void 0) {
        db.schoolSettings.promotionScheduled = !!promotionScheduled;
        addAudit(db, actor, promotionScheduled ? "Scheduled year-end promotion for 31 March" : "Cancelled year-end promotion");
      }
      const touchedSchools = [];
      const targetSchool = db.schools.find((s) => s.name === user.school_name) || db.schools[0];
      if (targetSchool) {
        targetSchool.board = db.schoolSettings.board;
        targetSchool.level_label = db.schoolSettings.levelLabel;
        targetSchool.promotion_scheduled = !!db.schoolSettings.promotionScheduled;
        touchedSchools.push(targetSchool);
      }
      await saveDb(sb, db, { settings: true, schools: touchedSchools });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/admin/record-view" && method === "POST") {
      const { studentName } = await readBody(req);
      if (studentName) addAudit(db, user.name || "School Admin", `Viewed record of ${studentName}`);
      await saveDb(sb, db);
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/hq/schools" && method === "POST") {
      const { name = "", city = "", lead_mentor = "", students_count = 0 } = await readBody(req);
      const cleanName = String(name).trim();
      if (cleanName.length < 2) return err("Enter school name", 400);
      const row = {
        name: cleanName,
        city: String(city || "").trim(),
        lead_mentor: String(lead_mentor || "").trim(),
        students_count: Math.max(0, Number(students_count) || 0),
        active_pct: 0,
        completion_pct: 0
      };
      const idx = db.schools.findIndex((s) => s.name.toLowerCase() === cleanName.toLowerCase());
      if (idx >= 0) db.schools[idx] = { ...db.schools[idx], ...row };
      else db.schools.push(row);
      addAudit(db, user.name, `${idx >= 0 ? "Updated" : "Added"} partner school: ${cleanName}`);
      await saveDb(sb, db, { schools: [row] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/hq\/schools\/([^/]+)$/)) && method === "DELETE") {
      const targetName = decodeURIComponent(m[1]);
      db.schools = db.schools.filter((s) => s.name !== targetName);
      addAudit(db, user.name, `Removed partner school: ${targetName}`);
      await saveDb(sb, db, { deleteSchoolName: targetName });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/hq\/users\/(\d+)\/reset-password$/)) && method === "POST") {
      const u = db.users.find((x) => x.id === Number(m[1]));
      if (!u) return err("User not found", 404);
      const tempPw = "Temp@" + (1e3 + Math.floor(Math.random() * 9e3));
      u.password_hash = bcrypt.hashSync(tempPw, 8);
      addAudit(db, user.name || "Robogenesis HQ", `Reset password for ${u.name}`);
      await saveDb(sb, db, { users: [u] });
      return json({ tempPassword: tempPw, userName: u.name, email: u.email, state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/hq\/users\/(\d+)\/toggle-suspend$/)) && method === "POST") {
      const u = db.users.find((x) => x.id === Number(m[1]));
      if (!u) return err("User not found", 404);
      if (u.role === "hq") return err("Cannot suspend HQ account");
      u.suspended = !u.suspended;
      addAudit(db, user.name || "Robogenesis HQ", `${u.suspended ? "Suspended" : "Reactivated"} ${u.name}`);
      await saveDb(sb, db, { users: [u] });
      return json({ suspended: u.suspended, userName: u.name, state: publicState(db) });
    }
    if (lmsPath === "/hq/content/blocks" && method === "POST") {
      const { kind = "Text" } = await readBody(req);
      const newBlock = { id: Date.now(), k: kind, t: `New ${kind.toLowerCase()} block`, tags: ["Sensors"] };
      db.blocks.push(newBlock);
      addAudit(db, user.name || "Content team", `Added a ${kind} block to a lesson draft`);
      await saveDb(sb, db, { blocks: [newBlock] });
      return json({ state: publicState(db) });
    }
    if ((m = lmsPath.match(/^\/hq\/content\/pipeline\/(\d+)\/advance$/)) && method === "POST") {
      const row = db.pipeline.find((x) => x.id === Number(m[1]));
      if (!row) return err("Not found", 404);
      row.st = row.st === "Draft" ? "In review" : "Published";
      addAudit(db, user.name || "Content team", `"${row.t}" moved to ${row.st}`);
      if (row.st === "Published") addNote(db, "mentor", "pen", "New lesson published", row.t, "class");
      await saveDb(sb, db, { pipeline: [row] });
      return json({ status: row.st, state: publicState(db) });
    }
    if (lmsPath === "/hq/backlog" && method === "POST") {
      const { topic } = await readBody(req);
      if (topic && !db.kv.backlog.includes(topic)) {
        db.kv.backlog.push(topic);
        addAudit(db, user.name || "Robogenesis HQ", `Queued content improvement: ${topic}`);
      }
      await saveDb(sb, db, { settings: true });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/notifications/read" && method === "POST") {
      (db.notifications[user.role] || []).forEach((n) => {
        n.read = true;
      });
      await saveDb(sb, db, { notificationsReadRole: user.role });
      return json({ state: publicState(db) });
    }
    if (lmsPath === "/reports/schedule" && method === "POST") {
      const { key } = await readBody(req);
      db.kv.repSched[key] = !db.kv.repSched[key];
      await saveDb(sb, db, { settings: true });
      return json({ active: !!db.kv.repSched[key], state: publicState(db) });
    }
    return err(`Route not found: ${method} ${p}`, 404);
  } catch (e) {
    console.error(e);
    return err(e?.message || "Internal server error", 500);
  }
}
