import { ensureSeeded, DEFAULT_RUNTIME_SETTINGS } from "./seed.js";

export async function loadDb(sb) {
  await ensureSeeded(sb);

  const results = await Promise.all([
    sb.from("lms_settings").select("value").eq("key", "runtime").maybeSingle(),
    sb.from("lms_schools").select("*").order("id"),
    sb.from("lms_users").select("*").order("id"),
    sb.from("lms_classes").select("*").order("grade").order("section"),
    sb.from("lms_students").select("*").order("class_code").order("roll"),
    sb.from("lms_staff").select("*").order("id"),
    sb.from("lms_library_projects").select("*").order("grade").order("created_at", { ascending: false }),
    sb.from("lms_competitions").select("*").order("date"),
    sb.from("lms_competition_entries").select("*").order("created_at", { ascending: false }),
    sb.from("lms_newsletter_posts").select("*").order("created_at", { ascending: false }).limit(100),
    sb.from("lms_newsletter_comments").select("*").order("created_at"),
    sb.from("lms_war_rooms").select("*").order("created_at", { ascending: false }),
    sb.from("lms_war_room_members").select("*").order("id"),
    sb.from("lms_war_room_tasks").select("*").order("sort_order"),
    sb.from("lms_war_room_logs").select("*").order("created_at"),
    sb.from("lms_war_room_messages").select("*").order("created_at"),
    sb.from("lms_assignments").select("*").order("created_at", { ascending: false }),
    sb.from("lms_submissions").select("*").order("created_at"),
    sb.from("lms_kits").select("*").order("id"),
    sb.from("lms_teams").select("*"),
    sb.from("lms_sessions").select("*").order("n"),
    sb.from("lms_attendance").select("*"),
    sb.from("lms_recordings").select("*").order("sess", { ascending: false }),
    sb.from("lms_recording_notes").select("*").order("id"),
    sb.from("lms_message_threads").select("*").order("last_ts", { ascending: false }),
    sb.from("lms_messages").select("*").order("created_at"),
    sb.from("lms_course_modules").select("*").order("sort_order"),
    sb.from("lms_course_lessons").select("*").order("sort_order"),
    sb.from("lms_badges").select("*").order("sort_order"),
    sb.from("lms_consents").select("*").order("sort_order"),
    sb.from("lms_data_requests").select("*").order("id", { ascending: false }),
    sb.from("lms_tasks").select("*").order("created_at", { ascending: false }),
    sb.from("lms_support_tickets").select("*").order("created_at", { ascending: false }),
    sb.from("lms_notifications").select("*").order("created_at", { ascending: false }).limit(100),
    sb.from("lms_audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
    sb.from("lms_sensor_calibrations").select("*").order("id", { ascending: false }),
    sb.from("lms_content_blocks").select("*").order("id"),
    sb.from("lms_content_pipeline").select("*").order("id")
  ]);

  const firstErr = results.find((r) => r && r.error)?.error;
  if (firstErr) {
    throw new Error(`Supabase loadDb error (${firstErr.code || "ERR"}): ${firstErr.message}`);
  }

  const [
    settingsRes,
    schoolsRes,
    usersRes,
    classesRes,
    studentsRes,
    staffRes,
    libRes,
    compsRes,
    compEntriesRes,
    nlRes,
    nlCommentsRes,
    warRes,
    warMembersRes,
    warTasksRes,
    warLogsRes,
    warMsgsRes,
    assignmentsRes,
    subsRes,
    kitsRes,
    teamsRes,
    sessionsRes,
    attRes,
    recsRes,
    recNotesRes,
    threadsRes,
    msgsRes,
    modRes,
    lesRes,
    badgesRes,
    consentsRes,
    dataReqRes,
    tasksRes,
    ticketsRes,
    notesRes,
    auditRes,
    calRes,
    blocksRes,
    pipeRes
  ] = results;

  const rt = { ...DEFAULT_RUNTIME_SETTINGS, ...(settingsRes.data?.value || {}) };
  const primarySchool = (schoolsRes.data || [])[0];
  const schoolSettings = primarySchool
    ? {
        levelLabel: primarySchool.level_label || rt.schoolSettings.levelLabel || "Grade",
        board: primarySchool.board || rt.schoolSettings.board || "CBSE",
        promotionScheduled: !!primarySchool.promotion_scheduled
      }
    : rt.schoolSettings;

  // Assemble normalized competitions + interested/registered entries
  const compEntries = compEntriesRes.data || [];
  const comps = (compsRes.data || []).map((c) => {
    const entries = compEntries.filter((e) => e.competition_id === c.id);
    const interested = entries
      .filter((e) => e.is_interested)
      .map((e) => ({
        name: e.student_name,
        classCode: e.class_code || "",
        preferredRole: e.preferred_role || "Builder / Coder",
        contact: e.contact || "",
        notes: e.notes || "",
        ts: Number(e.created_at || 0),
        at: e.submitted_at || ""
      }));
    const registered = entries.filter((e) => e.is_registered).map((e) => e.student_name);
    return {
      id: c.id,
      n: c.n,
      date: c.date,
      venue: c.venue,
      kind: c.kind,
      deadline: c.deadline || "",
      description: c.description || "",
      grades: c.grades || "Grades 5–10",
      interested,
      registered,
      updatedAt: Number(c.updated_at || 0)
    };
  });

  // Assemble normalized newsletter + comments
  const allNlComments = nlCommentsRes.data || [];
  const newsletter = (nlRes.data || []).map((p) => ({
    id: p.id,
    kind: p.kind,
    title: p.title,
    body: p.body,
    authorName: p.author_name,
    authorRole: p.author_role,
    authorLabel: p.author_label,
    schoolName: p.school_name,
    mediaName: p.media_name || "",
    mediaUrl: p.media_url || "",
    mediaKind: p.media_kind || "",
    reactions: p.reactions || {},
    comments: allNlComments
      .filter((cm) => cm.post_id === p.id)
      .map((cm) => ({
        id: cm.id,
        authorName: cm.author_name,
        authorRole: cm.author_role,
        authorLabel: cm.author_label,
        schoolName: cm.school_name || "",
        text: cm.body,
        ts: Number(cm.created_at || 0),
        at: cm.time_label || ""
      })),
    createdAt: Number(p.created_at || 0)
  }));

  // Assemble normalized war rooms
  const allWarMembers = warMembersRes.data || [];
  const allWarTasks = warTasksRes.data || [];
  const allWarLogs = warLogsRes.data || [];
  const allWarMsgs = warMsgsRes.data || [];

  const formatWar = (w) => {
    const members = allWarMembers.filter((m) => m.war_room_id === w.id);
    const roles = {};
    members.forEach((m) => { roles[m.student_name] = m.team_role; });
    const tasks = allWarTasks.filter((t) => t.war_room_id === w.id);
    const xpGot = {};
    tasks.forEach((t) => { if (t.xp_awarded) xpGot[t.id] = 1; });
    return {
      id: w.id,
      comp: w.comp,
      teamName: w.team_name || "",
      team: members.map((m) => m.student_name),
      roles,
      focus: w.focus || "",
      list: tasks.map((t) => ({ id: t.id, t: t.title, done: !!t.done, by: t.done_by || "" })),
      logs: allWarLogs
        .filter((l) => l.war_room_id === w.id)
        .map((l) => ({
          who: l.student_name,
          when: l.when_label || "Today",
          t: Number(l.lap_sec),
          r: Number(l.runs),
          l: Number(l.lost || 0),
          n: l.note || "—"
        })),
      chat: allWarMsgs
        .filter((m) => m.war_room_id === w.id)
        .map((m) => ({
          role: m.sender_role,
          from: m.sender_name,
          text: m.body,
          t: m.time_label || "",
          ts: Number(m.created_at || 0)
        })),
      xpGot,
      createdAt: Number(w.created_at || 0)
    };
  };

  const warRows = warRes.data || [];
  const warRooms = warRows.filter((w) => w.status === "live").map(formatWar);
  const liveWar = warRooms[0] || null;
  const warPast = warRows
    .filter((w) => w.status === "closed")
    .map((w) => {
      const comp = comps.find((c) => c.id === w.comp);
      const members = allWarMembers.filter((m) => m.war_room_id === w.id).map((m) => m.student_name);
      return {
        id: w.id,
        n: w.team_name ? `${comp ? comp.n : w.comp} (${w.team_name})` : (comp ? comp.n : w.comp),
        comp: w.comp,
        teamName: w.team_name || "",
        team: members,
        result: w.result || "Closed"
      };
    });

  // Attendance maps reconstructed from normalized rows
  const attToday = {};
  const sectionRegisters = {};
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  for (const a of (attRes.data || [])) {
    if (a.student_admission_no) {
      sectionRegisters[a.student_admission_no] = !!a.present;
    }
    if (a.session_date === todayIso && a.student_name) {
      attToday[a.student_name] = a.status;
    }
  }

  // Recordings + watch + vnotes
  const watch = {};
  const vnotes = {};
  const recordings = (recsRes.data || []).map((r) => {
    watch[r.id] = { pos: Number(r.watch_pos || 0), done: !!r.watch_done };
    return {
      id: r.id,
      sess: r.sess,
      title: r.title,
      date: r.date,
      dur: r.dur,
      pub: !!r.pub,
      src: r.src,
      res: r.res || [],
      ch: r.ch || []
    };
  });
  for (const vn of (recNotesRes.data || [])) {
    if (!vnotes[vn.recording_id]) vnotes[vn.recording_id] = [];
    vnotes[vn.recording_id].push({ id: Number(vn.id), at: vn.at_sec, text: vn.text });
  }

  // Message threads + messages
  const allMsgs = msgsRes.data || [];
  const threads = (threadsRes.data || []).map((th) => ({
    id: th.id,
    key: th.thread_key || null,
    kind: th.kind,
    author: th.author_role || null,
    title: th.title,
    aud: th.aud || null,
    members: th.members || [],
    un: th.unread || {},
    seen: th.seen || {},
    last: Number(th.last_ts || 0),
    msgs: allMsgs
      .filter((m) => m.thread_id === th.id)
      .map((m) => ({
        id: Number(m.id),
        role: m.role,
        from: m.sender_name,
        text: m.body,
        t: m.time_label,
        ts: Number(m.created_at || 0)
      }))
  }));

  // Course modules + lessons
  const allLessons = lesRes.data || [];
  const course = {
    title: rt.courseTitle || "Robotics Curriculum",
    modules: (modRes.data || []).map((mod) => ({
      id: mod.id,
      t: mod.title,
      lock: mod.lock_label || null,
      lessons: allLessons
        .filter((l) => l.module_id === mod.id)
        .map((l) => ({
          id: l.id,
          t: l.title,
          min: l.duration_min,
          done: !!l.done,
          kind: l.kind || null
        }))
    }))
  };

  // Notifications grouped by role
  const notifications = { student: [], parent: [], mentor: [], admin: [], hq: [] };
  for (const n of (notesRes.data || [])) {
    if (!notifications[n.target_role]) notifications[n.target_role] = [];
    notifications[n.target_role].push({
      id: Number(n.id),
      ic: n.ic,
      t: n.t,
      d: n.d,
      v: n.v,
      read: !!n.is_read
    });
  }

  const kv = {
    weekLessons: rt.weekLessons ?? 0,
    thr: rt.thr ?? 520,
    attSent: !!rt.attSent,
    stock: rt.stock ?? 0,
    boardOn: rt.boardOn !== undefined ? !!rt.boardOn : true,
    chal: rt.chal || null,
    warReq: rt.warReq || null,
    compAlert: rt.compAlert || null,
    dismissedCompAlerts: rt.dismissedCompAlerts || {},
    doneChallenge: rt.doneChallenge || {},
    quiz: rt.quiz || { ans: {}, graded: false, score: 0 },
    robot: rt.robot || { stage: 0, parts: {}, fixed: {} },
    bchat: rt.bchat || [],
    planDone: rt.planDone || {},
    backlog: rt.backlog || [],
    repSched: rt.repSched || {},
    offline: rt.offline || {}
  };

  return {
    users: usersRes.data || [],
    schools: schoolsRes.data || [],
    classes: classesRes.data || [],
    students: studentsRes.data || [],
    staff: staffRes.data || [],
    libraryProjects: libRes.data || [],
    competitions: comps,
    newsletter,
    warRooms,
    war: liveWar,
    warPast,
    submissions: (subsRes.data || []).map((s) => ({
      id: s.id,
      who: s.who,
      assignment_id: s.assignment_id,
      libraryProjectId: s.library_project_id,
      title: s.title,
      when: s.when_label,
      ext: !!s.ext,
      buildMode: s.build_mode,
      sw: s.sw,
      url: s.url,
      file: s.file_name,
      file_path: s.file_path,
      mediaFiles: s.media_files || [],
      componentsUsed: s.components_used || "",
      text: s.text,
      grade: s.grade,
      earnedXp: s.earned_xp || 0,
      createdAt: Number(s.created_at || 0)
    })),
    schoolSettings,
    course,
    badges: (badgesRes.data || []).map((b) => ({ id: b.id, t: b.t, d: b.d, on: !!b.unlocked, ic: b.ic })),
    consents: (consentsRes.data || []).map((c) => ({ id: c.id, t: c.t, d: c.d, req: !!c.req, on: !!c.enabled })),
    dataRequests: (dataReqRes.data || []).map((r) => ({ id: Number(r.id), kind: r.kind, requested_by: r.requested_by, requested_at: r.requested_at, status: r.status })),
    teams: (teamsRes.data || []).map((t) => ({ n: t.name, classCode: t.class_code || null, members: t.members || [] })),
    assignments: (assignmentsRes.data || []).map((a) => ({
      id: a.id,
      title: a.title,
      due: a.due_date,
      desc: a.description,
      sid: a.submission_id,
      to: a.audience_type,
      targets: a.targets || [],
      prio: a.priority,
      ext: !!a.is_external,
      ret: a.return_reason,
      student_status: a.student_status,
      draft_text: a.draft_text
    })),
    sessions: sessionsRes.data || [],
    attToday,
    sectionRegisters,
    sectionRegisterDone: rt.sectionRegisterDone || {},
    recordings,
    watch,
    vnotes,
    kits: (kitsRes.data || []).map((k) => ({ n: k.student_name, id: k.kit_id, st: k.status, note: k.note || "" })),
    threads,
    tasks: (tasksRes.data || []).map((t) => ({
      id: t.id, t: t.t, d: t.d, from: t.from_role, to: t.to_role, due: t.due, prio: t.prio, st: t.st, auto_rule: t.auto_rule, autoNote: t.auto_note
    })),
    tickets: (ticketsRes.data || []).map((t) => ({
      id: t.id, from: t.sender_name, role: t.sender_role, sch: t.sch, kind: t.kind, subj: t.subj, body: t.body, st: t.st, t: t.time_label, qty: t.qty, rep: t.replies || []
    })),
    notifications,
    audit: (auditRes.data || []).map((a) => ({ id: a.id, t: a.time_label, ts: Number(a.created_at || 0), actor: a.actor, text: a.text })),
    calibrations: (calRes.data || []).map((c) => ({ id: Number(c.id), f: c.f, l: c.l, when: c.when_label })),
    blocks: (blocksRes.data || []).map((b) => ({ id: Number(b.id), k: b.k, t: b.t, tags: b.tags || [] })),
    pipeline: (pipeRes.data || []).map((p) => ({ id: Number(p.id), t: p.t, st: p.st })),
    kv,
    _newAudits: [],
    _newNotes: [],
    _upsertThreads: [],
    _newMessages: [],
    _saveSettings: false
  };
}

export async function saveDb(sb, db, targets = {}) {
  const ops = [];

  if (targets.settings || db._saveSettings) {
    const runtimePayload = {
      schoolSettings: db.schoolSettings,
      courseTitle: db.course?.title || "Robotics Curriculum",
      weekLessons: db.kv?.weekLessons ?? 0,
      thr: db.kv?.thr ?? 520,
      attSent: !!db.kv?.attSent,
      stock: db.kv?.stock ?? 0,
      boardOn: db.kv?.boardOn !== undefined ? !!db.kv.boardOn : true,
      chal: db.kv?.chal || null,
      warReq: db.kv?.warReq || null,
      compAlert: db.kv?.compAlert || null,
      dismissedCompAlerts: db.kv?.dismissedCompAlerts || {},
      doneChallenge: db.kv?.doneChallenge || {},
      quiz: db.kv?.quiz || { ans: {}, graded: false, score: 0 },
      robot: db.kv?.robot || { stage: 0, parts: {}, fixed: {} },
      bchat: db.kv?.bchat || [],
      planDone: db.kv?.planDone || {},
      backlog: db.kv?.backlog || [],
      repSched: db.kv?.repSched || {},
      offline: db.kv?.offline || {},
      sectionRegisterDone: db.sectionRegisterDone || {}
    };
    ops.push(
      sb.from("lms_settings").upsert({
        key: "runtime",
        value: runtimePayload,
        updated_at: new Date().toISOString()
      }, { onConflict: "key" })
    );
  }

  const audits = db._newAudits || [];
  if (audits.length) {
    ops.push(sb.from("lms_audit_logs").insert(audits));
    db._newAudits = [];
  }

  const notes = db._newNotes || [];
  if (notes.length) {
    ops.push(sb.from("lms_notifications").insert(notes));
    db._newNotes = [];
  }

  if (targets.notificationsReadRole) {
    ops.push(sb.from("lms_notifications").update({ is_read: true }).eq("target_role", targets.notificationsReadRole));
  }

  const threadsToSave = targets.threads || db._upsertThreads || [];
  if (threadsToSave.length) {
    ops.push(sb.from("lms_message_threads").upsert(threadsToSave.map((th) => ({
      id: th.id,
      thread_key: th.key || null,
      kind: th.kind || "dm",
      author_role: th.author || null,
      title: th.title,
      aud: th.aud || null,
      members: th.members || [],
      unread: th.un || {},
      seen: th.seen || {},
      last_ts: th.last || Date.now()
    })), { onConflict: "id" }));
    db._upsertThreads = [];
  }

  const msgsToInsert = targets.messages || db._newMessages || [];
  if (msgsToInsert.length) {
    ops.push(sb.from("lms_messages").insert(msgsToInsert));
    db._newMessages = [];
  }

  if (targets.users?.length) {
    for (const u of targets.users) {
      if (u.id) {
        ops.push(sb.from("lms_users").update({
          password_hash: u.password_hash,
          suspended: !!u.suspended,
          theme: u.theme,
          language: u.language,
          notif_email: !!u.notif_email,
          notif_wa: !!u.notif_wa,
          notif_digest: !!u.notif_digest,
          video_quality: u.video_quality,
          weekly_goal_min: u.weekly_goal_min,
          avatar: u.avatar || ""
        }).eq("id", u.id));
      } else {
        ops.push(sb.from("lms_users").insert(u).select().single());
      }
    }
  }

  if (targets.schools?.length) {
    ops.push(sb.from("lms_schools").upsert(targets.schools.map((s) => ({
      name: s.name,
      city: s.city || "",
      board: s.board || db.schoolSettings?.board || "CBSE",
      level_label: s.level_label || db.schoolSettings?.levelLabel || "Grade",
      promotion_scheduled: !!(s.promotion_scheduled ?? db.schoolSettings?.promotionScheduled),
      students_count: s.students_count || 0,
      active_pct: s.active_pct || 0,
      completion_pct: s.completion_pct || 0,
      lead_mentor: s.lead_mentor || ""
    })), { onConflict: "name" }));
  }
  if (targets.deleteSchoolName) {
    ops.push(sb.from("lms_schools").delete().eq("name", targets.deleteSchoolName));
  }

  if (targets.students?.length) {
    ops.push(sb.from("lms_students").upsert(targets.students.map((s) => ({
      admission_no: s.admission_no,
      name: s.name,
      class_code: s.class_code || null,
      school_name: s.school_name || null,
      roll: s.roll ?? 1,
      status: s.status || "Active",
      parent_contact: s.parent_contact || "",
      me: !!s.me,
      new: !!s.new,
      progress: s.progress || 0,
      quiz_avg: s.quiz_avg || 0,
      last_active_days: s.last_active_days || 0,
      xp: s.xp || 0,
      streak: s.streak || 0,
      week_xp: s.week_xp || 0,
      badges_count: s.badges_count || 0,
      projects_count: s.projects_count || 0,
      attendance_history: s.attendance_history || "",
      sk: s.sk || [0, 0, 0, 0, 0, 0],
      high_fives: s.high_fives || 0,
      avatar: s.avatar || ""
    })), { onConflict: "admission_no" }));
  }

  if (targets.classes?.length) {
    ops.push(sb.from("lms_classes").upsert(targets.classes.map((c) => ({
      code: c.code,
      school_name: c.school_name || null,
      grade: c.grade,
      section: c.section || "",
      mentor_name: c.mentor_name || "Unassigned",
      medium: c.medium || "English",
      capacity: c.capacity || 40,
      room: c.room || "Lab 1",
      is_live: c.is_live || 0,
      comp_pct: c.comp_pct || 0,
      att_pct: c.att_pct || 0,
      risk_count: c.risk_count || 0
    })), { onConflict: "code" }));
  }
  if (targets.deleteClassCode) {
    ops.push(sb.from("lms_classes").delete().eq("code", targets.deleteClassCode));
  }

  if (targets.staff?.length) {
    for (const st of targets.staff) {
      ops.push(sb.from("lms_staff").upsert({
        name: st.name,
        role: st.role,
        email: st.email,
        school_name: st.school_name || null,
        status: st.status || "Active"
      }, { onConflict: "email" }));
    }
  }

  if (targets.libraryProjects?.length) {
    ops.push(sb.from("lms_library_projects").upsert(targets.libraryProjects, { onConflict: "id" }));
  }

  if (targets.competitions?.length) {
    ops.push(sb.from("lms_competitions").upsert(targets.competitions.map((c) => ({
      id: c.id,
      n: c.n,
      date: c.date,
      venue: c.venue,
      kind: c.kind || "Robotics",
      deadline: c.deadline || "",
      description: c.description || "",
      grades: c.grades || "Grades 5–10",
      updated_at: c.updatedAt || 0
    })), { onConflict: "id" }));
  }

  if (targets.competitionEntries?.length) {
    ops.push(sb.from("lms_competition_entries").upsert(targets.competitionEntries, { onConflict: "competition_id,student_name" }));
  }

  if (targets.newsletter?.length) {
    ops.push(sb.from("lms_newsletter_posts").upsert(targets.newsletter.map((p) => ({
      id: p.id,
      kind: p.kind,
      title: p.title,
      body: p.body,
      author_name: p.authorName,
      author_role: p.authorRole,
      author_label: p.authorLabel,
      school_name: p.schoolName,
      media_name: p.mediaName || "",
      media_url: p.mediaUrl || "",
      media_kind: p.mediaKind || "",
      reactions: p.reactions || {},
      created_at: p.createdAt || Date.now()
    })), { onConflict: "id" }));
  }

  if (targets.newsletterComments?.length) {
    ops.push(sb.from("lms_newsletter_comments").upsert(targets.newsletterComments, { onConflict: "id" }));
  }

  if (targets.assignments?.length) {
    ops.push(sb.from("lms_assignments").upsert(targets.assignments.map((a) => ({
      id: a.id,
      title: a.title,
      due_date: a.due,
      description: a.desc || "",
      submission_id: a.sid || null,
      audience_type: a.to || "all",
      targets: a.targets || [],
      priority: a.prio || "Normal",
      is_external: !!a.ext,
      return_reason: a.ret || null,
      student_status: a.student_status || "Not started",
      draft_text: a.draft_text || "",
      created_at: a.createdAt || Date.now()
    })), { onConflict: "id" }));
  }

  if (targets.submissions?.length) {
    ops.push(sb.from("lms_submissions").upsert(targets.submissions.map((s) => ({
      id: s.id,
      who: s.who,
      assignment_id: s.assignment_id || null,
      library_project_id: s.libraryProjectId || null,
      title: s.title,
      when_label: s.when || "Just now",
      ext: !!s.ext,
      build_mode: s.buildMode || null,
      sw: s.sw || null,
      url: s.url || null,
      file_name: s.file || "",
      file_path: s.file_path || "",
      media_files: s.mediaFiles || [],
      components_used: s.componentsUsed || "",
      text: s.text || "",
      grade: s.grade || null,
      earned_xp: s.earnedXp || 0,
      created_at: s.createdAt || Date.now()
    })), { onConflict: "id" }));
  }
  if (targets.deleteSubmissionId) {
    ops.push(sb.from("lms_submissions").delete().eq("id", targets.deleteSubmissionId));
  }

  if (targets.kits?.length) {
    ops.push(sb.from("lms_kits").upsert(targets.kits.map((k) => ({
      student_name: k.n,
      kit_id: k.id,
      status: k.st,
      note: k.note || "",
      updated_at: Date.now()
    })), { onConflict: "student_name" }));
  }

  if (targets.replaceTeams && targets.teams) {
    await sb.from("lms_teams").delete().neq("name", "__none__");
    if (targets.teams.length) {
      ops.push(sb.from("lms_teams").upsert(targets.teams.map((t) => ({
        name: t.n,
        class_code: t.classCode || null,
        members: t.members || []
      })), { onConflict: "name" }));
    }
  }

  if (targets.sessions?.length) {
    ops.push(sb.from("lms_sessions").upsert(targets.sessions.map((s) => ({
      n: s.n,
      d: s.d,
      tm: s.tm || "4:00 PM",
      topic: s.topic,
      room: s.room || "Lab 1",
      x: !!s.x,
      moved: s.moved || null
    })), { onConflict: "n" }));
  }

  if (targets.attendance?.length) {
    ops.push(sb.from("lms_attendance").upsert(targets.attendance, { onConflict: "session_date,class_code,student_name" }));
  }

  if (targets.recordings?.length) {
    ops.push(sb.from("lms_recordings").upsert(targets.recordings.map((r) => {
      const w = db.watch?.[r.id] || {};
      return {
        id: r.id,
        sess: r.sess,
        title: r.title,
        date: r.date,
        dur: r.dur,
        pub: !!r.pub,
        src: r.src || "Class recording",
        res: r.res || [],
        ch: r.ch || [],
        watch_pos: w.pos || 0,
        watch_done: !!w.done,
        created_at: r.createdAt || Date.now()
      };
    }), { onConflict: "id" }));
  }
  if (targets.deleteRecordingId) {
    ops.push(sb.from("lms_recordings").delete().eq("id", targets.deleteRecordingId));
  }
  if (targets.recordingNotes?.length) {
    ops.push(sb.from("lms_recording_notes").upsert(targets.recordingNotes, { onConflict: "id" }));
  }

  if (targets.badges?.length) {
    ops.push(sb.from("lms_badges").upsert(targets.badges.map((b, i) => ({
      id: b.id, t: b.t, d: b.d, unlocked: !!b.on, ic: b.ic || "award", sort_order: i + 1
    })), { onConflict: "id" }));
  }

  if (targets.consents?.length) {
    ops.push(sb.from("lms_consents").upsert(targets.consents.map((c, i) => ({
      id: c.id, t: c.t, d: c.d, req: !!c.req, enabled: !!c.on, sort_order: i + 1
    })), { onConflict: "id" }));
  }

  if (targets.dataRequests?.length) {
    ops.push(sb.from("lms_data_requests").upsert(targets.dataRequests, { onConflict: "id" }));
  }

  if (targets.tasks?.length) {
    ops.push(sb.from("lms_tasks").upsert(targets.tasks.map((t) => ({
      id: t.id, t: t.t, d: t.d || "", from_role: t.from, to_role: t.to, due: t.due, prio: t.prio || "Normal", st: t.st || "Open", auto_rule: t.auto_rule || null, auto_note: t.autoNote || null, created_at: Date.now()
    })), { onConflict: "id" }));
  }

  if (targets.tickets?.length) {
    ops.push(sb.from("lms_support_tickets").upsert(targets.tickets.map((t) => ({
      id: t.id, sender_name: t.from, sender_role: t.role, sch: t.sch || "", kind: t.kind || "Question", subj: t.subj, body: t.body, st: t.st || "Open", time_label: t.t || "Today", qty: t.qty || null, replies: t.rep || [], created_at: Date.now()
    })), { onConflict: "id" }));
  }

  if (targets.calibrations?.length) {
    ops.push(sb.from("lms_sensor_calibrations").upsert(targets.calibrations.map((c) => ({
      id: c.id, f: c.f, l: c.l, when_label: c.when || "Today"
    })), { onConflict: "id" }));
  }

  if (targets.blocks?.length) {
    ops.push(sb.from("lms_content_blocks").upsert(targets.blocks.map((b) => ({
      id: b.id, k: b.k, t: b.t, tags: b.tags || []
    })), { onConflict: "id" }));
  }

  if (targets.pipeline?.length) {
    ops.push(sb.from("lms_content_pipeline").upsert(targets.pipeline.map((p) => ({
      id: p.id, t: p.t, st: p.st
    })), { onConflict: "id" }));
  }

  if (targets.lessons?.length) {
    for (const l of targets.lessons) {
      ops.push(sb.from("lms_course_lessons").update({ done: !!l.done }).eq("id", l.id));
    }
  }

  if (targets.war) {
    if ("closeId" in targets.war) {
      ops.push(sb.from("lms_war_rooms").update({ status: "closed", result: targets.war.result }).eq("id", targets.war.closeId));
    } else if ("row" in targets.war) {
      const w = targets.war.row;
      ops.push(sb.from("lms_war_rooms").upsert({
        id: w.id,
        comp: w.comp,
        team_name: w.teamName || "",
        status: "live",
        focus: w.focus || "",
        result: null,
        created_at: w.createdAt || Date.now()
      }, { onConflict: "id" }));

      if (targets.war.members) {
        ops.push(sb.from("lms_war_room_members").upsert(
          w.team.map((name) => ({
            war_room_id: w.id,
            student_name: name,
            team_role: w.roles?.[name] || "Builder"
          })),
          { onConflict: "war_room_id,student_name" }
        ));
      }
      if (targets.war.tasks) {
        ops.push(sb.from("lms_war_room_tasks").upsert(
          (w.list || []).map((item, idx) => ({
            id: item.id,
            war_room_id: w.id,
            title: item.t,
            done: !!item.done,
            done_by: item.by || "",
            xp_awarded: !!(w.xpGot && w.xpGot[item.id]),
            sort_order: idx + 1
          })),
          { onConflict: "id" }
        ));
      }
      if (targets.war.deleteTaskId) {
        ops.push(sb.from("lms_war_room_tasks").delete().eq("id", targets.war.deleteTaskId));
      }
      if (targets.war.newLog) {
        ops.push(sb.from("lms_war_room_logs").insert({
          war_room_id: w.id,
          student_name: targets.war.newLog.who,
          when_label: targets.war.newLog.when,
          lap_sec: targets.war.newLog.t,
          runs: targets.war.newLog.r,
          lost: targets.war.newLog.l || 0,
          note: targets.war.newLog.n || "—",
          created_at: Date.now()
        }));
      }
      if (targets.war.newMsg) {
        ops.push(sb.from("lms_war_room_messages").insert({
          war_room_id: w.id,
          sender_role: targets.war.newMsg.role,
          sender_name: targets.war.newMsg.from,
          body: targets.war.newMsg.text,
          time_label: targets.war.newMsg.t,
          created_at: targets.war.newMsg.ts || Date.now()
        }));
      }
    }
  }

  const saveResults = await Promise.all(ops);
  const saveErr = saveResults.find((r) => r && r.error)?.error;
  if (saveErr) {
    throw new Error(`Supabase saveDb error (${saveErr.code || "ERR"}): ${saveErr.message}`);
  }
  db._saveSettings = false;
}

async function saveUploadedFileToStorage(sb, key, file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const { error } = await sb.storage.from("lms-uploads").upload(key, buf, {
    contentType: file.type || "application/octet-stream",
    upsert: true
  });
  if (error) throw new Error("Storage upload failed: " + error.message);
  const { data } = sb.storage.from("lms-uploads").getPublicUrl(key);
  return data.publicUrl;
}

function publicState(db) {
  return {
    schools: db.schools,
    classes: db.classes,
    students: db.students,
    staff: db.staff,
    users: (db.users || []).map((u) => ({
      id: u.id,
      role: u.role,
      label: u.label,
      name: u.name,
      email: u.email,
      student_code: u.student_code,
      sub_label: u.sub_label,
      school_name: u.school_name,
      suspended: !!u.suspended,
      avatar: u.avatar || ""
    })),
    schoolSettings: db.schoolSettings,
    course: db.course,
    badges: db.badges,
    consents: db.consents,
    dataRequests: db.dataRequests,
    teams: db.teams,
    assignments: db.assignments,
    submissions: db.submissions,
    libraryProjects: db.libraryProjects || [],
    sessions: db.sessions,
    attToday: db.attToday,
    sectionRegisters: db.sectionRegisters,
    sectionRegisterDone: db.sectionRegisterDone,
    recordings: db.recordings,
    watch: db.watch,
    vnotes: db.vnotes,
    kits: db.kits,
    threads: db.threads,
    tasks: db.tasks,
    tickets: db.tickets,
    notifications: db.notifications,
    audit: db.audit,
    calibrations: db.calibrations,
    blocks: db.blocks,
    pipeline: db.pipeline,
    competitions: db.competitions,
    newsletter: db.newsletter || [],
    warRooms: db.warRooms || (db.war ? [db.war] : []),
    war: db.warRooms && db.warRooms[0] || db.war || null,
    warPast: db.warPast,
    kv: db.kv
  };
}

export { publicState, saveUploadedFileToStorage };
