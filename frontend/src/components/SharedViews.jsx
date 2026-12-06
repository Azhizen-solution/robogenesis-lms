import React, { useState, useMemo } from 'react';
import { useLms } from '../context/LmsContext';
import { Icon } from '../utils/icons';
import { Chip, DateTile, PageHead } from './Charts';
import { DataTable } from './DataTable';
import {
  TODAY, HOLS, SKILLS, ME_NAME, MENTOR_NAME, dparts, dlabel, clsShort, clsName,
  consentOn, attRate, statusOf, taskStatus, spct, avg, hash, formatChatTime, formatClockTime
} from '../utils/helpers';

export function ScheduleView() {
  const { state, role, mutate, copyText, confirm, showToast } = useLms();
  const [moveDates, setMoveDates] = useState({});
  const [newDate, setNewDate] = useState('');
  const [newTopic, setNewTopic] = useState('');

  const sessions = state?.sessions || [];
  const classes = state?.classes || [];
  const isMentor = role === 'mentor';
  const sorted = [...sessions].sort((a, b) => a.d.localeCompare(b.d));
  const upcoming = sorted.filter(s => s.d >= TODAY);
  const past = sorted.filter(s => s.d < TODAY).reverse();
  const nextLive = sorted.find(s => s.d >= TODAY && !s.x);

  const exportIcs = () => {
    const z = iso => iso.replace(/-/g, '') + 'T160000';
    const e = iso => iso.replace(/-/g, '') + 'T170000';
    const text = 'BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Robogenesis//LMS//EN\n' +
      sessions.filter(s => !s.x).map(s =>
        `BEGIN:VEVENT\nUID:rg-7b-${s.n}@robogenesis.demo\nDTSTART:${z(s.d)}\nDTEND:${e(s.d)}\nSUMMARY:Robogenesis Session ${s.n}: ${s.topic}\nLOCATION:${s.room}\nEND:VEVENT`
      ).join('\n') + '\nEND:VCALENDAR';
    copyText(text, 'Calendar (.ics)');
  };

  const sampleDates = ['2026-11-30', '2026-12-01', '2026-12-01', '2026-12-02', '2026-12-02', '2026-12-03', '2026-12-03', '2026-12-04', '2026-11-30', '2026-11-30', '2026-12-04', '2026-12-04'];

  const renderRow = s => {
    const isToday = s.d === TODAY;
    const chipEl = s.x
      ? <Chip kind="bad">Cancelled</Chip>
      : isToday
        ? <Chip kind="acc">Today</Chip>
        : s.d < TODAY
          ? <Chip>Done</Chip>
          : <Chip kind="info">Upcoming</Chip>;

    return (
      <div key={s.n} className={`srow ${s.d < TODAY ? 'past' : ''} ${s.x ? 'cancel' : ''}`}>
        <DateTile iso={s.d} />
        <div className="grow">
          <b>Session {s.n}: {s.topic}</b>
          <div className="muted small">{dparts(s.d).w} · {s.tm} · {s.room}{s.classCode ? ` · Class ${s.classCode}` : ''}</div>
          {s.moved && <div className="small" style={{ color: 'var(--warn)' }}>Moved from {dlabel(s.moved)}</div>}
        </div>
        {chipEl}
        {isMentor && s.d >= TODAY && !s.x && (
          <div className="rowact">
            <input
              type="date"
              className="in"
              style={{ width: 'auto' }}
              value={moveDates[s.n] ?? s.d}
              min={TODAY}
              aria-label={`New date for session ${s.n}`}
              onChange={e => setMoveDates(prev => ({ ...prev, [s.n]: e.target.value }))}
            />
            <button
              className="btn sm"
              onClick={() => {
                const nextDate = moveDates[s.n];
                if (!nextDate || nextDate === s.d) return showToast('Pick a new date first');
                mutate(`/api/lms/sessions/${s.n}/reschedule`, {
                  method: 'PATCH',
                  body: { date: nextDate }
                }, 'Session moved. Parents and students notified.');
              }}
            >
              Move
            </button>
            <button
              className="btn sm ghost"
              onClick={() => confirm({
                title: `Cancel Session ${s.n}?`,
                body: 'Parents and students are told the session is cancelled. A new date can be added afterwards.',
                ok: 'Cancel session',
                danger: true
              }, () => mutate(`/api/lms/sessions/${s.n}/cancel`, { method: 'POST' }, 'Session cancelled. Parents notified.'))}
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="wrap">
      <PageHead
        title="Schedule"
        subtitle={role === 'admin' ? 'Sessions across your school classes.' : 'Upcoming sessions & timetable'}
        right={<button className="btn" onClick={exportIcs}><Icon name="cal" /> Copy calendar (.ics)</button>}
      />

      {role === 'admin' && (
        <div className="card">
          <h2>Next session by class</h2>
          <DataTable
            columns={[
              { label: 'Class' },
              { label: 'Trainer' },
              { label: 'Next session' },
              { label: 'Room' }
            ]}
            rows={classes.map((c, i) => {
              const d = c.is_live ? (nextLive ? nextLive.d : TODAY) : sampleDates[i % 12];
              return {
                key: c.code,
                cells: [
                  { text: c.code, isTitle: true, node: <><b>{c.code}</b> {c.is_live ? <Chip kind="acc">Live</Chip> : null}</> },
                  { text: c.mentor_name },
                  { text: `${dlabel(d)} · 4:00 PM` },
                  { text: c.room || `Lab ${1 + (i % 3)}` }
                ]
              };
            })}
          />
        </div>
      )}

      <div className="card">
        <h2>Upcoming</h2>
        {upcoming.length ? upcoming.map(renderRow) : <p className="muted">Nothing scheduled.</p>}
      </div>

      {isMentor && (
        <div className="card">
          <h2>Add an extra session</h2>
          <div className="fgrid">
            <div>
              <label htmlFor="xs-d">Date</label>
              <input type="date" className="in" id="xs-d" min={TODAY} value={newDate} onChange={e => setNewDate(e.target.value)} />
            </div>
            <div>
              <label htmlFor="xs-t">Topic</label>
              <input type="text" className="in" id="xs-t" placeholder="Revision clinic" value={newTopic} onChange={e => setNewTopic(e.target.value)} />
            </div>
            <div>
              <button
                className="btn pri"
                onClick={async () => {
                  if (!newDate || !newTopic.trim()) return showToast('Add a date and a topic');
                  await mutate('/api/lms/sessions', { method: 'POST', body: { date: newDate, topic: newTopic.trim() } }, 'Session added');
                  setNewDate('');
                  setNewTopic('');
                }}
              >
                <Icon name="plus" /> Add session
              </button>
            </div>
          </div>
          <p className="muted small" style={{ marginTop: 8 }}>Parents and students are notified of every change.</p>
        </div>
      )}

      <div className="card">
        <h2>Past sessions</h2>
        {past.length ? past.map(renderRow) : <p className="muted">No past sessions recorded yet.</p>}
      </div>

      <div className="card">
        <h2>School breaks and exams</h2>
        <p className="muted small">Sessions are not scheduled on these days. Your school office can change them.</p>
        <div className="list">
          {HOLS.map(([iso, title, desc]) => (
            <div key={iso} className="srow">
              <DateTile iso={iso} />
              <div className="grow">
                <b>{title}</b>
                <div className="muted small">{desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const TO_MAP = {
  student: [{ k: 'mentor', l: 'Kavita Rao (my trainer)', m: ['mentor'] }],
  parent: [{ k: 'mentor', l: 'Kavita Rao (trainer)', m: ['mentor'] }, { k: 'admin', l: 'School office (Rajiv Menon)', m: ['admin'] }],
  mentor: [
    { k: 'student', l: 'Aadhav Krishnan (student)', m: ['student'] },
    { k: 'parent', l: 'Meera Krishnan (parent of Aadhav)', m: ['parent'] },
    { k: 'students', l: 'All students in Class 7B', m: ['student'], ann: true, n: 12 },
    { k: 'parents', l: 'All parents in Class 7B', m: ['parent'], ann: true, n: 12 },
    { k: 'admin', l: 'School office (Rajiv Menon)', m: ['admin'] },
    { k: 'hq', l: 'Robogenesis HQ', m: ['hq'] }
  ],
  admin: [
    { k: 'mentor', l: 'Kavita Rao (trainer)', m: ['mentor'] },
    { k: 'parent', l: 'Meera Krishnan (parent)', m: ['parent'] },
    { k: 'allparents', l: 'All parents at Greenfield', m: ['parent', 'mentor'], ann: true, n: 412 },
    { k: 'allmentors', l: 'All trainers at Greenfield', m: ['mentor'], ann: true, n: 6 },
    { k: 'hq', l: 'Robogenesis HQ', m: ['hq'] }
  ],
  hq: [
    { k: 'admin', l: 'School admin: Rajiv Menon', m: ['admin'] },
    { k: 'mentor', l: 'Trainer: Kavita Rao', m: ['mentor'] },
    { k: 'all', l: 'All schools (broadcast)', m: ['admin', 'mentor'], ann: true, n: 6 }
  ]
};

const RLAB = { student: 'Student', parent: 'Parent', mentor: 'Trainer', admin: 'School office', hq: 'Robogenesis HQ' };

export function InboxView() {
  const { state, role, roster7B, mutate, composeTarget, setComposeTarget, showToast, confirm } = useLms();
  const [selectedId, setSelectedId] = useState(null);
  const [composing, setComposing] = useState(null);
  const [replyText, setReplyText] = useState('');

  React.useEffect(() => {
    if (composeTarget && role === 'mentor') {
      setComposing({ to: 'parent', subj: `About ${String(composeTarget).split(' ')[0]}`, text: '' });
      setComposeTarget(null);
    }
  }, [composeTarget, role, setComposeTarget]);

  const threads = useMemo(() => {
    return (state?.threads || [])
      .filter(t => t.members.includes(role))
      .sort((a, b) => b.last - a.last);
  }, [state?.threads, role]);

  const activeThread = !composing ? (threads.find(t => t.id === selectedId) || threads[0]) : null;

  React.useEffect(() => {
    if (activeThread && (activeThread.un[role] || 0) > 0) {
      mutate(`/api/lms/threads/${activeThread.id}/read`, { method: 'POST' });
    }
  }, [activeThread?.id, activeThread?.un?.[role]]);

  const whoLabel = t => t.members.filter(x => x !== role).map(x => RLAB[x]).join(', ');
  const opts = TO_MAP[role] || [];

  const draftWithBuddy = () => {
    const avgs = SKILLS.map((_, i) => Math.round(avg(roster7B.map(s => s.sk[i]))));
    const weakIdx = avgs.indexOf(Math.min(...avgs));
    const w = SKILLS[weakIdx] || 'Debugging';
    setComposing(c => ({
      ...c,
      subj: c.subj || 'This week in Class 7B',
      text: `Hello, this week Class 7B practised line-following. The class found ${w} the hardest, so we will begin the next session with a short warm-up on it. Please make sure kits are charged. Draft by RoboBuddy, edit before sending.`
    }));
  };

  const sendNewMessage = async () => {
    const o = opts.find(x => x.k === composing.to);
    if (!composing.subj.trim() || !composing.text.trim()) return showToast('Add a subject and a message');
    const doSend = async () => {
      const res = await mutate('/api/lms/threads', {
        method: 'POST',
        body: {
          title: composing.subj.trim(),
          text: composing.text.trim(),
          kind: o.ann ? 'announce' : 'dm',
          audience: o.l,
          members: o.m
        }
      });
      setComposing(null);
      if (res.threadId) setSelectedId(res.threadId);
      const waMsg = (o.k === 'parents' || o.k === 'allparents')
        ? (consentOn(state?.consents, 'msg') ? 'Sent in the app and by WhatsApp' : 'Sent in the app (this parent turned off WhatsApp)')
        : 'Message sent';
      showToast(waMsg);
    };
    if (o?.k === 'parents' && role === 'mentor') {
      confirm({
        title: 'Send to every parent in Class 7B?',
        body: 'This goes out by app and WhatsApp to all parents who allow it. Messages cannot be recalled.',
        ok: 'Send to all parents'
      }, doSend);
    } else {
      doSend();
    }
  };

  const sendReply = async () => {
    if (!replyText.trim() || !activeThread) return showToast('Write a reply first');
    await mutate(`/api/lms/threads/${activeThread.id}/reply`, {
      method: 'POST',
      body: { text: replyText.trim() }
    }, 'Reply sent');
    setReplyText('');
  };

  const seenCount = t => {
    const o = (TO_MAP[t.author] || []).find(x => x.l === t.aud) || { n: 12 };
    return Math.min(o.n, Math.round(o.n * 0.6) + Object.keys(t.seen || {}).filter(k => k !== t.author).length);
  };

  return (
    <div className="wrap">
      <PageHead
        title="Messages"
        subtitle={role === 'mentor' ? 'Talk to students, parents, the school office and Robogenesis. Announcements reach everyone at once.' : 'Conversations with the people who support the learning.'}
        right={
          <button className="btn pri" onClick={() => setComposing({ to: opts[0]?.k || 'mentor', subj: '', text: '' })}>
            <Icon name="plus" /> New message
          </button>
        }
      />
      <div className="inbox">
        <div className="card thl" style={{ padding: 6 }}>
          {threads.length ? threads.map(t => {
            const lastMsg = t.msgs[t.msgs.length - 1];
            const unr = t.un[role] || 0;
            return (
              <button
                key={t.id}
                className={`thi ${activeThread && activeThread.id === t.id ? 'on' : ''} ${unr ? 'unr' : ''}`}
                onClick={() => { setComposing(null); setSelectedId(t.id); }}
              >
                <div className="inline" style={{ justifyContent: 'space-between' }}>
                  <b>{t.title}</b>
                  <span className="inline" style={{ gap: 6, flex: 'none' }}>
                    {(lastMsg?.ts || t.last) ? <span className="small muted">{formatChatTime(lastMsg?.ts || t.last, lastMsg?.t || '')}</span> : null}
                    {unr > 0 && <span className="nbd">{unr}</span>}
                  </span>
                </div>
                <div className="small muted">{t.kind === 'announce' ? 'Announcement · ' : ''}{whoLabel(t) || 'Only you'}</div>
                <div className="small" style={{ marginTop: 2 }}>
                  {lastMsg ? lastMsg.text.slice(0, 70) + (lastMsg.text.length > 70 ? '…' : '') : ''}
                </div>
              </button>
            );
          }) : <p className="muted small" style={{ padding: 12 }}>No conversations yet.</p>}
        </div>

        <div>
          {composing ? (
            <div className="card stack">
              <div className="card-head">
                <h2>New message</h2>
                <button className="btn sm ghost" onClick={() => setComposing(null)}>Cancel</button>
              </div>
              <div>
                <label className="small muted" htmlFor="cm-to">To</label>
                <select id="cm-to" className="in" value={composing.to} onChange={e => setComposing({ ...composing, to: e.target.value })}>
                  {opts.map(o => <option key={o.k} value={o.k}>{o.l}{o.ann ? ' (announcement)' : ''}</option>)}
                </select>
              </div>
              <div>
                <label className="small muted" htmlFor="cm-s">Subject</label>
                <input type="text" className="in" id="cm-s" placeholder="What is this about?" value={composing.subj} onChange={e => setComposing({ ...composing, subj: e.target.value })} />
              </div>
              <div>
                <label className="small muted" htmlFor="cm-t">Message</label>
                <textarea id="cm-t" placeholder="Write your message" value={composing.text} onChange={e => setComposing({ ...composing, text: e.target.value })} />
              </div>
              <div className="inline">
                <button className="btn pri" onClick={sendNewMessage}>Send</button>
                {role === 'mentor' && <button className="btn" onClick={draftWithBuddy}>Draft class update with RoboBuddy</button>}
              </div>
              {role === 'parent' && <p className="muted small">Staff replies are logged for the school. Please be kind and specific.</p>}
            </div>
          ) : !activeThread ? (
            <div className="card"><p className="muted">Select a conversation or start a new one.</p></div>
          ) : (
            <div className="card stack">
              <div className="card-head">
                <div>
                  <h2>{activeThread.title}</h2>
                  <div className="muted small">
                    {activeThread.members.map(x => RLAB[x]).join(' · ')}
                    {activeThread.kind === 'announce' ? ` · To: ${activeThread.aud}` : ''}
                  </div>
                </div>
                <div className="inline">
                  {activeThread.kind === 'announce' && <Chip kind="acc">Announcement</Chip>}
                  {role === 'parent' && !activeThread.members.includes('admin') && (
                    <button
                      className="btn sm"
                      onClick={() => mutate(`/api/lms/threads/${activeThread.id}/escalate`, { method: 'POST', body: { to: 'admin' } }, 'School office added')}
                    >
                      Escalate to school office
                    </button>
                  )}
                  {(role === 'mentor' || role === 'admin') && !activeThread.members.includes('hq') && activeThread.kind !== 'announce' && (
                    <button
                      className="btn sm"
                      onClick={() => mutate(`/api/lms/threads/${activeThread.id}/escalate`, { method: 'POST', body: { to: 'hq' } }, 'Robogenesis HQ added')}
                    >
                      Add Robogenesis HQ
                    </button>
                  )}
                </div>
              </div>

              {activeThread.kind === 'announce' && activeThread.author === role && (
                <p className="small muted">Seen by {seenCount(activeThread)} of {((TO_MAP[role] || []).find(x => x.l === activeThread.aud) || { n: 12 }).n}</p>
              )}

              <div className="stack thread">
                {activeThread.msgs.map(m => m.role === 'system' ? (
                  <div key={m.id} className="sysmsg">{m.text}</div>
                ) : (
                  <div key={m.id} className={`msg ${m.role === role ? 'me' : ''}`}>
                    <div className="small muted">{m.from} · {formatChatTime(m.ts, m.t)}</div>
                    {m.text}
                  </div>
                ))}
              </div>

              {activeThread.kind !== 'announce' || activeThread.author === role ? (
                <div>
                  <label className="small muted" htmlFor="rp">Reply</label>
                  <textarea id="rp" placeholder="Write a reply" value={replyText} onChange={e => setReplyText(e.target.value)} />
                  <div style={{ marginTop: 8 }}>
                    <button className="btn pri" onClick={sendReply}>Send reply</button>
                  </div>
                </div>
              ) : (
                <div className="inline">
                  <span className="muted small">Replies are off for announcements.</span>
                  <button
                    className="btn sm"
                    onClick={() => setComposing({
                      to: activeThread.author === 'admin' && role === 'parent' ? 'admin' : activeThread.author,
                      subj: `Re: ${activeThread.title}`,
                      text: ''
                    })}
                  >
                    Message the sender
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const TLAB = { student: 'Student', parent: 'Parent', mentor: 'Trainer', admin: 'School office', hq: 'Robogenesis HQ' };

export function TasksView() {
  const { state, role, mutate, showToast } = useLms();
  const canAssign = role === 'admin' || role === 'hq';
  const [tab, setTab] = useState('mine');
  const [title, setTitle] = useState('');
  const [toRole, setToRole] = useState(role === 'hq' ? 'admin' : 'mentor');
  const [due, setDue] = useState('');
  const [prio, setPrio] = useState('Normal');
  const [desc, setDesc] = useState('');

  const activeTab = canAssign ? tab : 'mine';
  const tasks = (state?.tasks || []).filter(t => activeTab === 'mine' ? t.to === role : t.from === role);
  const statusOfTask = t => taskStatus(t, state?.kv || {}, state?.recordings || []);
  const open = tasks.filter(t => statusOfTask(t) !== 'Done').sort((a, b) => a.due.localeCompare(b.due));
  const done = tasks.filter(t => statusOfTask(t) === 'Done');

  const toOptions = role === 'hq' ? [['admin', 'School office'], ['mentor', 'Trainer']] : [['mentor', 'Trainer: Kavita Rao']];

  const renderTask = t => {
    const s = statusOfTask(t);
    const over = s !== 'Done' && t.due < TODAY;
    const isAutoDone = t.auto_rule && s === 'Done';
    return (
      <div key={t.id} className="srow">
        <DateTile iso={t.due} />
        <div className="grow">
          <b>{t.t}</b>
          <div className="muted small">{t.d}</div>
          <div className="small muted" style={{ marginTop: 2 }}>
            {activeTab === 'mine' ? `From ${TLAB[t.from]}` : `To ${TLAB[t.to]}`}
            {t.autoNote && activeTab === 'mine' ? ` · ${t.autoNote}` : ''}
          </div>
        </div>
        <div className="inline">
          {t.prio === 'High' && <Chip kind="bad">High</Chip>}
          {over && <Chip kind="bad">Overdue</Chip>}
          <Chip kind={s === 'Done' ? 'good' : s === 'Open' ? 'warn' : 'info'}>{s}</Chip>
        </div>
        {activeTab === 'mine' && !isAutoDone && (
          <div className="rowact">
            {s === 'Open' && (
              <button className="btn sm" onClick={() => mutate(`/api/lms/tasks/${t.id}`, { method: 'PATCH', body: { status: 'In progress' } }, 'Updated')}>
                Start
              </button>
            )}
            {s !== 'Done' ? (
              <button className="btn sm pri" onClick={() => mutate(`/api/lms/tasks/${t.id}`, { method: 'PATCH', body: { status: 'Done' } }, 'Marked done. The assigner is told.')}>
                Mark done
              </button>
            ) : (
              <button className="btn sm ghost" onClick={() => mutate(`/api/lms/tasks/${t.id}`, { method: 'PATCH', body: { status: 'Open' } }, 'Updated')}>
                Reopen
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="wrap">
      <PageHead
        title="Tasks"
        subtitle={canAssign ? 'Work given to you, and work you have given to others.' : 'Work your school office and Robogenesis have asked you to do.'}
        right={canAssign ? (
          <div className="seg">
            <button className={activeTab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>Assigned to me</button>
            <button className={activeTab === 'given' ? 'on' : ''} onClick={() => setTab('given')}>Assigned by me</button>
          </div>
        ) : (
          <Chip kind={open.length ? 'warn' : 'good'}>{open.length} open</Chip>
        )}
      />

      {canAssign && activeTab === 'given' && (
        <div className="card stack">
          <h2>Assign a task</h2>
          <div className="fgrid">
            <div><label htmlFor="tk-t">Task</label><input type="text" className="in" id="tk-t" placeholder="Collect signed consent forms" value={title} onChange={e => setTitle(e.target.value)} /></div>
            <div><label htmlFor="tk-a">Assign to</label><select id="tk-a" className="in" value={toRole} onChange={e => setToRole(e.target.value)}>{toOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
            <div><label htmlFor="tk-d">Due</label><input type="date" className="in" id="tk-d" min={TODAY} value={due} onChange={e => setDue(e.target.value)} /></div>
            <div><label htmlFor="tk-p">Priority</label><select id="tk-p" className="in" value={prio} onChange={e => setPrio(e.target.value)}><option>Normal</option><option>High</option></select></div>
          </div>
          <div><label className="small muted" htmlFor="tk-x">Details</label><textarea id="tk-x" placeholder="What needs to happen?" value={desc} onChange={e => setDesc(e.target.value)} /></div>
          <div>
            <button
              className="btn pri"
              onClick={async () => {
                if (!title.trim() || !due) return showToast('Add a task and a due date');
                await mutate('/api/lms/tasks', { method: 'POST', body: { title: title.trim(), description: desc.trim(), to: toRole, due, priority: prio } }, 'Task assigned');
                setTitle(''); setDue(''); setDesc('');
              }}
            >
              Assign task
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <h2>{activeTab === 'mine' ? 'To do' : 'Open'}</h2>
        {open.length ? open.map(renderTask) : <p className="muted">Nothing open. Nice work.</p>}
      </div>

      {done.length > 0 && (
        <div className="card">
          <h2>Done</h2>
          {done.map(renderTask)}
        </div>
      )}
    </div>
  );
}

export function ReportsView() {
  const { state, user, role, roster7B, recordScope, setRecordScope, mutate, copyText } = useLms();
  const [selectedKey, setSelectedKey] = useState(null);

  const lv = state?.schoolSettings?.levelLabel || 'Grade';
  const classes = state?.classes || [];
  const students = state?.students || [];
  const schools = state?.schools || [];
  const staff = state?.staff || [];
  const kits = state?.kits || [];
  const recs = state?.recordings || [];
  const tickets = state?.tickets || [];
  const audit = state?.audit || [];
  const watch = state?.watch || {};
  const stock = state?.kv?.stock ?? 0;
  const repSched = state?.kv?.repSched || {};
  const consents = state?.consents || [];

  const activeStudentsAll = students.filter(s => s.status !== 'Left');
  const getClassRoster = c => activeStudentsAll.filter(s => s.class_code === c.code);
  const adminRows = classes.map(c => {
    const r = getClassRoster(c);
    const comp = r.length ? Math.round(avg(r.map(s => s.progress))) : (c.comp_pct || 0);
    const att = r.length ? Math.round(avg(r.map(attRate))) : (c.att_pct || 0);
    const risk = r.filter(s => statusOf(s, consents).k === 'bad').length;
    return { ...c, st: r.length, comp, att, risk };
  });

  const inScope = c => (!recordScope.g || c.grade === Number(recordScope.g)) && (!recordScope.s || (recordScope.s === '-' ? !c.section : c.section === recordScope.s));
  const scopedRows = adminRows.filter(inScope);
  const scopedStu = activeStudentsAll.filter(x => {
    const c = classes.find(y => y.code === x.class_code);
    return (!c && !recordScope.g && !recordScope.s) || (c && inScope(c));
  });

  const skillPool = scopedStu.length ? scopedStu : roster7B;
  const classSkill = i => (skillPool.length ? Math.round(avg(skillPool.map(s => (s.sk && s.sk[i]) || 0))) : 0);
  const flagged = x => x.status === 'Active' && !x.new && (attRate(x) < 80 || x.last_active_days >= 9 || x.progress < 40 || statusOf(x, consents).k !== 'good');
  const whyFlag = x => statusOf(x, consents).why !== 'No flags' ? statusOf(x, consents).why : attRate(x) < 80 ? `Attendance ${attRate(x)}%` : x.last_active_days >= 9 ? `${x.last_active_days} days inactive` : `Completion ${x.progress}%`;

  const schoolStats = schools.map(s => {
    const schStu = activeStudentsAll.filter(st => st.school_name === s.name || (!st.school_name && schools.length === 1));
    const schCls = classes.filter(c => c.school_name === s.name || (!c.school_name && schools.length === 1));
    const stuCount = schStu.length || s.students_count || 0;
    const trainers = [...new Set([
      ...(s.lead_mentor ? [s.lead_mentor] : []),
      ...schCls.map(c => c.mentor_name).filter(n => n && n !== 'Unassigned'),
      ...staff.filter(st => (st.school_name === s.name || !st.school_name) && /trainer/i.test(st.role || '')).map(st => st.name)
    ])];
    const gradesList = [...new Set(schCls.map(c => c.grade))].sort((a, b) => a - b);
    const gradesLabel = gradesList.length === 0 ? '—' : gradesList.length === 1 ? `Grade ${gradesList[0]}` : `Grades ${gradesList[0]}–${gradesList[gradesList.length - 1]}`;
    const secCount = schCls.length;
    const avgPerSec = secCount ? Math.round(stuCount / secCount) : '—';
    return {
      ...s,
      stuCount,
      trainerLabel: trainers.join(', ') || 'Unassigned',
      gradesLabel,
      secCount,
      avgPerSec
    };
  });

  const defs = role === 'hq' ? {
    schools: {
      t: 'Partner schools',
      d: 'Students, activity and completion across all partner schools.',
      cols: ['School', 'City', 'Students', 'Active %', 'Completion %', 'Trainer'],
      rows: schoolStats.map(s => [s.name, s.city || '—', s.stuCount, s.active_pct, s.completion_pct, s.trainerLabel])
    },
    lowact: {
      t: 'Schools below 65% activity',
      d: 'Partner schools needing a trainer check-in or follow-up.',
      cols: ['School', 'City', 'Active %', 'Trainer'],
      rows: schoolStats.filter(s => s.active_pct < 65).map(s => [s.name, s.city || '—', s.active_pct, s.trainerLabel])
    },
    support: {
      t: 'Support tickets',
      d: 'Everything raised by schools, trainers and families.',
      cols: ['Ticket', 'From', 'School', 'Type', 'Subject', 'Status'],
      rows: tickets.map(t => [t.id, t.from, t.sch, t.kind, t.subj, t.st])
    },
    stock: {
      t: 'Kit stock',
      d: 'Kits issued across students and spare kits in storerooms.',
      cols: ['Measure', 'Count'],
      rows: [['Issued', kits.filter(k => k.st === 'Issued').length], ['Damaged', kits.filter(k => k.st === 'Damaged').length], ['Returned', kits.filter(k => k.st === 'Returned').length], ['Spare in storeroom', stock]]
    },
    audit: {
      t: 'Audit log',
      d: 'Recent platform activity across schools, newest first.',
      cols: ['Time', 'Who', 'What'],
      rows: audit.map(a => [formatClockTime(a.ts, a.t), a.actor, a.text])
    },
    structure: {
      t: 'School structure',
      d: 'Configured grades, sections and student distribution per school.',
      cols: ['School', 'Grades', 'Sections', 'Students', 'Avg per section'],
      rows: schoolStats.map(s => [s.name, s.gradesLabel, s.secCount, s.stuCount, s.avgPerSec])
    },
    recs: {
      t: 'Recording usage',
      d: 'How many active students finished each class recording.',
      cols: ['Session', 'Title', 'Length (min)', 'Finished', 'Visible'],
      rows: recs.map(r => [r.sess, r.title, r.dur, `${activeStudentsAll.filter(s => spct(r, s.name, watch) >= 90).length} of ${activeStudentsAll.length}`, r.pub ? 'Yes' : 'No'])
    }
  } : {
    sections: { t: 'Grade and section summary', d: 'Seats, students and results for every section.', cols: [lv, 'Section', 'Trainer', 'Students', 'Seats free', 'Attendance %', 'Completion %', 'At risk'], rows: scopedRows.map(c => [c.grade, c.section || 'None', c.mentor_name, c.st, c.capacity - c.st, c.att, c.comp, c.risk]) },
    att: { t: 'Attendance by class', d: 'Share of sessions attended in the last 8 sessions.', cols: ['Class', 'Trainer', 'Students', 'Attendance %'], rows: scopedRows.map(r => [r.code, r.mentor_name, r.st, r.att]) },
    prog: { t: 'Course completion by class', d: 'Average course completion for each class.', cols: ['Class', 'Trainer', 'Students', 'Completion %'], rows: scopedRows.map(r => [r.code, r.mentor_name, r.st, r.comp]) },
    risk: { t: 'Students needing attention', d: 'Flags use simple rules you can explain to parents.', cols: ['Student', 'Class', 'Roll', 'Why flagged', 'Attendance %', 'Completion %'], rows: scopedStu.filter(flagged).map(x => [x.name, classes.find(c => c.code === x.class_code) ? clsShort(classes.find(c => c.code === x.class_code), lv) : (x.class_code || '—'), x.roll, whyFlag(x), attRate(x), x.progress]) },
    skills: { t: 'Skill averages', d: 'Average student proficiency across core robotics skills.', cols: ['Skill', 'Class average %'], rows: skillPool.length ? SKILLS.map((s, i) => [s, classSkill(i)]) : [] },
    kits: { t: 'Kit register', d: 'Every robotics kit issued and its current condition.', cols: ['Student', 'Kit ID', 'Status', 'Note'], rows: kits.map(k => [k.n, k.id, k.st, k.note || '—']) },
    people: { t: 'Enrolment and consent', d: 'Who is active and who is waiting for parent consent.', cols: ['Admission no.', 'Student', 'Class', 'Roll', 'Status'], rows: scopedStu.map(x => [x.admission_no, x.name, classes.find(c => c.code === x.class_code) ? clsShort(classes.find(c => c.code === x.class_code), lv) : (x.class_code || '—'), x.roll, x.status]) },
    recs: { t: 'Recording usage', d: 'How many students finished each class recording.', cols: ['Session', 'Title', 'Length (min)', 'Finished', 'Visible'], rows: recs.map(r => [r.sess, r.title, r.dur, `${activeStudentsAll.filter(s => spct(r, s.name, watch) >= 90).length} of ${activeStudentsAll.length}`, r.pub ? 'Yes' : 'No']) }
  };

  const keys = Object.keys(defs);
  const sel = selectedKey && defs[selectedKey] ? selectedKey : keys[0];
  const d = defs[sel];
  const schedKey = role + sel;
  const gradesList = [...new Set(classes.map(c => c.grade))].sort((a, b) => a - b);
  const secOfG = classes.filter(c => c.grade === Number(recordScope.g));

  return (
    <div className="wrap">
      <PageHead
        title="Reports"
        subtitle="Ready-made MIS reports. Copy as CSV for your own sheet, or have one emailed every Monday."
        right={repSched[schedKey] ? <Chip kind="good">Emailed weekly</Chip> : null}
      />

      {role === 'admin' && (
        <div className="card inline" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span className="small muted">Show</span>
          <select className="in" style={{ width: 'auto' }} value={recordScope.g} onChange={e => setRecordScope({ g: e.target.value, s: '' })}>
            <option value="">All grades</option>
            {gradesList.map(g => <option key={g} value={g}>{lv} {g}</option>)}
          </select>
          <select className="in" style={{ width: 'auto' }} disabled={!recordScope.g} value={recordScope.s} onChange={e => setRecordScope({ ...recordScope, s: e.target.value })}>
            {!recordScope.g ? <option value="">All sections</option> : secOfG.length === 1 && !secOfG[0].section ? <option value="-">No sections</option> : (
              <>
                <option value="">All sections</option>
                {secOfG.map(c => <option key={c.code} value={c.section}>Section {c.section}</option>)}
              </>
            )}
          </select>
          {(recordScope.g || recordScope.s) && (
            <button className="btn sm ghost" onClick={() => setRecordScope({ g: '', s: '' })}>Show whole school</button>
          )}
        </div>
      )}

      <div className="rep-grid">
        <div className="card rep-menu">
          {keys.map(k => (
            <button
              key={k}
              type="button"
              className={`rep-it ${k === sel ? 'on' : ''}`}
              onClick={() => setSelectedKey(k)}
            >
              <Icon name="file" />
              <span>{defs[k].t}</span>
            </button>
          ))}
        </div>

        <div className="card stack">
          <div className="card-head">
            <div>
              <h2>{d.t}</h2>
              <p className="muted small">{d.d}</p>
            </div>
            <div className="rowact">
              <button
                className="btn"
                onClick={() => {
                  const q = v => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
                  copyText([d.cols, ...d.rows].map(r => r.map(q).join(',')).join('\n'), d.t);
                }}
              >
                Copy CSV
              </button>
              <button
                className="btn"
                onClick={() => mutate('/api/lms/reports/schedule', { method: 'POST', body: { key: schedKey } }, r => r.active ? `Scheduled: every Monday 8:00 to ${user.email}` : 'Weekly email stopped')}
              >
                {repSched[schedKey] ? 'Stop weekly email' : 'Email me weekly'}
              </button>
            </div>
          </div>

          {d.rows.length > 0 ? (
            <DataTable
              columns={d.cols.map(c => ({ label: c }))}
              rows={d.rows.map((row, idx) => ({
                key: idx,
                cells: row.map((v, j) => ({ text: String(v), isTitle: j === 0 }))
              }))}
            />
          ) : (
            <p className="muted">No rows for this report right now.</p>
          )}
        </div>
      </div>
    </div>
  );
}
