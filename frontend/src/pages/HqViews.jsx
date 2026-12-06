import React, { useState } from 'react';
import { useLms } from '../context/LmsContext';
import {
  Chip, AiTag, PageHead, GCard, DonutChart, HBarList, SliderBar, BarChart, LineChart, FlowChart
} from '../components/Charts';
import { DataTable } from '../components/DataTable';
import { InboxView, TasksView, ReportsView } from '../components/SharedViews';
import { LeaderboardView, CompetitionsView } from '../components/RecordingsLeaderboardWar';
import { NewsletterView } from '../components/NewsletterView';
import { ProjectLibraryView } from '../components/ProjectLibraryView';
import { FUNNEL, UXTREND, greet, first, dlabel, daysTo, formatClockTime } from '../utils/helpers';

export function HqViews() {
  const { user, state, view, navigate, mutate, confirm, showToast, setModal, trendRange, setTrendRange } = useLms();
  const currentView = view.hq || 'overview';
  const [hqq, setHqq] = useState('');
  const [ticketFilter, setTicketFilter] = useState('All');
  const [ticketReplies, setTicketReplies] = useState({});
  const [schName, setSchName] = useState('');
  const [schCity, setSchCity] = useState('');
  const [schMentor, setSchMentor] = useState('');
  const [schStudents, setSchStudents] = useState('');

  if (currentView === 'messages') return <InboxView />;
  if (currentView === 'projects') return <ProjectLibraryView />;
  if (currentView === 'tasks') return <TasksView />;
  if (currentView === 'reports') return <ReportsView />;
  if (currentView === 'board') return <LeaderboardView />;
  if (currentView === 'comps') return <CompetitionsView />;
  if (currentView === 'newsletter') return <NewsletterView />;

  const schools = state?.schools || [];
  const users = state?.users || [];
  const tickets = state?.tickets || [];
  const blocks = state?.blocks || [];
  const pipeline = state?.pipeline || [];
  const audit = state?.audit || [];
  const comps = state?.competitions || [];
  const backlog = state?.kv?.backlog || [];

  /* ---------- PROGRAM OVERVIEW (BENTO) ---------- */
  if (currentView === 'overview') {
    const st = schools.reduce((a, s) => a + (s.students_count || 0), 0);
    const stDiv = st || 1;
    const act = st ? Math.round(schools.reduce((a, s) => a + (s.active_pct || 0) * (s.students_count || 0), 0) / stDiv) : 0;
    const comp = st ? Math.round(schools.reduce((a, s) => a + (s.completion_pct || 0) * (s.students_count || 0), 0) / stDiv) : 0;
    const hl = {
      h: schools.filter(s => s.active_pct >= 75).length,
      w: schools.filter(s => s.active_pct >= 60 && s.active_pct < 75).length,
      r: schools.filter(s => s.active_pct < 60).length
    };
    const drop = FUNNEL.map((f, i) => (i ? [f[0], FUNNEL[i - 1][1] - f[1]] : [f[0], 0])).sort((a, b) => b[1] - a[1])[0];
    const trendVals = UXTREND[trendRange];

    return (
      <div className="wrap">
        <PageHead bento title={`${greet()}, ${first(user.name)}`} subtitle={schools.length ? `${schools.length} partner school${schools.length === 1 ? '' : 's'} registered` : 'No partner schools added yet · Add your schools under Partner schools'} />
        <div className="inline" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn pri" onClick={() => navigate('hq', 'schools')}>Manage partner schools</button>
          <button className="btn" onClick={() => setModal({ type: 'pillars' })}>Show the six pillars</button>
        </div>

        <div className="bento">
          <div className="c4">
            <GCard title="Partner schools" go="schools" tip="Health from weekly active students">
              <DonutChart
                segments={[
                  { l: 'Healthy', v: hl.h, c: '#6CCB7D' },
                  { l: 'Watch', v: hl.w, c: '#F6C253' },
                  { l: 'At risk', v: hl.r, c: '#F28C86' }
                ]}
                center={schools.length}
                label="Schools"
              />
            </GCard>
          </div>
          <div className="c4">
            <section className="gcard">
              <div className="gh"><h2>Average completion<span className="inf">i</span></h2></div>
              <div className="nums">
                <div><b>{comp}%</b><span>Complete</span></div>
                <div style={{ textAlign: 'right' }}><b>{act}%</b><span>Active this week</span></div>
              </div>
              <SliderBar pct={comp} tip={`${comp}%`} />
              <p className="fn">{st.toLocaleString('en-IN')} students across {schools.length} schools.</p>
            </section>
          </div>
          <div className="c4">
            <GCard title="Active by school" go="schools">
              <HBarList items={schools.map(s => [s.name.replace(/ (Public |International )?School| Academy| Vidyalaya/, ''), s.active_pct])} format={v => `${v}%`} />
            </GCard>
          </div>
          <div className="c12">
            <GCard title="Student journey" tip="How each grade band moves through the course">
              <FlowChart
                left={[['6–7', 'Grades 6 and 7'], ['8', 'Grade 8'], ['9–10', 'Grades 9 and 10']]}
                right={[['Completed', 'Level 2', '38%'], ['On track', 'Learning now', '46%'], ['Needs help', 'Flagged', '16%']]}
                links={[[0, 0, '#6CCB7D', 22], [0, 1, '#1C86E3', 30], [1, 1, '#B993EA', 26], [1, 2, '#F28C86', 12], [2, 0, '#F6C253', 20], [2, 1, '#1C86E3', 16]]}
              />
              <p className="muted small" style={{ textAlign: 'center' }}>Sample data. Where students are in the Level 2 course, by grade band.</p>
            </GCard>
          </div>
        </div>

        <div className="grid g2">
          <div className="card">
            <h2>Where learners drop off</h2>
            <p className="muted small" style={{ marginBottom: 6 }}>Share of students reaching each step in Module 3</p>
            <BarChart values={FUNNEL.map(f => f[1])} labels={['IR sensor', 'Sensor code', 'Challenge', 'Check-in']} label="Module 3 reach" alt />
            <p className="small" style={{ marginTop: 6 }}><b>{drop[0]}</b> loses {drop[1]} points. A guided hint before the challenge could recover some.</p>
          </div>
          <div className="card">
            <h2>Cost per active student</h2>
            <p className="kpi"><span className="v">₹186</span></p>
            <p className="muted small" style={{ marginBottom: 6 }}>per month, sample figure</p>
            <BarChart values={[22, 48, 36, 80]} labels={['Hosting', 'Video', 'Messaging', 'Trainers']} max={100} label="Cost components in rupees" />
          </div>
        </div>

        <div className="card">
          <h2>Schools needing support</h2>
          <div className="list">
            {schools.length === 0 ? (
              <p className="muted small">No partner schools added yet. Open Partner schools to add your original school records.</p>
            ) : schools.filter(s => s.active_pct < 75).length === 0 ? (
              <p className="muted small">All registered schools are above threshold.</p>
            ) : schools.filter(s => s.active_pct < 75).map(s => (
              <div key={s.id || s.name} className="row">
                <div><b>{s.name}</b><div className="muted small">{s.city || '—'} · {s.active_pct}% active · {s.completion_pct}% complete</div></div>
                <Chip kind={s.active_pct < 60 ? 'bad' : 'warn'}>{s.active_pct < 60 ? 'At risk' : 'Watch'}</Chip>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div><h2>Weekly active learners</h2><p className="muted small">Share of enrolled students active each week, all schools</p></div>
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
    const HQQ = [['help', 'Which school needs help first?'], ['m3', 'What should we fix in Module 3?'], ['comp', 'Which competition should we push?'], ['cost', 'Where is cost going?']];
    const rankedSchools = schools.map(s => ({
      s,
      risk: Math.round(Math.max(0, 80 - s.active_pct) * 1.5 + Math.max(0, 65 - s.completion_pct)),
      why: [s.active_pct < 75 && `${s.active_pct}% active`, s.completion_pct < 55 && `${s.completion_pct}% completion`].filter(Boolean)
    })).sort((a, b) => b.risk - a.risk);
    const drop = FUNNEL.map((f, i) => (i ? [f[0], FUNNEL[i - 1][1] - f[1]] : [f[0], 0])).sort((a, b) => b[1] - a[1])[0];

    const hqAnswer = k => {
      if (k === 'help' && rankedSchools[0]) {
        const t = rankedSchools[0].s;
        return `${t.name} in ${t.city}: only ${t.active_pct}% of students were active this week and completion is ${t.completion_pct}%. Start with a call to mentor ${t.lead_mentor}. ${rankedSchools[1]?.s.name || ''} is next (${rankedSchools[1]?.s.active_pct || 0}% active).`;
      }
      if (k === 'm3') return `${drop[0]} loses ${drop[1]} points of learners, the biggest drop. Add a guided hint and a worked example before it, and re-test in two weeks.`;
      if (k === 'comp' && comps[0]) return `${comps[0].n} is next, on ${dlabel(comps[0].date)} (${daysTo(comps[0].date)} days). Push a War Room for ready teams first.`;
      if (k === 'comp') return 'No upcoming competitions listed yet. Add competitions in the Competitions tab.';
      if (k === 'help') return 'No partner schools added yet. Add schools first under Partner schools.';
      if (k === 'cost') return 'Trainers are the largest cost at ₹80 per active student a month, then video at ₹48. Lower video cost by serving lower resolution on mobile, and keep trainer ratio steady.';
      return '';
    };

    return (
      <div className="wrap">
        <PageHead
          title="AI insights"
          subtitle="Program-level signals and what to do next. Sample data."
          right={<div className="inline"><AiTag /><button className="btn sm ghost" onClick={() => setModal({ type: 'aiInfo' })}>How this works</button></div>}
        />
        <div className="card stack">
          <h2>Ask the program copilot</h2>
          <div className="chips-row">
            {HQQ.map(([k, l]) => (
              <button key={k} style={hqq === k ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined} onClick={() => setHqq(k)}>{l}</button>
            ))}
          </div>
          <div className="aib" aria-live="polite">{hqq ? hqAnswer(hqq) : <span className="muted">Pick a question.</span>}</div>
        </div>

        <div className="grid g2">
          <div className="card stack">
            <h2>Schools by support need</h2>
            {rankedSchools.map(x => (
              <div key={x.s.id} className="aib">
                <div className="inline" style={{ justifyContent: 'space-between' }}>
                  <b>{x.s.name}</b>
                  <Chip kind={x.risk >= 20 ? 'bad' : x.risk >= 8 ? 'warn' : 'good'}>{x.risk >= 20 ? 'Needs support' : x.risk >= 8 ? 'Watch' : 'Healthy'}</Chip>
                </div>
                <div className="small muted">{x.why.length ? x.why.join(' · ') : 'Above targets'} · trainer {x.s.lead_mentor}</div>
              </div>
            ))}
          </div>

          <div className="stack">
            <div className="card stack">
              <h2>Content to improve</h2>
              <div className="aib">
                <b>{drop[0]}</b>
                <div className="small muted">Loses {drop[1]} points of learners. Suggest: add a guided hint and a worked example before it.</div>
              </div>
              <div>
                <button
                  className="btn"
                  onClick={() => {
                    if (backlog.includes(drop[0])) return showToast('Already queued');
                    mutate('/api/lms/hq/backlog', { method: 'POST', body: { topic: drop[0] } }, 'Added to the content backlog');
                  }}
                >
                  Add to content backlog
                </button>
              </div>
              {backlog.length > 0 && (
                <div className="list">
                  {backlog.map(b => <div key={b} className="row"><span>{b}</span><Chip kind="info">Queued</Chip></div>)}
                </div>
              )}
            </div>

            <div className="card stack">
              <h2>Competitions</h2>
              <p className="small muted">Next: {comps[0]?.n} in {comps[0] ? daysTo(comps[0].date) : 0} days.</p>
              <div><button className="btn" onClick={() => navigate('hq', 'comps')}>Open competitions</button></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- PARTNER SCHOOLS ---------- */
  if (currentView === 'schools') {
    return (
      <div className="wrap">
        <PageHead title="Partner schools" subtitle="Add and manage your partner schools across cities. Health is based on weekly active students." />

        <div className="card">
          <h2>Add partner school</h2>
          <div className="fgrid" style={{ marginTop: 10 }}>
            <div>
              <label htmlFor="hs-name">School name</label>
              <input id="hs-name" type="text" className="in" placeholder="e.g. Bharathi Vidya Mandir" value={schName} onChange={e => setSchName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="hs-city">City</label>
              <input id="hs-city" type="text" className="in" placeholder="e.g. Coimbatore" value={schCity} onChange={e => setSchCity(e.target.value)} />
            </div>
            <div>
              <label htmlFor="hs-mentor">Lead trainer</label>
              <input id="hs-mentor" type="text" className="in" placeholder="Trainer full name" value={schMentor} onChange={e => setSchMentor(e.target.value)} />
            </div>
            <div>
              <label htmlFor="hs-count">Students count</label>
              <input id="hs-count" type="number" min="0" className="in" placeholder="e.g. 250" value={schStudents} onChange={e => setSchStudents(e.target.value)} />
            </div>
            <div style={{ alignSelf: 'end' }}>
              <button
                className="btn pri"
                onClick={async () => {
                  if (schName.trim().length < 2) return showToast('Enter a valid school name', { warn: true });
                  await mutate('/api/lms/hq/schools', {
                    method: 'POST',
                    body: { name: schName.trim(), city: schCity.trim(), lead_mentor: schMentor.trim(), students_count: Number(schStudents) || 0 }
                  }, `Saved school "${schName.trim()}"`);
                  setSchName('');
                  setSchCity('');
                  setSchMentor('');
                  setSchStudents('');
                }}
              >
                Save school
              </button>
            </div>
          </div>
        </div>

        <div className="card">
          {schools.length === 0 ? (
            <p className="muted">No partner schools registered yet. Add your first school above.</p>
          ) : (
            <DataTable
              columns={[{ label: 'School' }, { label: 'City' }, { label: 'Lead trainer' }, { label: 'Students' }, { label: 'Active' }, { label: 'Completion' }, { label: 'Health' }, { label: '', hasControl: true }]}
              rows={schools.map(s => ({
                key: s.id || s.name,
                cells: [
                  { text: s.name, isTitle: true, node: <b>{s.name}</b> },
                  { text: s.city || '—' },
                  { text: s.lead_mentor || 'Unassigned' },
                  { text: String(s.students_count || 0), className: 'tab' },
                  { text: `${s.active_pct || 0}%`, className: 'tab' },
                  { text: `${s.completion_pct || 0}%`, className: 'tab' },
                  { text: s.active_pct >= 75 ? 'Healthy' : s.active_pct >= 60 ? 'Watch' : 'New / Low', node: <Chip kind={s.active_pct >= 75 ? 'good' : s.active_pct >= 60 ? 'warn' : 'info'}>{s.active_pct >= 75 ? 'Healthy' : s.active_pct >= 60 ? 'Watch' : 'New'}</Chip> },
                  {
                    node: (
                      <button
                        className="btn sm ghost"
                        onClick={() => confirm({
                          title: `Remove ${s.name}?`,
                          body: 'Remove this school from the partner schools directory?',
                          ok: 'Remove school',
                          danger: true
                        }, () => mutate(`/api/lms/hq/schools/${encodeURIComponent(s.name)}`, { method: 'DELETE' }, `Removed ${s.name}`))}
                      >
                        Remove
                      </button>
                    )
                  }
                ]
              }))}
            />
          )}
        </div>
      </div>
    );
  }

  /* ---------- USERS & ACCESS ---------- */
  if (currentView === 'users') {
    return (
      <div className="wrap">
        <PageHead title="Users and access" subtitle="Every account across all schools. Suspending an account blocks sign-in at once." />
        <div className="card">
          <DataTable
            columns={[{ label: 'Name' }, { label: 'Role' }, { label: 'School' }, { label: 'Email' }, { label: 'Status' }, { label: '', hasControl: true }]}
            rows={users.map(u => ({
              key: u.id,
              cells: [
                { text: u.name, isTitle: true, node: <b>{u.name}</b> },
                { text: u.label },
                { text: u.school_name },
                { text: u.email, className: 'mono small' },
                { text: u.suspended ? 'Suspended' : 'Active', node: u.suspended ? <Chip kind="bad">Suspended</Chip> : <Chip kind="good">Active</Chip> },
                {
                  node: (
                    <div className="rowact">
                      <button
                        className="btn sm"
                        onClick={async () => {
                          const res = await mutate(`/api/lms/hq/users/${u.id}/reset-password`, { method: 'POST' });
                          if (res?.tempPassword) setModal({ type: 'tempPw', userName: res.userName, tempPassword: res.tempPassword });
                        }}
                      >
                        Reset password
                      </button>
                      {u.role !== 'hq' && (
                        <button
                          className={`btn sm ${u.suspended ? '' : 'ghost'}`}
                          onClick={() => mutate(`/api/lms/hq/users/${u.id}/toggle-suspend`, { method: 'POST' }, r => `${u.name}: ${r.suspended ? 'suspended' : 'reactivated'}`)}
                        >
                          {u.suspended ? 'Reactivate' : 'Suspend'}
                        </button>
                      )}
                    </div>
                  )
                }
              ]
            }))}
          />
        </div>
      </div>
    );
  }

  /* ---------- SUPPORT TICKETS ---------- */
  if (currentView === 'support') {
    const filteredTickets = tickets.filter(t => ticketFilter === 'All' || t.st === ticketFilter);
    return (
      <div className="wrap">
        <PageHead
          title="Support"
          subtitle="Requests from schools, trainers, parents and students."
          right={
            <div className="seg">
              {['All', 'Open', 'In progress', 'Resolved'].map(x => (
                <button key={x} className={ticketFilter === x ? 'on' : ''} onClick={() => setTicketFilter(x)}>
                  {x}{x === 'All' ? '' : ` ${tickets.filter(t => t.st === x).length}`}
                </button>
              ))}
            </div>
          }
        />
        {filteredTickets.length ? filteredTickets.map(t => (
          <div key={t.id} className="card stack">
            <div className="card-head">
              <div><h2>{t.subj}</h2><div className="muted small">{t.id} · {t.from} · {t.sch} · {t.t}</div></div>
              <div className="inline"><Chip kind="acc">{t.kind}</Chip><Chip kind={t.st === 'Resolved' ? 'good' : t.st === 'Open' ? 'warn' : 'info'}>{t.st}</Chip></div>
            </div>
            <p>{t.body}</p>
            {t.rep.map((r, i) => (
              <div key={i} className={`msg ${r.by === 'Robogenesis' ? 'me' : ''}`}>
                <div className="small muted">{r.by}</div>
                {r.text}
              </div>
            ))}
            {t.st !== 'Resolved' && (
              <div className="inline">
                <input
                  type="text"
                  className="in"
                  style={{ flex: 1 }}
                  placeholder={`Reply to ${first(t.from)}`}
                  value={ticketReplies[t.id] || ''}
                  onChange={e => setTicketReplies(p => ({ ...p, [t.id]: e.target.value }))}
                />
                <button
                  className="btn"
                  onClick={async () => {
                    const v = (ticketReplies[t.id] || '').trim();
                    if (!v) return showToast('Write a reply first');
                    await mutate(`/api/lms/tickets/${t.id}/reply`, { method: 'POST', body: { text: v } }, 'Reply sent');
                    setTicketReplies(p => ({ ...p, [t.id]: '' }));
                  }}
                >
                  Reply
                </button>
                {t.st === 'Open' && (
                  <button className="btn" onClick={() => mutate(`/api/lms/tickets/${t.id}/status`, { method: 'PATCH', body: { status: 'In progress' } }, `${t.id}: In progress`)}>Start</button>
                )}
                <button className="btn pri" onClick={() => mutate(`/api/lms/tickets/${t.id}/status`, { method: 'PATCH', body: { status: 'Resolved' } }, `${t.id}: Resolved`)}>
                  {t.kind === 'Kit request' ? 'Dispatch kits and resolve' : 'Resolve'}
                </button>
              </div>
            )}
          </div>
        )) : <div className="card"><p className="muted">No tickets here.</p></div>}
      </div>
    );
  }

  /* ---------- CONTENT STUDIO ---------- */
  if (currentView === 'content') {
    const nextMap = { Draft: 'In review', 'In review': 'Published' };
    const advanceItem = p => {
      const run = () => mutate(`/api/lms/hq/content/pipeline/${p.id}/advance`, { method: 'POST' }, r => r.status === 'Published' ? 'Published to all schools' : 'Sent for review');
      if (p.st === 'In review') {
        confirm({
          title: `Publish “${p.t}”?`,
          body: 'This lesson goes live for every partner school at once. Trainers are notified.',
          ok: 'Publish to all schools'
        }, run);
      } else {
        run();
      }
    };

    return (
      <div className="wrap">
        <PageHead title="Content studio" subtitle="Author once, publish to every school. Each lesson is a stack of blocks, tagged to skills, versioned and reviewed." />
        <div className="grid g2">
          <div className="card">
            <div className="card-head"><h2>Lesson: Reading sensors in code</h2><Chip kind="info">Version 3</Chip></div>
            <div className="list">
              {blocks.map(b => (
                <div key={b.id} className="row">
                  <div><b>{b.k}</b> · {b.t}</div>
                  <div className="inline">{b.tags.map(t => <Chip key={t} kind="acc">{t}</Chip>)}</div>
                </div>
              ))}
            </div>
            <div className="inline" style={{ marginTop: 12 }}>
              {['Video', 'Text', 'Code', 'Simulator', 'Quiz'].map(k => (
                <button key={k} className="btn sm" onClick={() => mutate('/api/lms/hq/content/blocks', { method: 'POST', body: { kind: k } })}>+ {k}</button>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>Publishing pipeline</h2>
            <div className="list">
              {pipeline.map(p => (
                <div key={p.id} className="row">
                  <div><b>{p.t}</b></div>
                  <div className="inline">
                    <Chip kind={p.st === 'Published' ? 'good' : p.st === 'In review' ? 'warn' : ''}>{p.st}</Chip>
                    {nextMap[p.st] && (
                      <button className="btn sm" onClick={() => advanceItem(p)}>Move to {nextMap[p.st]}</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- AUDIT LOG ---------- */
  return (
    <div className="wrap">
      <PageHead title="Audit log" subtitle="Every sensitive action is recorded with who did it and when. Persisted in Supabase PostgreSQL." />
      <div className="card">
        <div className="list">
          {audit.map(a => (
            <div key={a.id} className="row">
              <span className="mono small muted">{formatClockTime(a.ts, a.t)}</span>
              <b style={{ minWidth: 120 }}>{a.actor}</b>
              <span style={{ flex: 1 }}>{a.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
