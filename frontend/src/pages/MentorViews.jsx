import React, { useState } from 'react';
import { useLms } from '../context/LmsContext';
import { Icon } from '../utils/icons';
import {
  Chip, AiTag, PageHead, GCard, DonutChart, HBarList, SegmentedBar, KpiCard
} from '../components/Charts';
import { DataTable } from '../components/DataTable';
import { ScheduleView, InboxView, TasksView } from '../components/SharedViews';
import { RecordingsView, LeaderboardView, WarRoomView, CompetitionsView } from '../components/RecordingsLeaderboardWar';
import { NewsletterView } from '../components/NewsletterView';
import { ProjectLibraryView, SubmissionMediaGallery, calcEvalXp } from '../components/ProjectLibraryView';
import {
  TODAY, SKILLS, ME_NAME, MENTOR_NAME, greet, first, dlabel, clsShort, clsName,
  attRate, statusOf, riskOf, weakest, forName, assignStatus, avg
} from '../utils/helpers';

export function MentorViews() {
  const {
    user, state, view, navigate, roster7B, mutate, confirm, showToast, copyText, setModal, setComposeTarget
  } = useLms();
  const currentView = view.mentor || 'class';

  const [activeSec, setActiveSec] = useState(null);
  const [aiDrafts, setAiDrafts] = useState({});
  const [rubrics, setRubrics] = useState({});
  const [gradeComments, setGradeComments] = useState({});
  const [naTitle, setNaTitle] = useState('');
  const [naDue, setNaDue] = useState('');
  const [naTo, setNaTo] = useState('all');
  const [naHow, setNaHow] = useState('portal');
  const [naPrio, setNaPrio] = useState('Normal');
  const [naSel, setNaSel] = useState([]);
  const [naTeams, setNaTeams] = useState([]);
  const [naDesc, setNaDesc] = useState('');
  const [returnComments, setReturnComments] = useState({});
  const [kitQuery, setKitQuery] = useState('');
  const [kitStatusFilter, setKitStatusFilter] = useState('All');
  const [newKitStu, setNewKitStu] = useState('');
  const [newKitId, setNewKitId] = useState('');
  const [newKitStatus, setNewKitStatus] = useState('Issued');
  const [newKitNote, setNewKitNote] = useState('');
  const [stockDraft, setStockDraft] = useState('');

  if (currentView === 'schedule') return <ScheduleView />;
  if (currentView === 'projects') return <ProjectLibraryView />;
  if (currentView === 'announce') return <InboxView />;
  if (currentView === 'recordings') return <RecordingsView />;
  if (currentView === 'board') return <LeaderboardView />;
  if (currentView === 'comps') return <CompetitionsView />;
  if (currentView === 'war') return <WarRoomView />;
  if (currentView === 'newsletter') return <NewsletterView />;
  if (currentView === 'tasks') return <TasksView />;

  const consents = state?.consents || [];
  const classes = state?.classes || [];
  const students = state?.students || [];
  const submissions = state?.submissions || [];
  const assignments = state?.assignments || [];
  const teams = state?.teams || [];
  const kits = state?.kits || [];
  const attToday = state?.attToday || {};
  const sectionRegs = state?.sectionRegisters || {};
  const sectionRegDone = state?.sectionRegisterDone || {};
  const kv = state?.kv || {};
  const lv = state?.schoolSettings?.levelLabel || 'Grade';

  const activeClsCode = classes.find(c => c.mentor_name === user?.name)?.code || roster7B[0]?.class_code || classes[0]?.code || '';
  const activeClsLabel = activeClsCode ? `Class ${activeClsCode}` : 'My Class';
  const classAtt = Math.round(avg(roster7B.map(attRate)));
  const classSkill = i => Math.round(avg(roster7B.map(s => s.sk[i])));
  const weakestIdx = [0, 1, 2, 3, 4, 5].sort((a, b) => classSkill(a) - classSkill(b))[0];
  const weakestName = SKILLS[weakestIdx];

  /* ---------- CLASS 7B (BENTO) ---------- */
  if (currentView === 'class') {
    const risk = roster7B.filter(s => ['bad', 'warn'].includes(statusOf(s, consents).k));
    const cnt = { good: 0, warn: 0, bad: 0 };
    roster7B.forEach(s => { const k = statusOf(s, consents).k || 'good'; cnt[k] = (cnt[k] || 0) + 1; });

    return (
      <div className="wrap">
        <PageHead bento title={`${greet()}, ${first(user.name)}`} subtitle={activeClsCode ? `${activeClsLabel} · ${roster7B.length} students` : 'No classes or students assigned yet'} />
        <div className="bento">
          <div className="c7">
            <GCard title="Roster" tip="Flags use simple rules: inactive 10 days or more, two of the last four sessions missed, or a quiz average under 50%">
              <DataTable
                columns={[
                  { label: 'Student' },
                  { label: 'Progress' },
                  { label: 'Quiz avg' },
                  { label: 'Attendance', hasControl: true },
                  { label: 'Status' }
                ]}
                rows={roster7B.map(s => {
                  const st = statusOf(s, consents);
                  return {
                    key: s.admission_no,
                    cells: [
                      { text: s.name, isTitle: true, node: <><b>{s.name}</b><span className="sub">{s.last_active_days === 0 ? 'Active today' : `${s.last_active_days} days ago`}</span></> },
                      { text: `${s.progress}%`, node: <SegmentedBar pct={s.progress} cls={s.progress < 40 ? 'warn' : ''} /> },
                      { text: `${s.quiz_avg}%`, className: 'tab' },
                      { node: <div className="strip">{[...s.attendance_history].map((c, idx) => <i key={idx} className={c} />)}</div> },
                      { text: st.t, node: <Chip kind={st.k}>{st.t}</Chip> }
                    ]
                  };
                })}
              />
            </GCard>
          </div>

          <div className="c5 stk">
            <GCard title="Class status">
              <DonutChart
                segments={[
                  { l: 'On track', v: cnt.good || 0, c: '#6CCB7D' },
                  { l: 'Watch', v: cnt.warn || 0, c: '#F6C253' },
                  { l: 'At risk', v: cnt.bad || 0, c: '#F28C86' }
                ]}
                center={roster7B.length}
                label="Students"
              />
            </GCard>
            <section className="gcard">
              <div className="gh"><h2>Today’s register<span className="inf">i</span></h2></div>
              <div className="nums">
                <div><b>{kv.attSent ? 'Marked' : 'Open'}</b><span>Session 9</span></div>
                <div style={{ textAlign: 'right' }}><b>{classAtt}%</b><span>Class attendance</span></div>
              </div>
              <button className="btn" style={{ width: '100%', marginTop: 6 }} onClick={() => navigate('mentor', 'attendance')}>
                {kv.attSent ? 'View register' : 'Take attendance'}
              </button>
            </section>
            <GCard title="Class skills">
              <HBarList items={SKILLS.map((s, i) => [s, classSkill(i)])} format={v => `${v}%`} />
              <p className="small" style={{ marginTop: 18 }}>Weakest skill: <b>{weakestName}</b>. Consider a short warm-up on it next session.</p>
            </GCard>
          </div>

          <div className="c12">
            <GCard title="Who needs you first" go="copilot" tip="Open the AI co-pilot for drafts">
              <div className="list">
                {risk.length ? risk.map(s => {
                  const st = statusOf(s, consents);
                  return (
                    <div key={s.admission_no} className="row">
                      <div><b>{s.name}</b> <Chip kind={st.k}>{st.t}</Chip><div className="muted small">{st.why}</div></div>
                      <button
                        className="btn sm"
                        onClick={() => { setComposeTarget(s.name); navigate('mentor', 'announce'); }}
                      >
                        Message parent
                      </button>
                    </div>
                  );
                }) : <p className="muted">Nobody is flagged.</p>}
              </div>
            </GCard>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- MY SECTIONS ---------- */
  if (currentView === 'sections') {
    const mine = classes.filter(c => c.mentor_name === user?.name || !c.mentor_name || c.mentor_name === 'Unassigned');
    const curSec = mine.find(c => c.code === activeSec) || mine[0];
    if (!curSec) return <div className="wrap"><PageHead title="My sections" subtitle="No sections created or assigned yet. Add grades and sections from School Admin." /></div>;

    const tabs = (
      <div className="seg">
        {mine.map(k => (
          <button key={k.code} className={k.code === curSec.code ? 'on' : ''} onClick={() => setActiveSec(k.code)}>
            {clsShort(k, lv)}{k.is_live ? ' (live)' : ''}
          </button>
        ))}
      </div>
    );

    if (curSec.is_live) {
      return (
        <div className="wrap">
          <PageHead title="My sections" subtitle="Every section you teach, kept separate." right={tabs} />
          <div className="card">
            <h2>{clsName(curSec, lv)} is your live demo section</h2>
            <p className="muted" style={{ margin: '6px 0 12px' }}>Attendance, grading, recordings and everything else in your menu work on this section.</p>
            <button className="btn pri" onClick={() => navigate('mentor', 'class')}>Open Class 7B</button>
          </div>
        </div>
      );
    }

    const ms = students.filter(x => x.class_code === curSec.code && x.status !== 'Left').sort((a, b) => a.roll - b.roll);
    const done = sectionRegDone[curSec.code] === TODAY;
    const absent = ms.filter(x => sectionRegs[x.admission_no] === false).length;
    const flagged = x => x.status === 'Active' && !x.new && (attRate(x) < 80 || x.last_active_days >= 9 || x.progress < 40);
    const whyFlag = x => attRate(x) < 80 ? `Attendance ${attRate(x)}%` : x.last_active_days >= 9 ? `${x.last_active_days} days inactive` : `Completion ${x.progress}%`;

    return (
      <div className="wrap">
        <PageHead title="My sections" subtitle="Every section you teach, kept separate." right={tabs} />
        <div className="grid g4">
          <KpiCard value={ms.length} label="Students" detail={`${curSec.capacity - ms.length} seats free`} iconName="users" />
          <KpiCard value={`${curSec.comp_pct}%`} label="Average completion" iconName="chart" />
          <KpiCard value={`${curSec.att_pct}%`} label="Attendance" iconName="cal" />
          <KpiCard value={curSec.risk_count} label="At risk" iconName="alert" />
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h2>Register for {clsShort(curSec, lv)} · Fri 27 Nov</h2>
              <p className="muted small">Everyone starts as present. Untick students who are absent.</p>
            </div>
            {done ? <Chip kind="good">Submitted today</Chip> : (
              <button
                className="btn pri"
                onClick={() => mutate(`/api/lms/sections/${curSec.code}/register`, { method: 'POST', body: { submit: true } }, r => `Register submitted: ${r.present} present, ${r.absent} absent.`)}
              >
                Submit register ({ms.length - absent} present)
              </button>
            )}
          </div>
          <DataTable
            columns={[
              { label: 'Roll' },
              { label: 'Student' },
              { label: 'Present', hasControl: true },
              { label: 'Attendance' },
              { label: 'Completion' },
              { label: 'Last active' },
              { label: 'Status' }
            ]}
            rows={ms.map(x => ({
              key: x.admission_no,
              cells: [
                { text: String(x.roll), className: 'tab' },
                { text: x.name, isTitle: true, node: <><b>{x.name}</b>{x.status === 'Awaiting consent' && <> <Chip kind="warn">Awaiting consent</Chip></>}</> },
                {
                  node: (
                    <input
                      type="checkbox"
                      checked={sectionRegs[x.admission_no] !== false}
                      disabled={done || x.status !== 'Active'}
                      aria-label={`${x.name} present`}
                      onChange={e => mutate(`/api/lms/sections/${curSec.code}/register`, { method: 'POST', body: { admissionNo: x.admission_no, present: e.target.checked } })}
                      style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
                    />
                  )
                },
                { text: x.new ? '—' : `${attRate(x)}%`, className: 'tab' },
                { text: x.new ? '—' : `${x.progress}%`, className: 'tab' },
                { text: x.new ? '—' : `${x.last_active_days} days ago`, className: 'small muted' },
                { text: flagged(x) ? whyFlag(x) : x.status === 'Active' ? 'On track' : '', node: flagged(x) ? <Chip kind="warn">{whyFlag(x)}</Chip> : x.status === 'Active' ? <Chip kind="good">On track</Chip> : null }
              ]
            }))}
          />
        </div>
      </div>
    );
  }

  /* ---------- AI COPILOT ---------- */
  if (currentView === 'copilot') {
    const RISK_CLS = { High: 'bad', Medium: 'warn', Low: 'good' };
    const rows = roster7B.map(s => ({ s, r: riskOf(s, roster7B, consents) })).filter(x => x.r).sort((a, b) => b.r.score - a.r.score);
    const wk = weakest(SKILLS.map((_, i) => classSkill(i)));
    const ws = wk[0];
    const low = roster7B.filter(s => s.sk[ws] < 40).length;
    const strong = [...roster7B].sort((a, b) => b.sk[ws] - a.sk[ws]).slice(0, 3).map(s => s.name);
    const need = [...roster7B].sort((a, b) => a.sk[ws] - b.sk[ws]).slice(0, 3).map(s => s.name);
    const plan = [
      ['Warm-up', 10, `Quick quiz on ${SKILLS[ws]}. Three questions, thumbs up or down.`],
      ['Concept', 15, `Show one ${SKILLS[ws].toLowerCase()} example on the board. Ask students to predict before you run it.`],
      ['Build and debug', 25, `Pairs work on the line follower. Pair ${first(strong[0])} with ${first(need[0])}, ${first(strong[1])} with ${first(need[1])}, ${first(strong[2])} with ${first(need[2])}.`],
      ['Share and reflect', 10, 'Two pairs show what they changed. Everyone writes one thing they would do differently.']
    ];

    const draftFor = (s, r) => {
      const top = r.f[0] ? r.f[0][1].toLowerCase() : 'a small dip';
      const w = SKILLS[weakest(s.sk)[0]];
      return `Hello, this is Kavita Rao, ${first(s.name)}’s Robogenesis trainer. I wanted to share something early so we can help together. I noticed ${top}. ${first(s.name)} is doing well in many areas, and ${w} is where a little extra practice will help most. In class I will give ${first(s.name)} a short warm-up on it. At home, 10 minutes of talking through what they built this week would help a lot. Could we speak for 10 minutes this week? Thank you.`;
    };

    const sendDraft = async name => {
      const text = (aiDrafts[name] || '').trim();
      if (text.length < 20) return showToast('Write a little more first');
      await mutate('/api/lms/threads', {
        method: 'POST',
        body: {
          title: name === ME_NAME ? 'Aadhav’s progress' : `About ${first(name)}`,
          text,
          kind: 'dm',
          audience: `Parent of ${name}`,
          members: ['mentor', 'parent']
        }
      }, 'Sent to the parent');
      setAiDrafts(prev => { const n = { ...prev }; delete n[name]; return n; });
    };

    return (
      <div className="wrap">
        <PageHead
          title="AI copilot"
          subtitle="Early warnings, drafts and planning for Class 7B. Suggestions only. You decide what happens."
          right={<div className="inline"><AiTag /><button className="btn sm ghost" onClick={() => setModal({ type: 'aiInfo' })}>How this works</button></div>}
        />
        <div className="grid g4">
          <KpiCard value={rows.filter(x => x.r.level === 'High').length} label="High risk" detail="Needs a call this week" iconName="alert" />
          <KpiCard value={rows.filter(x => x.r.level === 'Medium').length} label="Medium risk" detail="Keep an eye" iconName="chart" />
          <KpiCard value={SKILLS[ws]} label="Class weak spot" detail={`${low} students under 40%`} iconName="bolt" />
          <KpiCard value={kv.attSent ? 'Marked' : 'Open'} label="Today’s register" detail="Session 9" iconName="cal" />
        </div>

        <div className="card">
          <div className="card-head">
            <div><h2>Early warning</h2><p className="muted small">Score out of 100 from inactivity, missed sessions, quiz average and progress. Each reason is shown.</p></div>
          </div>
          {rows.filter(x => x.r.score > 0).map(({ s, r }) => (
            <div key={s.admission_no} className="aib" style={{ marginTop: 10 }}>
              <div className="inline" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <b>{s.name}</b> <Chip kind={RISK_CLS[r.level]}>{r.level} · {r.score}</Chip> <span className="small muted">{r.trend}</span>
                  <div className="small muted" style={{ marginTop: 2 }}>{r.f.map(x => x[1]).join(' · ')}</div>
                </div>
                <button className="btn sm" onClick={() => setAiDrafts(prev => ({ ...prev, [s.name]: draftFor(s, r) }))}>
                  <Icon name="spark" /> Draft message
                </button>
              </div>
              {aiDrafts[s.name] !== undefined && (
                <div className="stack" style={{ marginTop: 8 }}>
                  <label className="small muted">AI draft. Edit it, then send.</label>
                  <textarea rows={5} value={aiDrafts[s.name]} onChange={e => setAiDrafts(prev => ({ ...prev, [s.name]: e.target.value }))} />
                  <div className="inline">
                    <button className="btn pri sm" onClick={() => sendDraft(s.name)}>Send to parent</button>
                    <button className="btn sm ghost" onClick={() => setAiDrafts(prev => { const n = { ...prev }; delete n[s.name]; return n; })}>Discard</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="grid g2">
          <div className="card stack">
            <div className="card-head"><h2>Next session planner</h2><Chip>Session 10 · 60 min</Chip></div>
            <p className="small muted">Built around {SKILLS[ws]}, the class’s lowest skill ({classSkill(ws)}%).</p>
            {plan.map(p => (
              <div key={p[0]} className="row">
                <span><b>{p[0]}</b> <span className="muted small">{p[1]} min</span><div className="small muted">{p[2]}</div></span>
              </div>
            ))}
            <div>
              <button className="btn" onClick={() => copyText('Session 10 plan: warm-up 10, concept 15, build and debug 25, share and reflect 10.', 'Plan')}>
                Copy as lesson note
              </button>
            </div>
          </div>

          <div className="card stack">
            <h2>Class insights</h2>
            {[
              ['Skill gap', `${SKILLS[ws]} averages ${classSkill(ws)}%. ${low} students are under 40%. A shared warm-up is better than one-to-one help.`],
              ['Strongest skill', `${SKILLS[wk[5]]} averages ${classSkill(wk[5])}%. Let confident students lead the demo.`],
              ['Projects', `${submissions.filter(x => x.ext).length} external projects posted. ${roster7B.length - new Set(submissions.filter(x => x.ext).map(x => x.who)).size} students have not posted one yet.`]
            ].map(([t, d]) => (
              <div key={t} className="aib"><b>{t}</b><div className="small muted">{d}</div></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ---------- ATTENDANCE ---------- */
  if (currentView === 'attendance') {
    const markedCount = Object.keys(attToday).length;
    const cnt = c => Object.values(attToday).filter(x => x === c).length;
    const attSent = !!kv.attSent;

    const markAll = async () => {
      const prev = { ...attToday };
      await mutate('/api/lms/attendance/mark', { method: 'POST', body: { allPresent: true, classCode: activeClsCode } }, 'Everyone marked present', {
        undo: () => mutate('/api/lms/attendance/restore', { method: 'POST', body: { snapshot: prev } }, 'Change undone')
      });
    };

    const submitAtt = () => {
      const ab = cnt('A');
      confirm({
        title: 'Save attendance for this session?',
        body: `${ab} student${ab === 1 ? '' : 's'} marked absent. Their parents are notified straight away.`,
        ok: 'Save and notify'
      }, () => mutate('/api/lms/attendance/submit', { method: 'POST', body: { classCode: activeClsCode } }, 'Attendance saved.'));
    };

    return (
      <div className="wrap">
        <PageHead
          title="Attendance"
          subtitle={`${activeClsLabel} · ${roster7B.length} student${roster7B.length === 1 ? '' : 's'}`}
          right={attSent ? <Chip kind="good">Submitted</Chip> : roster7B.length > 0 ? <button className="btn" onClick={markAll}>Mark all present</button> : null}
        />
        <div className="card">
          {roster7B.length === 0 ? (
            <p className="muted">No students enrolled in this class yet. Add students from School Admin or via student sign-up.</p>
          ) : (
            <div className="list">
              {roster7B.map(s => {
                const v = attToday[s.name];
                return (
                  <div key={s.admission_no} className="row">
                    <b>{s.name}</b>
                    <div className="att" role="group" aria-label={`Attendance for ${s.name}`}>
                      {['P', 'L', 'A'].map(c => (
                        <button
                          key={c}
                          className={`${c} ${v === c ? 'on' : ''}`}
                          disabled={attSent}
                          aria-pressed={v === c}
                          onClick={() => mutate('/api/lms/attendance/mark', { method: 'POST', body: { studentName: s.name, status: c } })}
                        >
                          {{ P: 'Present', L: 'Late', A: 'Absent' }[c]}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="card inline" style={{ justifyContent: 'space-between' }}>
          <div className="inline">
            <Chip kind="good">{cnt('P')} present</Chip>
            <Chip kind="warn">{cnt('L')} late</Chip>
            <Chip kind="bad">{cnt('A')} absent</Chip>
            <span className="muted small">{markedCount} of {roster7B.length} marked</span>
          </div>
          {attSent ? (
            <span className="muted small">Parents of absent students were notified.</span>
          ) : (
            <button className="btn pri" disabled={!roster7B.length || markedCount < roster7B.length} onClick={submitAtt}>Submit attendance</button>
          )}
        </div>
      </div>
    );
  }

  /* ---------- ASSIGNMENTS & TEAMS ---------- */
  if (currentView === 'assign') {
    const TROLE = ['Builder', 'Coder', 'Tester'];
    const SCH = { 'Not started': '', 'In progress': 'info', Submitted: 'warn', Graded: 'good', Returned: 'bad' };
    const targetsOf = a => roster7B.filter(s => forName(a, s.name, teams)).map(s => s.name);
    const audLabel = a => a.to === 'all' ? 'Whole class' : a.to === 'selected' ? `${(a.targets || []).length} selected students` : `Teams: ${(a.targets || []).join(', ')}`;
    const firstId = assignments[assignments.length - 1]?.id;

    const createAssign = async () => {
      if (!naTitle.trim() || !naDue) return showToast('Add a title and a due date');
      if (naTo === 'selected' && !naSel.length) return showToast('Choose at least one student');
      if (naTo === 'teams' && !naTeams.length) return showToast('Choose at least one team');
      const targets = naTo === 'selected' ? naSel : naTo === 'teams' ? naTeams : [];
      await mutate('/api/lms/assignments', {
        method: 'POST',
        body: { title: naTitle.trim(), due: naDue, description: naDesc.trim(), to: naTo, targets, priority: naPrio, isExternal: naHow === 'ext' }
      }, 'Assignment published');
      setNaTitle(''); setNaDue(''); setNaDesc(''); setNaSel([]); setNaTeams([]);
    };

    return (
      <div className="wrap">
        <PageHead
          title="Assignments"
          subtitle="Give work to the whole class, to chosen students or to teams, and follow every student’s progress."
          right={<Chip kind="warn">{submissions.filter(s => !s.grade).length} waiting for grading</Chip>}
        />

        <div className="card stack">
          <h2>New assignment</h2>
          <div className="fgrid">
            <div><label htmlFor="na-t">Title</label><input type="text" className="in" id="na-t" placeholder="Line follower: speed challenge" value={naTitle} onChange={e => setNaTitle(e.target.value)} /></div>
            <div><label htmlFor="na-d">Due date</label><input type="date" className="in" id="na-d" min={TODAY} value={naDue} onChange={e => setNaDue(e.target.value)} /></div>
            <div><label htmlFor="na-a">Give to</label><select id="na-a" className="in" value={naTo} onChange={e => setNaTo(e.target.value)}><option value="all">Whole class</option><option value="selected">Selected students</option><option value="teams">Teams</option></select></div>
            <div><label htmlFor="na-w">How will they hand it in?</label><select id="na-w" className="in" value={naHow} onChange={e => setNaHow(e.target.value)}><option value="portal">Write the answer here</option><option value="ext">Post from outside software</option></select></div>
            <div><label htmlFor="na-p">Priority</label><select id="na-p" className="in" value={naPrio} onChange={e => setNaPrio(e.target.value)}><option>Normal</option><option>High</option></select></div>
          </div>
          <details>
            <summary className="small" style={{ cursor: 'pointer' }}>Choose students or teams (used when you pick “Selected students” or “Teams”)</summary>
            <div className="small muted" style={{ margin: '8px 0 4px' }}>Students</div>
            <div className="chk">
              {roster7B.map(s => (
                <label key={s.admission_no}>
                  <input type="checkbox" checked={naSel.includes(s.name)} onChange={e => setNaSel(p => e.target.checked ? [...p, s.name] : p.filter(n => n !== s.name))} /> {s.name}
                </label>
              ))}
            </div>
            <div className="small muted" style={{ margin: '8px 0 4px' }}>Teams</div>
            <div className="chk">
              {teams.map(t => (
                <label key={t.n}>
                  <input type="checkbox" checked={naTeams.includes(t.n)} onChange={e => setNaTeams(p => e.target.checked ? [...p, t.n] : p.filter(n => n !== t.n))} /> {t.n}
                </label>
              ))}
            </div>
          </details>
          <div><label className="small muted" htmlFor="na-x">Instructions</label><textarea id="na-x" placeholder="What should they do?" value={naDesc} onChange={e => setNaDesc(e.target.value)} /></div>
          <div><button className="btn pri" onClick={createAssign}>Assign</button></div>
        </div>

        <div className="card">
          <div className="card-head">
            <div><h2>Teams</h2><p className="muted small">Balanced by XP so every team has a strong, a middle and a newer learner.</p></div>
            <div className="inline">
              <button className="btn sm" onClick={() => mutate('/api/lms/teams/reform', { method: 'POST', body: { shuffle: false } }, 'Teams updated')}>Rebalance</button>
              <button className="btn sm" onClick={() => mutate('/api/lms/teams/reform', { method: 'POST', body: { shuffle: true } }, 'Teams updated')}>Shuffle</button>
            </div>
          </div>
          <div className="grid g4">
            {teams.map(t => (
              <div key={t.n} className="card" style={{ boxShadow: 'none' }}>
                <b>{t.n}</b>
                <div className="stack small" style={{ marginTop: 6, gap: 2 }}>
                  {t.members.map((n, i) => <span key={n}>{n} <span className="muted">{TROLE[i % 3]}</span></span>)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {assignments.slice().reverse().map(a => {
          const tg = targetsOf(a);
          const cnt = k => tg.filter(n => assignStatus(a, n, submissions, teams) === k).length;
          return (
            <details key={a.id} className="card" open={a.id === firstId}>
              <summary style={{ cursor: 'pointer', listStyle: 'none' }}>
                <div className="card-head">
                  <div>
                    <h2>{a.title}</h2>
                    <div className="muted small">Due {dlabel(a.due)} · {audLabel(a)} · {tg.length} students</div>
                  </div>
                  <div className="inline">
                    <Chip kind="info">{cnt('Submitted') + cnt('Graded')} in</Chip>
                    <Chip>{cnt('In progress')} started</Chip>
                    <Chip kind={cnt('Not started') ? 'warn' : ''}>{cnt('Not started')} not started</Chip>
                  </div>
                </div>
              </summary>
              <div className="inline" style={{ margin: '8px 0' }}>
                <button className="btn sm" onClick={() => mutate(`/api/lms/assignments/${a.id}/nudge`, { method: 'POST' }, 'Pending students reminded')}>Remind pending students</button>
                <input type="text" className="in" style={{ flex: 1, minWidth: 160 }} placeholder="Comment if you return Aadhav’s work" value={returnComments[a.id] || ''} onChange={e => setReturnComments(p => ({ ...p, [a.id]: e.target.value }))} />
              </div>
              <div className="t-wrap">
                <table className="t">
                  <thead><tr><th>Student</th><th>Status</th><th>Mark</th><th></th></tr></thead>
                  <tbody>
                    {tg.map(n => {
                      const s = assignStatus(a, n, submissions, teams);
                      const sb = submissions.find(x => x.title === a.title && x.who === n);
                      return (
                        <tr key={n}>
                          <td>{n}</td>
                          <td><Chip kind={SCH[s]}>{s}</Chip></td>
                          <td>{sb?.grade ? `${sb.grade.total} of 12` : '—'}</td>
                          <td>
                            {n === ME_NAME && s === 'Submitted' && (
                              <button
                                className="btn sm ghost"
                                onClick={() => mutate(`/api/lms/assignments/${a.id}/return`, { method: 'POST', body: { reason: returnComments[a.id] || '' } }, 'Returned to Aadhav')}
                              >
                                Return for revision
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          );
        })}
      </div>
    );
  }

  /* ---------- GRADING ---------- */
  if (currentView === 'grading') {
    const open = submissions.filter(s => !s.grade);
    const done = submissions.filter(s => !!s.grade);
    const crit = [['d', 'Design clarity'], ['c', 'Code plan'], ['n', 'Notes and labels']];
    const getScore = (id, k) => rubrics[id]?.[k] ?? 2;

    const suggestFeedback = s => {
      const sc = [
        ['d', 'design clarity', 'add labels to each part of your sketch'],
        ['c', 'code plan', 'write your steps in order before building'],
        ['n', 'notes and labels', 'name each wire and sensor']
      ].map(([k, l, tip]) => ({ l, tip, v: getScore(s.id, k) }));
      const hi = [...sc].sort((a, b) => b.v - a.v)[0];
      const lo = [...sc].sort((a, b) => a.v - b.v)[0];
      const txt = `${first(s.who)}, your ${hi.l} is strong (${hi.v} of 4). To improve, work on your ${lo.l} (${lo.v} of 4): ${lo.tip}. Next time, show me one thing you tested and what you learned.`;
      setGradeComments(prev => ({ ...prev, [s.id]: txt }));
      showToast('Draft added. Edit it before you save.');
    };

    return (
      <div className="wrap">
        <PageHead
          title="Evaluation &amp; Grading"
          subtitle="Review submissions, hardware photos &amp; videos · trainer marks (0–12) award scaled XP &amp; rating!"
          right={
            <div className="inline">
              <Chip kind={open.length ? 'warn' : 'good'}>{open.length} to evaluate</Chip>
              <button className="btn sm" onClick={() => navigate('mentor', 'projects')}>Project Library</button>
            </div>
          }
        />
        <div className="grid g2">
          {open.length ? open.map(s => {
            const total = getScore(s.id, 'd') + getScore(s.id, 'c') + getScore(s.id, 'n');
            const previewXp = calcEvalXp(s, total, state?.libraryProjects || []);
            return (
              <div key={s.id} className="card stack">
                <div className="inline" style={{ justifyContent: 'space-between' }}><b>{s.who}</b><span className="muted small">{s.when}</span></div>
                <div className="small muted">{s.title}</div>
                {s.ext && (
                  <>
                    <div className="inline" style={{ flexWrap: 'wrap', gap: 6 }}>
                      <Chip kind={s.buildMode === 'hardware' ? 'warn' : 'info'}>
                        {s.buildMode === 'hardware' ? 'Real-time Hardware' : s.sw || 'Project'}
                      </Chip>
                      {s.file && <Chip><Icon name="file" /> {s.file}</Chip>}
                    </div>
                    {s.url && <div className="small"><a href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a> <span className="muted">(opens in a new tab)</span></div>}
                  </>
                )}
                <SubmissionMediaGallery submission={s} />
                {s.text ? (
                  <p className="small" style={{ background: 'var(--surface-2)', borderRadius: 8, padding: 10 }}>{s.text}</p>
                ) : !s.ext ? (
                  <svg viewBox="0 0 120 70" style={{ width: '100%', height: 70, background: 'var(--surface-2)', borderRadius: 8 }} aria-hidden="true">
                    <rect x="38" y="22" width="44" height="28" rx="6" fill="none" stroke="currentColor" strokeWidth="2" />
                    <circle cx="46" cy="52" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
                    <circle cx="74" cy="52" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M82 30h14M96 30l-5-4M96 30l-5 4M24 36h14" stroke="currentColor" strokeWidth="2" fill="none" />
                  </svg>
                ) : null}

                {crit.map(([k, l]) => (
                  <div key={k}>
                    <label className="small">{l}: <b className="mono">{getScore(s.id, k)}</b> of 4</label>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      value={getScore(s.id, k)}
                      onChange={e => setRubrics(prev => ({ ...prev, [s.id]: { ...prev[s.id], [k]: Number(e.target.value) } }))}
                    />
                  </div>
                ))}
                <div className="inline" style={{ justifyContent: 'space-between', padding: '8px 12px', borderRadius: 10, background: 'var(--good-soft)' }}>
                  <span className="small"><b>Marks: {total} of 12</b></span>
                  <span className="small" style={{ color: 'var(--good)', fontWeight: 700 }}>Awards +{previewXp} XP</span>
                </div>
                <textarea
                  placeholder="Comment for the student and parent"
                  value={gradeComments[s.id] || ''}
                  onChange={e => setGradeComments(prev => ({ ...prev, [s.id]: e.target.value }))}
                />
                <div className="inline">
                  <button className="btn" onClick={() => suggestFeedback(s)}><Icon name="spark" /> Suggest feedback</button>
                  <span className="small muted">A draft only. Edit before saving.</span>
                </div>
                <button
                  className="btn pri"
                  onClick={() => mutate(`/api/lms/submissions/${s.id}/grade`, {
                    method: 'POST',
                    body: { d: getScore(s.id, 'd'), c: getScore(s.id, 'c'), n: getScore(s.id, 'n'), comment: gradeComments[s.id] || '' }
                  }, r => `Evaluated (${r.total}/12) · Awarded +${r.earnedXp} XP`)}
                >
                  Save marks &amp; award +{previewXp} XP
                </button>
              </div>
            );
          }) : <div className="card"><p>Everything is graded.</p></div>}
        </div>

        {done.length > 0 && (
          <div className="card">
            <h2>Evaluated</h2>
            <div className="list">
              {done.map(s => (
                <div key={s.id} className="row">
                  <span><b>{s.who}</b> · <span className="small muted">{s.title}</span></span>
                  <span className="small muted">{s.grade.comment || 'No comment'}</span>
                  <b>{s.grade.total} of 12{s.earnedXp ? ` (+${s.earnedXp} XP)` : ''}</b>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ---------- KITS ---------- */
  const KCHIP = { Issued: 'good', 'Not issued': '', Damaged: 'bad', Returned: 'info' };
  const stock = kv.stock ?? 0;
  const kitIssued = kits.filter(k => k.st === 'Issued').length;
  const kitReturned = kits.filter(k => k.st === 'Returned').length;
  const kitDamaged = kits.filter(k => k.st === 'Damaged').length;
  const kitActions = k => ({
    'Not issued': [['Issue kit', 'Issued']],
    Issued: [['Mark returned', 'Returned'], ['Report damage', 'Damaged']],
    Returned: [['Issue again', 'Issued']],
    Damaged: [['Replace from stock', 'Issued']]
  })[k.st] || [];
  const kitStatuses = ['All', 'Issued', 'Not issued', 'Damaged', 'Returned'];
  const q = kitQuery.trim().toLowerCase();
  const filteredKits = kits.filter(k => {
    const matchStatus = kitStatusFilter === 'All' || k.st === kitStatusFilter;
    const matchQuery = !q || `${k.n} ${k.id} ${k.st} ${k.note || ''}`.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  return (
    <div className="wrap">
      <PageHead
        title="Kits Inventory"
        subtitle={`Track every robotics kit${activeClsCode ? ` for Class ${activeClsCode}` : ''}. Storeroom spare kits available: ${stock}`}
        right={stock < 5 ? <Chip kind="warn"><Icon name="warn2" /> Low stock</Chip> : <Chip kind="good"><Icon name="box" /> {stock} Spares Ready</Chip>}
      />

      <div className="grid g4">
        <KpiCard value={kitIssued} label="Issued to students" detail="Active in class" iconName="box" />
        <KpiCard value={kitReturned} label="Returned kits" detail="Checked back in" iconName="check" />
        <KpiCard value={kitDamaged} label="Needs repair / check" detail="Awaiting spare swap" iconName="warn2" />
        <KpiCard value={stock} label="Spare storeroom stock" detail={stock < 5 ? 'Update stock or order spares' : 'Healthy buffer'} iconName="shield" />
      </div>

      <div className="card">
        <div className="card-head">
          <h2>Add / Issue Robotics Kit</h2>
          <div className="inline" style={{ gap: 8 }}>
            <input
              type="number"
              min="0"
              className="in"
              style={{ width: 120 }}
              placeholder={`Spares (${stock})`}
              value={stockDraft}
              onChange={e => setStockDraft(e.target.value)}
              aria-label="Storeroom spare kits count"
            />
            <button
              className="btn sm"
              onClick={async () => {
                if (stockDraft === '') return;
                await mutate('/api/lms/kits/stock', { method: 'POST', body: { stock: Number(stockDraft) } }, 'Storeroom stock updated');
                setStockDraft('');
              }}
            >
              Update spares
            </button>
          </div>
        </div>
        <div className="fgrid" style={{ marginTop: 10 }}>
          <div>
            <label htmlFor="nk-stu">Student name</label>
            <input id="nk-stu" type="text" className="in" list="kit-stu-list" placeholder="Enter student name" value={newKitStu} onChange={e => setNewKitStu(e.target.value)} />
            <datalist id="kit-stu-list">
              {students.filter(s => s.status !== 'Left').map(s => <option key={s.admission_no} value={s.name} />)}
            </datalist>
          </div>
          <div>
            <label htmlFor="nk-id">Kit ID</label>
            <input id="nk-id" type="text" className="in" placeholder="e.g. RG-L2-001" value={newKitId} onChange={e => setNewKitId(e.target.value)} />
          </div>
          <div>
            <label htmlFor="nk-st">Status</label>
            <select id="nk-st" className="in" value={newKitStatus} onChange={e => setNewKitStatus(e.target.value)}>
              <option value="Issued">Issued</option>
              <option value="Not issued">Not issued</option>
              <option value="Returned">Returned</option>
              <option value="Damaged">Damaged</option>
            </select>
          </div>
          <div>
            <label htmlFor="nk-note">Condition note (optional)</label>
            <input id="nk-note" type="text" className="in" placeholder="All parts verified" value={newKitNote} onChange={e => setNewKitNote(e.target.value)} />
          </div>
          <div style={{ alignSelf: 'end' }}>
            <button
              className="btn pri"
              onClick={async () => {
                await mutate('/api/lms/kits', {
                  method: 'POST',
                  body: { studentName: newKitStu, kitId: newKitId, status: newKitStatus, note: newKitNote }
                }, 'Kit record saved');
                setNewKitStu('');
                setNewKitId('');
                setNewKitNote('');
              }}
            >
              <Icon name="plus" /> Save kit
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="kit-toolbar">
          <div className="kit-filters">
            <div className="kit-search-wrap">
              <Icon name="search" />
              <input
                type="search"
                className="inp kit-search"
                placeholder="Search student or kit ID..."
                value={kitQuery}
                onChange={e => setKitQuery(e.target.value)}
                aria-label="Filter kits by student or kit ID"
              />
            </div>
            <div className="kit-status-tabs" role="tablist" aria-label="Filter by kit status">
              {kitStatuses.map(st => (
                <button
                  key={st}
                  type="button"
                  role="tab"
                  aria-selected={kitStatusFilter === st}
                  className={`kit-filter-btn ${kitStatusFilter === st ? 'on' : ''}`}
                  onClick={() => setKitStatusFilter(st)}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
          <span className="muted small">Showing {filteredKits.length} of {kits.length}</span>
        </div>

        {filteredKits.length === 0 ? (
          <div className="notice">
            <Icon name="box" />
            <span>No robotics kits match the current search or status filter.</span>
          </div>
        ) : (
          <div className="kit-list">
            {filteredKits.map(k => (
              <div key={k.n} className="kit-item">
                <div className="kit-student">
                  <b>{k.n}</b>
                </div>
                <div className="kit-badges">
                  <span className="chip mono">{k.id}</span>
                  <Chip kind={KCHIP[k.st]}>{k.st}</Chip>
                </div>
                <div className="kit-note-inline small muted">
                  {k.note || 'All parts verified'}
                </div>
                <div className="kit-actions">
                  {kitActions(k).map(([label, to]) => (
                    <button
                      key={label}
                      className={`btn sm ${to === 'Issued' ? 'pri' : ''}`}
                      disabled={k.st === 'Damaged' && !stock}
                      onClick={() => mutate(`/api/lms/kits/${encodeURIComponent(k.n)}/status`, { method: 'POST', body: { to } }, `${k.n}: ${to.toLowerCase()}`)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
