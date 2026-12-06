import React, { useState } from 'react';
import { useLms } from '../context/LmsContext';
import { Icon } from '../utils/icons';
import {
  Chip, AiTag, PageHead, GCard, DonutChart, HBarList, SliderBar, BarChart, LineChart, RadarChart, KpiCard
} from '../components/Charts';
import { DataTable } from '../components/DataTable';
import { ScheduleView, InboxView, TasksView, ReportsView } from '../components/SharedViews';
import { RecordingsView, LeaderboardView, WarRoomView, CompetitionsView } from '../components/RecordingsLeaderboardWar';
import { NewsletterView } from '../components/NewsletterView';
import { ProjectLibraryView } from '../components/ProjectLibraryView';
import {
  SKILLS, UXTREND, greet, first, clamp, avg, hash, clsShort, clsName, attRate, statusOf, maskE
} from '../utils/helpers';
import { CARTOON_AVATARS, CartoonAvatar, formatAvatar } from '../utils/cartoonAvatars';

const MEDIA = ['English', 'Tamil', 'Kannada', 'Telugu', 'Malayalam'];
const BOARDS = ['CBSE', 'ICSE', 'Tamil Nadu State Board', 'Karnataka State Board', 'Kerala State Board', 'Andhra Pradesh or Telangana State Board', 'IB or Cambridge'];

export function AdminViews() {
  const {
    user, state, view, navigate, roster7B, mutate, showToast, copyText, setModal,
    adminScope, setAdminScope, recordScope, setRecordScope,
    recordStudentId, setRecordStudentId, trendRange, setTrendRange
  } = useLms();
  const currentView = view.admin || 'school';

  const [ptab, setPtab] = useState('students');
  const [pf, setPf] = useState({ g: '', s: '', st: '', q: '' });
  const [page, setPage] = useState(1);
  const [addStuForm, setAddStuForm] = useState({ name: '', g: '', s: '', mobile: '', avatar: 'bot:ocean' });
  const [csvText, setCsvText] = useState('');
  const [importErrors, setImportErrors] = useState([]);
  const [staffForm, setStaffForm] = useState({ name: '', email: '', role: 'Trainer' });
  const [newGrade, setNewGrade] = useState({ g: '', n: '2', cap: '40' });
  const [kitQty, setKitQty] = useState('6');
  const [kitReason, setKitReason] = useState('New batch');
  const [capDrafts, setCapDrafts] = useState({});

  if (currentView === 'schedule') return <ScheduleView />;
  if (currentView === 'projects') return <ProjectLibraryView />;
  if (currentView === 'messages') return <InboxView />;
  if (currentView === 'recordings') return <RecordingsView />;
  if (currentView === 'board') return <LeaderboardView />;
  if (currentView === 'comps') return <CompetitionsView />;
  if (currentView === 'war') return <WarRoomView />;
  if (currentView === 'newsletter') return <NewsletterView />;
  if (currentView === 'tasks') return <TasksView />;
  if (currentView === 'reports') return <ReportsView />;

  const lv = state?.schoolSettings?.levelLabel || 'Grade';
  const board = state?.schoolSettings?.board || 'CBSE';
  const promoScheduled = !!state?.schoolSettings?.promotionScheduled;
  const classes = state?.classes || [];
  const students = state?.students || [];
  const staff = state?.staff || [];
  const consents = state?.consents || [];
  const kits = state?.kits || [];
  const tickets = state?.tickets || [];
  const stock = state?.kv?.stock ?? 0;
  const activeSchoolName = user?.schoolName || state?.schools?.[0]?.name || 'School overview';

  const liveProg = Math.round(avg(roster7B.map(s => s.progress)));
  const liveAtt = Math.round(avg(roster7B.map(attRate)));
  const liveRisk = roster7B.filter(s => statusOf(s, consents).k === 'bad').length;

  const adminRows = classes.map(c => c.is_live
    ? { ...c, st: roster7B.length, comp: liveProg, att: liveAtt, risk: liveRisk }
    : { ...c, st: students.filter(s => s.class_code === c.code && s.status !== 'Left').length, comp: c.comp_pct, att: c.att_pct, risk: c.risk_count }
  );

  const gradesList = [...new Set(classes.map(c => c.grade))].sort((a, b) => a - b);
  const inScope = (c, f) => (!f.g || c.grade === Number(f.g)) && (!f.s || (f.s === '-' ? !c.section : c.section === f.s));
  const matchF = (x, f) => { const c = classes.find(y => y.code === x.class_code); return c && inScope(c, f); };
  const secOf = g => classes.filter(c => c.grade === Number(g));
  const flagged = x => x.status === 'Active' && !x.new && (x.class_code === '7B' ? statusOf(x, consents).k !== 'good' : (attRate(x) < 80 || x.last_active_days >= 9 || x.progress < 40));
  const whyFlag = x => x.class_code === '7B' ? statusOf(x, consents).why : attRate(x) < 80 ? `Attendance ${attRate(x)}%` : x.last_active_days >= 9 ? `${x.last_active_days} days inactive` : `Completion ${x.progress}%`;
  const mentorNames = [...new Set([...classes.map(c => c.mentor_name), ...staff.filter(s => s.role === 'Trainer').map(s => s.name), 'Unassigned'])];

  const ScopeBar = ({ scope, setScope }) => {
    const secs = secOf(scope.g);
    return (
      <div className="card inline" style={{ gap: 10, flexWrap: 'wrap' }}>
        <span className="small muted">Show</span>
        <select className="in" style={{ width: 'auto' }} value={scope.g} onChange={e => setScope({ g: e.target.value, s: '' })} aria-label={lv}>
          <option value="">All grades</option>
          {gradesList.map(g => <option key={g} value={g}>{lv} {g}</option>)}
        </select>
        <select className="in" style={{ width: 'auto' }} disabled={!scope.g} value={scope.s} onChange={e => setScope({ ...scope, s: e.target.value })} aria-label="Section">
          {!scope.g ? <option value="">All sections</option> : secs.length === 1 && !secs[0].section ? <option value="-">No sections</option> : (
            <><option value="">All sections</option>{secs.map(c => <option key={c.code} value={c.section}>Section {c.section}</option>)}</>
          )}
        </select>
        {(scope.g || scope.s) && <button className="btn sm ghost" onClick={() => setScope({ g: '', s: '' })}>Show whole school</button>}
      </div>
    );
  };

  /* ---------- SCHOOL DASHBOARD ---------- */
  if (currentView === 'school') {
    const rows = adminRows.filter(c => inScope(c, adminScope));
    const stu = students.filter(x => x.status !== 'Left' && matchF(x, adminScope));
    const n = rows.reduce((a, c) => a + c.st, 0) || 1;
    const comp = Math.round(rows.reduce((a, c) => a + c.comp * c.st, 0) / n);
    const att = Math.round(rows.reduce((a, c) => a + c.att * c.st, 0) / n);
    const risk = rows.reduce((a, c) => a + c.risk, 0);
    const aw = stu.filter(x => x.status === 'Awaiting consent').length;
    const attList = stu.filter(flagged).sort((a, b) => attRate(a) - attRate(b)).slice(0, 6);
    const gr = gradesList.map(g => {
      const cs = adminRows.filter(c => c.grade === g);
      const nn = cs.reduce((a, c) => a + c.st, 0) || 1;
      return { g, sec: cs.length, st: nn, comp: Math.round(cs.reduce((a, c) => a + c.comp * c.st, 0) / nn), att: Math.round(cs.reduce((a, c) => a + c.att * c.st, 0) / nn), risk: cs.reduce((a, c) => a + c.risk, 0) };
    });
    const scopeLabel = adminScope.g ? `${lv} ${adminScope.g}${adminScope.s && adminScope.s !== '-' ? ` · Section ${adminScope.s}` : ''}` : 'Whole school';
    const trendVals = UXTREND[trendRange];

    return (
      <div className="wrap">
        <PageHead
          bento
          title={`${greet()}, ${first(user.name)}`}
          subtitle={`${activeSchoolName} · Robogenesis program overview · ${scopeLabel}`}
        />
        <div className="inline" style={{ justifyContent: 'space-between' }}>
          <ScopeBar scope={adminScope} setScope={setAdminScope} />
          <button
            className="btn"
            onClick={() => copyText('class,trainer,students,completion_pct,attendance_pct,at_risk\n' + adminRows.map(r => [r.code, r.mentor_name, r.st, r.comp, r.att, r.risk].join(',')).join('\n'), 'Report')}
          >
            Copy report as CSV
          </button>
        </div>

        <div className="bento">
          <div className="c4">
            <GCard title="Students" go="people" tip="Parent consent status">
              <DonutChart
                segments={[
                  { l: 'Active', v: Math.max(0, stu.length - aw), c: '#6CCB7D' },
                  { l: 'Awaiting consent', v: aw, c: '#F6C253' }
                ]}
                center={stu.length}
                label="Enrolled"
              />
            </GCard>
          </div>
          <div className="c4">
            <section className="gcard">
              <div className="gh"><h2>Course completion<span className="inf">i</span></h2></div>
              <div className="nums">
                <div><b>{comp}%</b><span>Average complete</span></div>
                <div style={{ textAlign: 'right' }}><b>{att}%</b><span>Attendance</span></div>
              </div>
              <SliderBar pct={comp} tip={`${comp}%`} />
              <p className="fn">{risk} students flagged for attention in this selection.</p>
            </section>
          </div>
          <div className="c4">
            <GCard title={rows.length ? `${clsShort(rows[0], lv)} to ${clsShort(rows[rows.length - 1], lv)}` : 'Classes'} go="classes">
              <HBarList items={rows.slice(0, 6).map(r => [clsShort(r, lv), r.comp])} format={v => `${v}%`} />
            </GCard>
          </div>
        </div>

        <div className="grid g2">
          <div className="card">
            <h2>Completion by class</h2>
            {rows.length ? <BarChart values={rows.map(r => r.comp)} labels={rows.map(r => r.code)} label="Completion by class" /> : <p className="muted">No classes in this selection.</p>}
          </div>
          <div className="card">
            <h2>Compare {lv.toLowerCase()}s</h2>
            <div className="t-wrap">
              <table className="t">
                <thead><tr><th>{lv}</th><th>Sections</th><th>Students</th><th>Completion</th><th>Attendance</th><th>At risk</th></tr></thead>
                <tbody>
                  {gr.map(x => (
                    <tr key={x.g} className={Number(adminScope.g) === x.g ? 'sel' : ''}>
                      <td><button className="linkbtn" onClick={() => setAdminScope({ g: String(x.g), s: '' })}>{lv} {x.g}</button></td>
                      <td>{x.sec}</td>
                      <td className="tab">{x.st}</td>
                      <td className="tab">{x.comp}%</td>
                      <td className="tab">{x.att}%</td>
                      <td>{x.risk}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="grid g21">
          <div className="card">
            <h3>Students who need attention</h3>
            <div className="list" style={{ marginTop: 6 }}>
              {attList.length ? attList.map(x => (
                <div key={x.admission_no} className="row">
                  <div>
                    <b>{x.name}</b> <Chip>{clsShort(classes.find(c => c.code === x.class_code), lv)}</Chip>
                    <div className="muted small">{whyFlag(x)}</div>
                  </div>
                  <button
                    className="btn sm"
                    onClick={() => {
                      setRecordStudentId(x.admission_no);
                      setRecordScope({ g: '', s: '' });
                      mutate('/api/lms/admin/record-view', { method: 'POST', body: { studentName: x.name } });
                      navigate('admin', 'records');
                    }}
                  >
                    Open record
                  </button>
                </div>
              )) : <p className="muted">Nobody is flagged in this selection.</p>}
            </div>
            <p className="muted small" style={{ marginTop: 8 }}>{risk} students flagged in {scopeLabel.toLowerCase()}. Class 7B is live and updates as other roles work.</p>
          </div>

          <div className="stack">
            <div className="card">
              <h3>Parent consent</h3>
              <div className="bar good" style={{ margin: '10px 0 6px' }}><i style={{ width: `${stu.length ? Math.round(((stu.length - aw) / stu.length) * 100) : 0}%` }} /></div>
              <p className="small">{stu.length - aw} of {stu.length} parents have given required consent. {aw} invitations are pending.</p>
            </div>
            {!adminScope.g && (() => {
              const totalKits = kits.length + stock;
              const inUseKits = kits.filter(k => k.st === 'Issued').length;
              const dmgKits = kits.filter(k => k.st === 'Damaged').length;
              const kitPct = totalKits ? Math.round((inUseKits / totalKits) * 100) : 0;
              return (
                <div className="card">
                  <h3>Kits</h3>
                  <div className="bar info" style={{ margin: '10px 0 6px' }}><i style={{ width: `${kitPct}%` }} /></div>
                  <p className="small">
                    {totalKits ? `${inUseKits} of ${totalKits} kits in use. ${dmgKits} flagged for repair.` : 'No robotics kits recorded yet.'}
                  </p>
                </div>
              );
            })()}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div><h2>Weekly active learners</h2><p className="muted small">Share of enrolled students active each week, this school</p></div>
            <div className="seg" role="group" aria-label="Time range">
              {[[4, '4 weeks'], [12, '12 weeks'], [26, 'Term']].map(([k, l]) => (
                <button key={k} className={trendRange === k ? 'on' : ''} onClick={() => setTrendRange(k)}>{l}</button>
              ))}
            </div>
          </div>
          <LineChart values={trendVals} label="Active learners" min={40} max={80} unit="W" />
          <p className="muted small" style={{ marginTop: 8 }}>
            Hover the chart to read each week. Now is {trendVals[trendVals.length - 1]}%, {trendVals[trendVals.length - 1] - trendVals[0] >= 0 ? 'up' : 'down'} {Math.abs(trendVals[trendVals.length - 1] - trendVals[0])} points over this range.
          </p>
        </div>
      </div>
    );
  }

  /* ---------- AI INSIGHTS ---------- */
  if (currentView === 'insights') {
    const n = adminRows.reduce((a, c) => a + c.st, 0) || 1;
    const cm = adminRows.reduce((a, c) => a + c.comp * c.st, 0) / n;
    const at = adminRows.reduce((a, c) => a + c.att * c.st, 0) / n;
    const flag = adminRows.filter(c => c.st && (c.comp < cm - 6 || c.att < at - 3 || c.risk / c.st > 0.12)).map(c => ({
      c,
      why: [
        c.comp < cm - 6 && `completion ${c.comp}% is ${Math.round(cm - c.comp)} points under the school average`,
        c.att < at - 3 && `attendance ${c.att}% is ${Math.round(at - c.att)} points under`,
        c.risk / c.st > 0.12 && `${c.risk} of ${c.st} students flagged`
      ].filter(Boolean)
    }));
    const cert = classes.map(c => ({ c, k: students.filter(x => x.class_code === c.code && x.status === 'Active' && !x.new && attRate(x) < 75).length })).filter(x => x.k).sort((a, b) => b.k - a.k);
    const certN = cert.reduce((a, x) => a + x.k, 0);
    const pend = classes.map(c => ({ c, k: students.filter(x => x.class_code === c.code && x.status === 'Awaiting consent').length })).filter(x => x.k).sort((a, b) => b.k - a.k);
    const loads = mentorNames.filter(m => m !== 'Unassigned').map(m => ({ m, cs: classes.filter(c => c.mentor_name === m), s: adminRows.filter(c => c.mentor_name === m).reduce((a, x) => a + x.st, 0) })).filter(x => x.cs.length > 3 || x.s > 130);

    return (
      <div className="wrap">
        <PageHead
          title="AI insights"
          subtitle="What needs attention across Greenfield, and what to do about it. Each card shows the reason."
          right={<div className="inline"><AiTag /><button className="btn sm ghost" onClick={() => setModal({ type: 'aiInfo' })}>How this works</button></div>}
        />
        <div className="grid g4">
          <KpiCard value={flag.length} label="Sections to review" detail="Below school pattern" iconName="alert" />
          <KpiCard value={certN} label="Certificate at risk" detail="Attendance under 75%" iconName="award" />
          <KpiCard value={pend.reduce((a, x) => a + x.k, 0)} label="Consents pending" detail={`${pend.length} classes`} iconName="shield" />
          <KpiCard value={loads.length} label="Trainers overloaded" detail="Over 3 sections or 130 students" iconName="users" />
        </div>

        <div className="card stack">
          <h2>Sections to review</h2>
          {flag.length ? flag.map(({ c, why }) => (
            <div key={c.code} className="aib">
              <div className="inline" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div><b>{clsName(c, lv)} · {c.mentor_name}</b><div className="small muted" style={{ marginTop: 2 }}>{why.join('; ')}.</div></div>
                <button
                  className="btn sm"
                  onClick={() => mutate('/api/lms/tasks', {
                    method: 'POST',
                    body: { title: `Review ${clsName(c, lv)} progress`, description: 'The school dashboard shows this section below the school pattern. Check attendance and who needs help.', to: 'mentor', due: '2026-12-04', priority: 'Normal' }
                  }, `Task sent to ${c.mentor_name}`)}
                >
                  Ask trainer to review
                </button>
              </div>
            </div>
          )) : <p className="muted">Every section is close to the school pattern.</p>}
        </div>

        <div className="grid g2">
          <div className="card stack">
            <h2>Students who may miss the certificate</h2>
            <p className="small muted">The program certificate needs 75% attendance. These students are under it now.</p>
            {cert.length ? cert.slice(0, 5).map(x => (
              <div key={x.c.code} className="aib">
                <div className="inline" style={{ justifyContent: 'space-between', gap: 12 }}>
                  <div><b>{clsName(x.c, lv)}</b><div className="small muted">{x.k} students under 75% attendance.</div></div>
                  <button className="btn sm" onClick={() => { setPf({ g: String(x.c.grade), s: x.c.section || '-', st: '', q: '' }); setPage(1); setPtab('students'); navigate('admin', 'people'); }}>See students</button>
                </div>
              </div>
            )) : <p className="muted">Nobody is below 75%.</p>}
          </div>

          <div className="card stack">
            <h2>Chase consents where it matters</h2>
            <p className="small muted">Students without consent have limited access.</p>
            {pend.length ? pend.slice(0, 4).map(x => (
              <div key={x.c.code} className="aib">
                <div className="inline" style={{ justifyContent: 'space-between', gap: 12 }}>
                  <div><b>{clsName(x.c, lv)}</b><div className="small muted">{x.k} parents have not given consent.</div></div>
                  <button
                    className="btn sm"
                    onClick={() => mutate('/api/lms/tasks', {
                      method: 'POST',
                      body: { title: `Chase ${x.k} parent consents in ${clsName(x.c, lv)}`, description: 'Students without consent have limited access. Remind parents with open invitations.', to: 'mentor', due: '2026-12-05', priority: 'Normal' }
                    }, `Task sent to ${x.c.mentor_name}`)}
                  >
                    Ask trainer to chase
                  </button>
                </div>
              </div>
            )) : <p className="muted">No consents pending.</p>}
            {loads.map(l => (
              <div key={l.m} className="aib">
                <div className="inline" style={{ justifyContent: 'space-between', gap: 12 }}>
                  <div><b>{l.m} has a heavy load</b><div className="small muted">{l.cs.length} sections, {l.s} students. Consider moving one section.</div></div>
                  <button className="btn sm" onClick={() => navigate('admin', 'allot')}>Open allotments</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ---------- CLASSES ---------- */
  if (currentView === 'classes') {
    const rows = adminRows.filter(c => inScope(c, adminScope));
    return (
      <div className="wrap">
        <PageHead title="Classes" subtitle="Every class with its trainer, seats and results. Pick a grade or section to focus." />
        <ScopeBar scope={adminScope} setScope={setAdminScope} />
        <div className="card">
          <DataTable
            columns={[
              { label: 'Class' }, { label: 'Trainer' }, { label: 'Medium' }, { label: 'Students' },
              { label: 'Seats' }, { label: 'Completion' }, { label: 'Attendance' }, { label: 'At risk' },
              { label: '', hasControl: true }
            ]}
            rows={rows.map(r => ({
              key: r.code,
              cells: [
                { text: clsShort(r, lv), isTitle: true, node: <><b>{clsShort(r, lv)}</b> {r.is_live ? <Chip kind="acc">Live</Chip> : null}</> },
                { text: r.mentor_name },
                { text: r.medium || 'English' },
                { text: String(r.st), className: 'tab' },
                { text: `${r.capacity - r.st} free`, className: 'tab' },
                { text: `${r.comp}%`, className: 'tab' },
                { text: `${r.att}%`, className: 'tab' },
                { text: String(r.risk), node: r.risk ? <Chip kind={r.risk >= 4 ? 'bad' : 'warn'}>{r.risk}</Chip> : <Chip kind="good">0</Chip> },
                { node: <button className="btn sm" onClick={() => { setPf({ g: String(r.grade), s: r.section || '-', st: '', q: '' }); setPage(1); setPtab('students'); navigate('admin', 'people'); }}>Students</button> }
              ]
            }))}
          />
        </div>
      </div>
    );
  }

  /* ---------- GRADES AND SECTIONS STRUCTURE ---------- */
  if (currentView === 'structure') {
    const capTot = classes.reduce((a, c) => a + c.capacity, 0);
    const stuTot = students.filter(x => x.status !== 'Left').length;
    const full = adminRows.filter(c => c.st >= c.capacity * 0.9).length;
    const freeGrades = [5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3, 4].filter(g => !gradesList.includes(g));
    const gradeToAdd = newGrade.g || (freeGrades[0] ? String(freeGrades[0]) : '');

    return (
      <div className="wrap">
        <PageHead
          title="Grades and sections"
          subtitle={`Academic year 2026–27. Set up how your school is organised. Every student belongs to one ${lv.toLowerCase()} and, if your school uses them, one section.`}
          right={
            <div className="inline">
              <label className="small muted" htmlFor="lvn">Call levels</label>
              <select id="lvn" className="in" style={{ width: 'auto' }} value={lv} onChange={e => mutate('/api/lms/admin/settings', { method: 'PATCH', body: { levelLabel: e.target.value } }, `Levels are now called ${e.target.value}s`)}>
                {['Grade', 'Class', 'Standard', 'Year'].map(x => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
          }
        />
        <div className="grid g4">
          <KpiCard value={gradesList.length} label={`${lv}s`} detail="Levels taught" iconName="list" />
          <KpiCard value={classes.length} label="Sections and classes" detail={`${classes.filter(c => !c.section).length} ${lv.toLowerCase()}(s) without sections`} iconName="users" />
          <KpiCard value={stuTot} label="Students" detail={`${capTot - stuTot} seats free`} iconName="school" />
          <KpiCard value={full} label="Nearly full" detail="Over 90% of seats" iconName="alert" />
        </div>

        <div className="card inline" style={{ gap: 12, flexWrap: 'wrap' }}>
          <b>School profile</b>
          <label className="small muted" htmlFor="brd">Board</label>
          <select id="brd" className="in" style={{ width: 'auto' }} value={board} onChange={e => mutate('/api/lms/admin/settings', { method: 'PATCH', body: { board: e.target.value } }, 'Board saved')}>
            {BOARDS.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
          <span className="small muted">Each section can teach in its own medium.</span>
        </div>

        {gradesList.map(g => {
          const cs = adminRows.filter(c => c.grade === g);
          const n = cs.reduce((a, c) => a + c.st, 0);
          const hasLive = cs.some(c => c.is_live);
          const single = cs.length === 1 && !cs[0].section;
          return (
            <div key={g} className="card stack">
              <div className="card-head">
                <div>
                  <h2>{lv} {g}</h2>
                  <div className="muted small">{single ? `No sections. One class for the whole ${lv.toLowerCase()}` : `${cs.length} sections`} · {n} students</div>
                </div>
                <div className="rowact">
                  {single ? (
                    <button className="btn sm" onClick={() => mutate('/api/lms/admin/classes/split', { method: 'POST', body: { grade: g } }, `${lv} ${g} now has sections A and B.`)}>Split into sections A and B</button>
                  ) : (
                    <>
                      <button className="btn sm" onClick={() => mutate('/api/lms/admin/classes/add-section', { method: 'POST', body: { grade: g } }, 'Section added')}>
                        <Icon name="plus" /> Add section
                      </button>
                      <button
                        className="btn sm"
                        disabled={hasLive}
                        title={hasLive ? 'Includes the live demo section' : ''}
                        onClick={() => mutate('/api/lms/admin/classes/rebalance', { method: 'POST', body: { grade: g } }, r => `${lv} ${g} balanced. ${r.moved} students moved.`)}
                      >
                        Balance sections
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="t-wrap">
                <table className="t">
                  <thead><tr><th>{single ? 'Class' : 'Section'}</th><th>Trainer</th><th>Medium</th><th>Seats used</th><th>Attendance</th><th>Completion</th><th>At risk</th><th></th></tr></thead>
                  <tbody>
                    {cs.map(c => {
                      const p = Math.round((c.st / c.capacity) * 100);
                      return (
                        <tr key={c.code}>
                          <td><b>{clsShort(c, lv)}</b> {c.is_live && <Chip kind="acc">Live</Chip>}</td>
                          <td>{c.mentor_name}</td>
                          <td>
                            <select className="in" style={{ width: 'auto' }} value={c.medium || 'English'} onChange={e => mutate(`/api/lms/admin/classes/${c.code}`, { method: 'PATCH', body: { medium: e.target.value } }, `${clsShort(c, lv)} now teaches in ${e.target.value}`)}>
                              {MEDIA.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                          </td>
                          <td style={{ minWidth: 170 }}>
                            <div className={`bar ${p >= 90 ? 'bad' : p >= 75 ? 'warn' : 'good'}`}><i style={{ width: `${Math.min(100, p)}%` }} /></div>
                            <span className="small muted">{c.st} of </span>
                            <input
                              type="number"
                              className="in"
                              style={{ width: 62, padding: '2px 6px' }}
                              aria-label={`Seats in ${clsShort(c, lv)}`}
                              value={capDrafts[c.code] ?? c.capacity}
                              min={Math.max(1, c.st)}
                              max={120}
                              onChange={e => setCapDrafts(prev => ({ ...prev, [c.code]: e.target.value }))}
                              onKeyDown={e => {
                                if (e.key === 'Enter') e.currentTarget.blur();
                              }}
                              onBlur={e => {
                                const val = Number(e.target.value);
                                setCapDrafts(prev => { const n = { ...prev }; delete n[c.code]; return n; });
                                if (val && val !== c.capacity) mutate(`/api/lms/admin/classes/${c.code}`, { method: 'PATCH', body: { capacity: val } }, 'Seats updated');
                              }}
                            />
                          </td>
                          <td className="tab">{c.st ? `${c.att}%` : '—'}</td>
                          <td className="tab">{c.st ? `${c.comp}%` : '—'}</td>
                          <td>{c.risk}</td>
                          <td>
                            <div className="rowact">
                              <button className="btn sm" onClick={() => { setPf({ g: String(c.grade), s: c.section || '-', st: '', q: '' }); setPage(1); setPtab('students'); navigate('admin', 'people'); }}>View students</button>
                              {!c.st && !c.is_live && (
                                <button className="btn sm ghost" onClick={() => mutate(`/api/lms/admin/classes/${c.code}`, { method: 'DELETE' }, 'Section deleted')}>Delete</button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        <div className="card stack">
          <h2>Add a {lv.toLowerCase()}</h2>
          <div className="fgrid">
            <div>
              <label htmlFor="ag-g">{lv}</label>
              <select id="ag-g" className="in" value={gradeToAdd} onChange={e => setNewGrade(p => ({ ...p, g: e.target.value }))}>
                {freeGrades.length ? freeGrades.map(g => <option key={g} value={g}>{g}</option>) : <option value="">All created</option>}
              </select>
            </div>
            <div>
              <label htmlFor="ag-n">Sections</label>
              <select id="ag-n" className="in" value={newGrade.n} onChange={e => setNewGrade(p => ({ ...p, n: e.target.value }))}>
                <option value="0">No sections</option>
                {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ag-c">Seats per section</label>
              <input type="number" className="in" id="ag-c" min={10} max={120} value={newGrade.cap} onChange={e => setNewGrade(p => ({ ...p, cap: e.target.value }))} />
            </div>
            <div>
              <button
                className="btn pri"
                disabled={!gradeToAdd}
                onClick={() => mutate('/api/lms/admin/grades', { method: 'POST', body: { grade: gradeToAdd, sections: newGrade.n, capacity: newGrade.cap } }, `${lv} ${gradeToAdd} created.`)}
              >
                Create
              </button>
            </div>
          </div>
        </div>

        <div className="card stack">
          <div className="card-head">
            <div><h2>Year-end promotion</h2><p className="muted small">At the end of the year every student moves up with their record and certificates. Sections can be re-formed afterwards.</p></div>
            <div className="inline">
              {promoScheduled && <Chip kind="good">Scheduled for 31 March</Chip>}
              <button className="btn" onClick={() => mutate('/api/lms/admin/settings', { method: 'PATCH', body: { promotionScheduled: !promoScheduled } }, !promoScheduled ? 'Promotion scheduled' : 'Promotion cancelled')}>
                {promoScheduled ? 'Cancel schedule' : 'Schedule promotion'}
              </button>
            </div>
          </div>
          <div className="t-wrap">
            <table className="t">
              <thead><tr><th>From</th><th>Students</th><th>To</th></tr></thead>
              <tbody>
                {adminRows.map(c => {
                  const nextGradeCs = gradesList.includes(c.grade + 1) ? adminRows.filter(x => x.grade === c.grade + 1) : [];
                  const nx = nextGradeCs.find(x => x.section === c.section) || nextGradeCs[0] || null;
                  const maxGrade = gradesList.length ? Math.max(...gradesList) : c.grade;
                  return (
                    <tr key={c.code}>
                      <td>{clsShort(c, lv)}</td>
                      <td className="tab">{c.st}</td>
                      <td>
                        {c.grade >= 12 || (!nx && c.grade >= maxGrade) ? (
                          <Chip kind="info">Graduates</Chip>
                        ) : nx ? (
                          clsShort(nx, lv)
                        ) : (
                          `${lv} ${c.grade + 1} (to be created)`
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- ALLOTMENTS ---------- */
  if (currentView === 'allot') {
    const loadOf = m => {
      const cs = adminRows.filter(c => c.mentor_name === m);
      return { c: cs.length, s: cs.reduce((a, x) => a + x.st, 0) };
    };
    return (
      <div className="wrap">
        <PageHead title="Allotments" subtitle="Decide which trainer teaches each class and in which room. Trainers are told the moment you change it." />
        <div className="grid g4">
          {mentorNames.filter(m => m !== 'Unassigned').slice(0, 4).map(n => {
            const l = loadOf(n);
            return <KpiCard key={n} value={`${l.c} classes`} label={n} detail={`${l.s} students${l.c > 3 || l.s > 130 ? ' · heavy load' : ''}`} iconName="users" />;
          })}
        </div>
        <div className="card">
          <div className="t-wrap">
            <table className="t">
              <thead><tr><th>Class</th><th>Students</th><th>Trainer</th><th>Room</th></tr></thead>
              <tbody>
                {adminRows.map((c, i) => (
                  <tr key={c.code}>
                    <td><b>{c.code}</b> {c.is_live && <Chip kind="acc">Live</Chip>}</td>
                    <td>{c.st}</td>
                    <td>
                      <select
                        className="in"
                        style={{ width: 'auto' }}
                        disabled={c.is_live}
                        title={c.is_live ? 'Class 7B is fixed in this demo' : ''}
                        value={c.mentor_name}
                        onChange={e => mutate(`/api/lms/admin/classes/${c.code}`, { method: 'PATCH', body: { mentor_name: e.target.value } }, `Class ${c.code}: ${e.target.value}`)}
                      >
                        {mentorNames.map(m => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </td>
                    <td>
                      <select
                        className="in"
                        style={{ width: 'auto' }}
                        value={c.room || `Lab ${1 + (i % 3)}`}
                        onChange={e => mutate(`/api/lms/admin/classes/${c.code}`, { method: 'PATCH', body: { room: e.target.value } }, `Class ${c.code}: ${e.target.value}`)}
                      >
                        {['Lab 1', 'Lab 2', 'Lab 3', 'Hall'].map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small" style={{ marginTop: 10 }}>Class 7B is fixed in this demo so the logins keep working.</p>
        </div>
      </div>
    );
  }

  /* ---------- PEOPLE ---------- */
  if (currentView === 'people') {
    const tabs = (
      <div className="seg">
        <button className={ptab === 'students' ? 'on' : ''} onClick={() => setPtab('students')}>Students</button>
        <button className={ptab === 'staff' ? 'on' : ''} onClick={() => setPtab('staff')}>Staff</button>
      </div>
    );

    if (ptab === 'staff') {
      return (
        <div className="wrap">
          <PageHead title="People" subtitle="Staff at your school." right={tabs} />
          <div className="card stack">
            <h2>Invite staff</h2>
            <div className="fgrid">
              <div><label htmlFor="sf-n">Name</label><input type="text" className="in" id="sf-n" value={staffForm.name} onChange={e => setStaffForm(p => ({ ...p, name: e.target.value }))} /></div>
              <div><label htmlFor="sf-e">Email</label><input type="text" className="in" id="sf-e" value={staffForm.email} onChange={e => setStaffForm(p => ({ ...p, email: e.target.value }))} /></div>
              <div><label htmlFor="sf-r">Role</label><select id="sf-r" className="in" value={staffForm.role} onChange={e => setStaffForm(p => ({ ...p, role: e.target.value }))}><option>Trainer</option><option>School admin</option></select></div>
              <div>
                <button
                  className="btn pri"
                  onClick={async () => {
                    const name = staffForm.name.trim();
                    const email = staffForm.email.trim();
                    if (!name || !/.+@.+\..+/.test(email)) {
                      return showToast('Enter a full name and a valid email address', { warn: true });
                    }
                    await mutate('/api/lms/admin/staff', { method: 'POST', body: { ...staffForm, name, email } }, 'Invite sent');
                    setStaffForm({ name: '', email: '', role: 'Trainer' });
                  }}
                >
                  Send invite
                </button>
              </div>
            </div>
          </div>
          <div className="card">
            <DataTable
              columns={[{ label: 'Name' }, { label: 'Role' }, { label: 'Sections' }, { label: 'Email' }, { label: 'Status' }]}
              rows={staff.map(s => ({
                key: s.id,
                cells: [
                  { text: s.name, isTitle: true, node: <b>{s.name}</b> },
                  { text: s.role },
                  { text: s.role === 'Trainer' ? classes.filter(c => c.mentor_name === s.name).map(c => clsShort(c, lv)).join(', ') || '—' : '—' },
                  { text: s.email, className: 'mono small' },
                  { text: s.status, node: <Chip kind={s.status === 'Active' ? 'good' : 'info'}>{s.status}</Chip> }
                ]
              }))}
            />
          </div>
        </div>
      );
    }

    const q = pf.q.toLowerCase();
    const list = students.filter(x => {
      const c = classes.find(y => y.code === x.class_code);
      return c && inScope(c, pf) && (!pf.st || x.status === pf.st) && (!q || x.name.toLowerCase().includes(q) || x.admission_no.toLowerCase().includes(q));
    }).sort((a, b) => a.class_code.localeCompare(b.class_code, undefined, { numeric: true }) || a.roll - b.roll);

    const PAGE = 25;
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    const pg = Math.min(page, pages);
    const rows = list.slice((pg - 1) * PAGE, pg * PAGE);
    const aw = students.filter(x => x.status === 'Awaiting consent').length;
    const pfSecs = secOf(pf.g);
    const addSecs = secOf(addStuForm.g);

    return (
      <div className="wrap">
        <PageHead title="People" subtitle="Find any student by grade and section. Add, move or remove students. Students under 18 need verified parent consent before they get access." right={tabs} />
        <div className="card inline" style={{ gap: 10, flexWrap: 'wrap' }}>
          <select className="in" style={{ width: 'auto' }} value={pf.g} onChange={e => { setPf({ ...pf, g: e.target.value, s: '' }); setPage(1); }}>
            <option value="">All grades</option>
            {gradesList.map(g => <option key={g} value={g}>{lv} {g}</option>)}
          </select>
          <select className="in" style={{ width: 'auto' }} disabled={!pf.g} value={pf.s} onChange={e => { setPf({ ...pf, s: e.target.value }); setPage(1); }}>
            {!pf.g ? <option value="">All sections</option> : pfSecs.length === 1 && !pfSecs[0].section ? <option value="-">No sections</option> : (
              <><option value="">All sections</option>{pfSecs.map(c => <option key={c.code} value={c.section}>Section {c.section}</option>)}</>
            )}
          </select>
          <select className="in" style={{ width: 'auto' }} value={pf.st} onChange={e => { setPf({ ...pf, st: e.target.value }); setPage(1); }}>
            {['', 'Active', 'Awaiting consent', 'Left'].map(x => <option key={x} value={x}>{x || 'Any status'}</option>)}
          </select>
          <input type="text" className="in" style={{ width: 200 }} placeholder="Search name or admission no." value={pf.q} onChange={e => { setPf({ ...pf, q: e.target.value }); setPage(1); }} />
          <span className="muted small" style={{ marginLeft: 'auto' }}>{list.length} students{aw ? ` · ${aw} awaiting consent` : ''}</span>
        </div>

        <details className="card">
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}><Icon name="plus" /> Add students</summary>
          <div className="stack" style={{ marginTop: 12 }}>
            <div className="fgrid">
              <div><label>Student name</label><input type="text" className="in" placeholder="Full name" value={addStuForm.name} onChange={e => setAddStuForm(p => ({ ...p, name: e.target.value }))} /></div>
              <div>
                <label>{lv}</label>
                <select className="in" value={addStuForm.g} onChange={e => { const g = e.target.value; const ss = secOf(g); setAddStuForm(p => ({ ...p, g, s: ss.length === 1 && !ss[0].section ? '-' : (ss[0]?.section || '') })); }}>
                  <option value="">Choose grade</option>
                  {gradesList.map(g => <option key={g} value={g}>{lv} {g}</option>)}
                </select>
              </div>
              <div>
                <label>Section</label>
                <select className="in" disabled={!addStuForm.g} value={addStuForm.s} onChange={e => setAddStuForm(p => ({ ...p, s: e.target.value }))}>
                  {!addStuForm.g ? <option value="">Choose grade first</option> : addSecs.length === 1 && !addSecs[0].section ? <option value="-">No sections</option> : addSecs.map(c => <option key={c.code} value={c.section}>Section {c.section}</option>)}
                </select>
              </div>
              <div><label>Parent WhatsApp number</label><input type="tel" className="in" placeholder="98765 43210" inputMode="numeric" maxLength={14} value={addStuForm.mobile} onChange={e => setAddStuForm(p => ({ ...p, mobile: e.target.value }))} /></div>
              <div>
                <label>Cartoon avatar</label>
                <div className="inline" style={{ gap: 8 }}>
                  <CartoonAvatar avatar={addStuForm.avatar} size={34} />
                  <select className="in" value={addStuForm.avatar} onChange={e => setAddStuForm(p => ({ ...p, avatar: e.target.value }))}>
                    {CARTOON_AVATARS.map(c => (
                      <option key={c.id} value={formatAvatar(c.id, c.defaultBg)}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <button
                  className="btn pri"
                  onClick={async () => {
                    const res = await mutate('/api/lms/admin/students', {
                      method: 'POST',
                      body: { name: addStuForm.name, grade: addStuForm.g, section: addStuForm.s, parentMobile: addStuForm.mobile, avatar: addStuForm.avatar }
                    }, r => `${addStuForm.name} added (${r.admissionNo})`);
                    if (res) setAddStuForm({ name: '', g: '', s: '', mobile: '', avatar: 'bot:ocean' });
                  }}
                >
                  Add and invite parent
                </button>
              </div>
            </div>

            <div>
              <label className="small muted">Or paste a list. One student per line: name, {lv.toLowerCase()}, section (leave blank if none), parent WhatsApp number</label>
              <textarea placeholder={'Riya Nair, 6, A, 98765 43210\nDev Kumar, 10, , 98765 43211'} value={csvText} onChange={e => setCsvText(e.target.value)} />
              <div className="inline" style={{ marginTop: 8 }}>
                <button
                  className="btn"
                  onClick={async () => {
                    const res = await mutate('/api/lms/admin/students/import', { method: 'POST', body: { csv: csvText } }, r => `${r.imported} imported${r.errors?.length ? `, ${r.errors.length} skipped` : ''}`);
                    setImportErrors(res?.errors || []);
                    if (res?.imported) setCsvText('');
                  }}
                >
                  Import
                </button>
                <button className="btn ghost" onClick={() => copyText('Riya Nair, 6, A, 98765 43210\nDev Kumar, 10, , 98765 43211', 'Template')}>Copy template</button>
              </div>
            </div>
            {importErrors.length > 0 && (
              <div className="err"><Icon name="alert" /><span><b>{importErrors.length} lines were not imported</b><br />{importErrors.map((e, i) => <React.Fragment key={i}>{e}<br /></React.Fragment>)}</span></div>
            )}
          </div>
        </details>

        <div className="card">
          <div className="t-wrap">
            <table className="t">
              <thead><tr><th>Class</th><th>Roll</th><th>Admission no.</th><th>Student</th><th>Parent</th><th>Status</th><th>Move to</th><th></th></tr></thead>
              <tbody>
                {rows.length ? rows.map(x => {
                  const cls = classes.find(c => c.code === x.class_code);
                  return (
                    <tr key={x.admission_no}>
                      <td>{cls ? clsShort(cls, lv) : x.class_code}</td>
                      <td className="tab">{x.status === 'Left' ? '—' : x.roll}</td>
                      <td className="mono small">{x.admission_no}</td>
                      <td><b>{x.name}</b></td>
                      <td className="small muted">{maskE(x.parent_contact)}</td>
                      <td>{x.status === 'Active' ? <Chip kind="good">Active</Chip> : x.status === 'Left' ? <Chip>Left</Chip> : <Chip kind="warn">Awaiting consent</Chip>}</td>
                      <td>
                        {x.status !== 'Left' && (
                          <select
                            className="in"
                            style={{ width: 'auto' }}
                            value=""
                            onChange={e => e.target.value && mutate(`/api/lms/admin/students/${x.admission_no}/move`, { method: 'PATCH', body: { targetClass: e.target.value } }, `${x.name} moved to ${e.target.value}`)}
                          >
                            <option value="">Move…</option>
                            {adminRows.filter(c => c.code !== x.class_code).map(c => (
                              <option key={c.code} value={c.code} disabled={c.is_live || c.st >= c.capacity}>
                                {clsShort(c, lv)}{c.is_live ? ' (demo roster locked)' : c.st >= c.capacity ? ' (full)' : ''}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td>
                        <div className="rowact">
                          {x.status === 'Awaiting consent' && (
                            <button className="btn sm" onClick={() => mutate(`/api/lms/admin/students/${x.admission_no}/consent`, { method: 'POST' }, `${x.name} is now active`)}>Simulate consent</button>
                          )}
                          {x.status === 'Active' && x.class_code !== '7B' && (
                            <button className="btn sm ghost" onClick={() => mutate(`/api/lms/admin/students/${x.admission_no}/left`, { method: 'POST' }, `${x.name} marked as left.`)}>Mark as left</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }) : <tr><td colSpan={8} className="muted">No students match.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="inline" style={{ justifyContent: 'space-between', marginTop: 10 }}>
            <span className="muted small">Page {pg} of {pages}</span>
            <div className="rowact">
              <button className="btn sm" disabled={pg <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>Previous</button>
              <button className="btn sm" disabled={pg >= pages} onClick={() => setPage(p => Math.min(pages, p + 1))}>Next</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- KITS ---------- */
  if (currentView === 'kits') {
    const KCHIP = { Issued: 'good', 'Not issued': '', Damaged: 'bad', Returned: 'info' };
    const cnt = k => kits.filter(x => x.st === k).length;
    const mine = tickets.filter(t => t.kind === 'Kit request' && t.sch === 'Greenfield Public School');

    return (
      <div className="wrap">
        <PageHead title="Kits" subtitle="Stock and condition of robotics kits at your school." />
        <div className="grid g4">
          <KpiCard value={cnt('Issued')} label="Issued (Class 7B)" iconName="box" />
          <KpiCard value={cnt('Damaged')} label="Damaged" detail={cnt('Damaged') ? 'Replace from stock' : ''} iconName="alert" />
          <KpiCard value={cnt('Returned') + cnt('Not issued')} label="Not in use" iconName="list" />
          <KpiCard value={stock} label="Spare in storeroom" detail={stock < 5 ? 'Running low' : ''} iconName="bolt" />
        </div>
        <div className="card stack">
          <h2>Request more kits</h2>
          <p className="muted small">Robogenesis ships within 5 working days. You will be notified when they are dispatched.</p>
          <div className="fgrid">
            <div><label htmlFor="kq">Quantity</label><input type="number" className="in" id="kq" min={1} max={20} value={kitQty} onChange={e => setKitQty(e.target.value)} /></div>
            <div><label htmlFor="kr">Reason</label><select id="kr" className="in" value={kitReason} onChange={e => setKitReason(e.target.value)}><option>New batch</option><option>Replace damaged kits</option><option>Low stock</option></select></div>
            <div><button className="btn pri" onClick={() => mutate('/api/lms/kits/request', { method: 'POST', body: { qty: kitQty, reason: kitReason } }, 'Request sent to Robogenesis')}>Send request</button></div>
          </div>
        </div>
        {mine.length > 0 && (
          <div className="card">
            <h2>Your requests</h2>
            <div className="list">
              {mine.map(t => (
                <div key={t.id} className="row">
                  <div><b>{t.subj}</b><div className="muted small">{t.id} · {t.t}</div></div>
                  <Chip kind={t.st === 'Resolved' ? 'good' : 'info'}>{t.st}</Chip>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="card">
          <h2>Kit register</h2>
          {kits.length === 0 ? (
            <p className="muted small">No robotics kits assigned yet.</p>
          ) : (
            <DataTable
              columns={[{ label: 'Student' }, { label: 'Kit' }, { label: 'Status' }]}
              rows={kits.map(k => ({ key: k.n, cells: [{ text: k.n, isTitle: true }, { text: k.id, className: 'mono' }, { text: k.st, node: <Chip kind={KCHIP[k.st]}>{k.st}</Chip> }] }))}
            />
          )}
        </div>
      </div>
    );
  }

  /* ---------- STUDENT RECORDS ---------- */
  const scopedList = students.filter(x => x.status !== 'Left' && matchF(x, recordScope)).sort((a, b) => a.class_code.localeCompare(b.class_code, undefined, { numeric: true }) || a.roll - b.roll);
  const selectedStu = scopedList.find(x => x.admission_no === recordStudentId) || scopedList.find(x => x.me) || scopedList[0];

  return (
    <div className="wrap">
      <PageHead title="Student records" subtitle="One record per student, from enrolment to certificates. Every view by staff is written to the audit log." />
      <ScopeBar scope={recordScope} setScope={setRecordScope} />
      {selectedStu ? (() => {
        const cls = classes.find(c => c.code === selectedStu.class_code);
        const is7B = selectedStu.class_code === '7B';
        const comp = selectedStu.progress;
        const sk = is7B ? selectedStu.sk : SKILLS.map((_, i) => clamp(comp + (hash(selectedStu.admission_no + i) % 21) - 10, 5, 100));
        const st = is7B ? statusOf(selectedStu, consents) : { t: flagged(selectedStu) ? 'Needs attention' : 'On track', k: flagged(selectedStu) ? 'warn' : 'good' };
        const cons = selectedStu.me ? consents.filter(c => c.on).map(c => c.t) : selectedStu.status === 'Active' ? ['Learning records', 'Progress insights and nudges', 'Updates by WhatsApp or SMS', 'RoboBuddy hints', 'Class leaderboard'] : [];

        return (
          <>
            <div className="card inline">
              <label htmlFor="rec2" className="small muted">Student</label>
              <select
                id="rec2"
                className="in"
                style={{ width: 'auto', minWidth: 240 }}
                value={selectedStu.admission_no}
                onChange={e => {
                  const id = e.target.value;
                  setRecordStudentId(id);
                  const found = students.find(y => y.admission_no === id);
                  if (found) mutate('/api/lms/admin/record-view', { method: 'POST', body: { studentName: found.name } });
                }}
              >
                {scopedList.map(y => <option key={y.admission_no} value={y.admission_no}>{y.name} · {clsShort(classes.find(c => c.code === y.class_code), lv)} · Roll {y.roll}</option>)}
              </select>
              <button
                className="btn sm"
                onClick={() => copyText(`${selectedStu.name}, ${clsName(cls, lv)}, roll ${selectedStu.roll}\nAdmission no. ${selectedStu.admission_no}\nProgress ${comp}%\nAttendance ${attRate(selectedStu)}%\nStatus ${selectedStu.status}`, 'Record summary')}
              >
                Copy summary
              </button>
            </div>

            <div className="grid g2">
              <div className="card">
                <h2>{selectedStu.name}</h2>
                <div className="list">
                  <div className="row"><span className="muted">Class</span><b>{cls ? `${clsName(cls, lv)}${cls.section ? ` · ${lv} ${cls.grade}` : ''}` : (selectedStu.class_code || 'Unassigned')}</b></div>
                  <div className="row"><span className="muted">Roll number</span><b>{selectedStu.roll}</b></div>
                  <div className="row"><span className="muted">Admission no.</span><b className="mono">{selectedStu.admission_no}</b></div>
                  <div className="row"><span className="muted">Trainer</span><b>{cls?.mentor_name || 'Unassigned'}</b></div>
                  <div className="row"><span className="muted">Parent contact</span><b>{maskE(selectedStu.parent_contact)}</b></div>
                  <div className="row"><span className="muted">Progress</span><b>{selectedStu.new ? 'Not started' : `${comp}%`}</b></div>
                  <div className="row"><span className="muted">Attendance</span><b>{selectedStu.new ? '—' : `${attRate(selectedStu)}%`}</b></div>
                  <div className="row"><span className="muted">Status</span>{selectedStu.status === 'Awaiting consent' ? <Chip kind="warn">Awaiting parent consent</Chip> : <Chip kind={st.k}>{st.t}</Chip>}</div>
                  {is7B && <div className="row"><span className="muted">Kit</span><b>{selectedStu.me ? 'RG-L2-0417 · 14 of 14 parts' : 'Issued'}</b></div>}
                </div>
              </div>

              <div className="stack">
                <div className="card">
                  <h3>Skills</h3>
                  {selectedStu.new ? <p className="muted small">Skills appear after the first session.</p> : <RadarChart values={sk} size={240} />}
                </div>
                <div className="card">
                  <h3>Consents on record</h3>
                  <div className="inline" style={{ marginTop: 6 }}>
                    {cons.length ? cons.map(c => <Chip key={c} kind="good">{c}</Chip>) : <span className="muted small">No consent yet. Learning access is limited.</span>}
                  </div>
                </div>
              </div>
            </div>
          </>
        );
      })() : <div className="card"><p className="muted">No students in this selection.</p></div>}
    </div>
  );
}
