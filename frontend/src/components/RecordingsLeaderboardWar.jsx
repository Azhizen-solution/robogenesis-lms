import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLms } from '../context/LmsContext';
import { Icon } from '../utils/icons';
import { Chip, KpiCard, PageHead, SparkLine } from './Charts';
import { DataTable } from './DataTable';
import {
  TODAY, ME_NAME, MENTOR_NAME, VQ_OPTIONS, dlabel, hms, ord, initials, first, avg,
  consentOn, studentWatchPct, studentWatchState, spct, daysTo, clsName, countdownParts, formatChatTime
} from '../utils/helpers';
import { CartoonAvatar } from '../utils/cartoonAvatars';
import { computeCfStats, CF_TIERS, CONTEST_PROBLEMS } from '../utils/codeforces';

const DEMO_SPEED_MUL = 20;

export function RecordingsView() {
  const { user, state, role, roster7B, updatePrefs, mutate, showToast, pendingRecId, setPendingRecId } = useLms();
  const [filter, setFilter] = useState('All');
  const [activeRecId, setActiveRecId] = useState(null);
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [cc, setCc] = useState(true);
  const [searchQ, setSearchQ] = useState('');
  const [noteText, setNoteText] = useState('');
  const [askText, setAskText] = useState('');
  const pubFileRef = useRef(null);

  // Mentor upload form
  const [pubSess, setPubSess] = useState('');
  const [pubTitle, setPubTitle] = useState('');
  const [pubDur, setPubDur] = useState('45');
  const [pubUrl, setPubUrl] = useState('');
  const [pubFile, setPubFile] = useState(null);
  const [pubRes, setPubRes] = useState('');
  const [pubChapters, setPubChapters] = useState('');

  const recs = state?.recordings || [];
  const sessions = state?.sessions || [];
  const watch = state?.watch || {};
  const vnotes = state?.vnotes || {};
  const offline = state?.kv?.offline || {};

  const activeRec = recs.find(r => r.id === activeRecId) || null;
  const posRef = useRef(pos);
  posRef.current = pos;
  const lastSavedSecRef = useRef(-1);

  const saveProgress = async (recId, p) => {
    if (role !== 'student' || !recId) return;
    try {
      const res = await mutate(`/api/lms/recordings/${recId}/progress`, { method: 'POST', body: { pos: p } });
      if (res?.awarded) showToast(`Recording complete: +${res.awarded} XP`);
    } catch (_) {}
  };

  useEffect(() => {
    if (pendingRecId && recs.length) {
      const match = recs.find(r => r.id === pendingRecId);
      if (match) {
        setPlaying(false);
        setActiveRecId(match.id);
        const w = watch[match.id];
        const startPos = w && !w.done && role === 'student' ? w.pos : 0;
        posRef.current = startPos;
        lastSavedSecRef.current = -1;
        setPos(startPos);
        setSearchQ('');
      }
      setPendingRecId(null);
    }
  }, [pendingRecId, recs, watch, role, setPendingRecId]);

  useEffect(() => {
    if (!playing || !activeRec) return;
    const totalSec = activeRec.dur * 60;
    const tid = setInterval(() => {
      const next = Math.min(totalSec, posRef.current + 0.25 * DEMO_SPEED_MUL * speed);
      posRef.current = next;
      setPos(next);
      if (next >= totalSec) {
        setPlaying(false);
        saveProgress(activeRec.id, next);
      } else {
        const sec = Math.floor(next);
        if (sec % 5 === 0 && sec !== lastSavedSecRef.current) {
          lastSavedSecRef.current = sec;
          saveProgress(activeRec.id, next);
        }
      }
    }, 250);
    return () => clearInterval(tid);
  }, [playing, activeRec?.id, speed]);

  const openPlayer = r => {
    setPlaying(false);
    setActiveRecId(r.id);
    const w = watch[r.id];
    setPos(w && !w.done && role === 'student' ? w.pos : 0);
    setSearchQ('');
  };

  const closePlayer = () => {
    setPlaying(false);
    if (activeRec) saveProgress(activeRec.id, posRef.current);
    setActiveRecId(null);
  };

  const chIdx = (r, p) => {
    let k = 0;
    r.ch.forEach((c, i) => { if (p >= c[0] * 60) k = i; });
    return k;
  };

  const vq = user?.videoQuality || 'Data saver (360p)';
  const mbPer = (VQ_OPTIONS.find(v => v[0] === vq) || VQ_OPTIONS[0])[1];

  const renderPlayer = () => {
    if (!activeRec) return null;
    const ro = role !== 'student';
    const notes = (vnotes[activeRec.id] || []).slice().sort((a, b) => a.at - b.at);
    const ci = chIdx(activeRec, pos);
    const chapter = activeRec.ch[ci] || [0, 'Session', ''];
    const searchHits = searchQ.trim().length >= 2
      ? activeRec.ch.filter(c => (c[1] + ' ' + c[2]).toLowerCase().includes(searchQ.trim().toLowerCase()))
      : [];

    return (
      <div className="card stack">
        <div className="card-head">
          <div>
            <h2>Session {activeRec.sess}: {activeRec.title}</h2>
            <div className="muted small">{dlabel(activeRec.date)} · {activeRec.dur} min · Class 7B · {MENTOR_NAME}</div>
          </div>
          <button className="btn sm" onClick={closePlayer}>Close player</button>
        </div>

        <div className="vwrap">
          <div>
            <div className="vscr">
              <svg viewBox="0 0 640 220" aria-hidden="true">
                <path d="M0 170 H640" stroke="#1E3345" strokeWidth="22" />
                <path d="M0 170 H640" stroke="#00B4D8" strokeWidth="3" strokeDasharray="2 12" />
                <g transform={`translate(${(pos * 4) % 520},0)`}>
                  <rect x="40" y="144" width="40" height="26" rx="7" fill="#00B4D8" />
                  <circle cx="54" cy="157" r="3.5" fill="#0B1620" />
                  <circle cx="68" cy="157" r="3.5" fill="#0B1620" />
                  <circle cx="50" cy="174" r="6" fill="#fff" />
                  <circle cx="72" cy="174" r="6" fill="#fff" />
                </g>
              </svg>
              <div className="vcap">
                <div className="small" style={{ color: '#9FB2C3' }}>Session {activeRec.sess} · Part {ci + 1} of {activeRec.ch.length}</div>
                <b style={{ fontSize: 22 }}>{chapter[1]}</b>
                <div style={{ color: '#DCE6EF', fontSize: 15, marginTop: 4 }}>{cc ? chapter[2] : ''}</div>
              </div>
              {!playing && (
                <button className="vbig" aria-label="Play" onClick={() => { if (pos >= activeRec.dur * 60 - 1) setPos(0); setPlaying(true); }}>
                  <Icon name="play" />
                </button>
              )}
            </div>

            <div className="vctl">
              <button className="btn sm pri" onClick={() => {
                if (playing) { setPlaying(false); saveProgress(activeRec.id, pos); }
                else { if (pos >= activeRec.dur * 60 - 1) setPos(0); setPlaying(true); }
              }}>
                <Icon name={playing ? 'pause' : 'play'} /> {playing ? 'Pause' : 'Play'}
              </button>
              <button className="btn sm" aria-label="Back 10 seconds" onClick={() => setPos(p => Math.max(0, p - 10 * DEMO_SPEED_MUL / 4))}>−10 s</button>
              <button className="btn sm" aria-label="Forward 10 seconds" onClick={() => setPos(p => Math.min(activeRec.dur * 60, p + 10 * DEMO_SPEED_MUL / 4))}>+10 s</button>
              <input
                type="range"
                min={0}
                max={activeRec.dur * 60}
                step={1}
                value={Math.floor(pos)}
                aria-label="Seek"
                style={{ flex: 1, minWidth: 120 }}
                onChange={e => { const val = Number(e.target.value); setPos(val); saveProgress(activeRec.id, val); }}
              />
              <span className="mono small">{hms(pos)} / {hms(activeRec.dur * 60)}</span>
              <select className="in" style={{ width: 'auto' }} value={speed} onChange={e => setSpeed(Number(e.target.value))} aria-label="Speed">
                {[0.75, 1, 1.25, 1.5, 2].map(x => <option key={x} value={x}>{x}×</option>)}
              </select>
              <button className={`btn sm ${cc ? 'on' : ''}`} onClick={() => setCc(c => !c)}>Captions</button>
            </div>
            <p className="muted small">
              Demo mode: this recording plays {DEMO_SPEED_MUL}× faster than real time.{' '}
              {ro ? `You are watching as ${role === 'parent' ? 'a parent' : 'staff'}, so progress is not recorded.` : 'Progress is saved so you can resume later. Finish 90% to earn 20 XP.'}
            </p>
          </div>

          <div>
            <h3>In this video</h3>
            <div className="stack" style={{ gap: 2, marginTop: 6 }}>
              {activeRec.ch.map((c, idx) => (
                <button
                  key={idx}
                  className={`vch ${idx === ci ? 'on' : ''}`}
                  onClick={() => { setPos(c[0] * 60); setPlaying(true); }}
                >
                  <span className="mono small">{hms(c[0] * 60)}</span>
                  <span>{c[1]}</span>
                </button>
              ))}
            </div>
            <div style={{ marginTop: 12 }}>
              <label className="small muted" htmlFor="vq-search">Search this video</label>
              <input type="text" className="in" id="vq-search" placeholder="e.g. threshold" value={searchQ} onChange={e => setSearchQ(e.target.value)} />
              <div className="stack small" style={{ marginTop: 6, gap: 2 }}>
                {searchQ.trim().length >= 2 && (searchHits.length ? searchHits.map((c, idx) => (
                  <button key={idx} className="vch" onClick={() => { setPos(c[0] * 60); setPlaying(true); }}>
                    <span className="mono small">{hms(c[0] * 60)}</span>
                    <span>{c[1]}</span>
                  </button>
                )) : <span className="muted">No match.</span>)}
              </div>
            </div>
          </div>
        </div>

        <div className="grid g2">
          <div>
            <h3>Resources</h3>
            <div className="list" style={{ marginTop: 4 }}>
              {activeRec.res.length ? activeRec.res.map(f => (
                <div key={f} className="row">
                  <span><Icon name="file" /> {f}</span>
                  <button className="btn sm" onClick={() => showToast(`${f} opens here in the live product`)}>Open</button>
                </div>
              )) : <p className="muted small">No files attached.</p>}
            </div>
          </div>

          {ro ? (
            <div>
              <h3>Summary</h3>
              <ul className="small" style={{ margin: '6px 0 0 18px' }}>
                {activeRec.ch.map((c, i) => <li key={i}>{c[1]}</li>)}
              </ul>
            </div>
          ) : (
            <div className="stack">
              <h3>My notes</h3>
              {notes.length ? notes.map(n => (
                <div key={n.id} className="row" style={{ padding: '6px 0' }}>
                  <button className="linkbtn mono small" onClick={() => { setPos(n.at); setPlaying(true); }}>{hms(n.at)}</button>
                  <span style={{ flex: 1, marginLeft: 10 }}>{n.text}</span>
                </div>
              )) : <p className="muted small">Pause and add a note. It saves with the time.</p>}
              <div className="inline">
                <input type="text" className="in" style={{ flex: 1 }} placeholder="Note at the current time" value={noteText} onChange={e => setNoteText(e.target.value)} />
                <button
                  className="btn"
                  onClick={async () => {
                    if (!noteText.trim()) return showToast('Write a note first');
                    await mutate(`/api/lms/recordings/${activeRec.id}/notes`, { method: 'POST', body: { at: Math.floor(pos), text: noteText } }, `Note saved at ${hms(pos)}`);
                    setNoteText('');
                  }}
                >
                  Save note
                </button>
              </div>
              <h3 style={{ marginTop: 8 }}>Stuck on something?</h3>
              <div className="inline">
                <input type="text" className="in" style={{ flex: 1 }} placeholder="Ask Kavita about this moment" value={askText} onChange={e => setAskText(e.target.value)} />
                <button
                  className="btn"
                  onClick={async () => {
                    if (!askText.trim()) return showToast('Write your question first');
                    await mutate(`/api/lms/recordings/${activeRec.id}/ask`, { method: 'POST', body: { timeLabel: hms(pos), question: askText } }, 'Sent to Kavita Rao');
                    setAskText('');
                  }}
                >
                  Ask trainer
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (role === 'admin') {
    const pub = recs.filter(r => r.pub).length;
    const avgComp = recs.length ? Math.round(avg(recs.map(r => avg(roster7B.map(s => spct(r, s.name, watch) >= 90 ? 100 : 0))))) : 0;
    const gb = Math.round(recs.reduce((a, r) => a + r.dur, 0) * 0.013 * 10) / 10;
    return (
      <div className="wrap">
        <PageHead title="Recordings" subtitle="Every class recording at your school, with who has watched it." />
        <div className="grid g3">
          <KpiCard value={pub} label="Published" iconName="play" />
          <KpiCard value={`${avgComp}%`} label="Average completion" iconName="check" />
          <KpiCard value={`${gb} GB`} label="Storage used" iconName="box" />
        </div>
        <div className="card">
          <DataTable
            columns={[{ label: 'Session' }, { label: 'Title' }, { label: 'Date' }, { label: 'Length' }, { label: 'Finished' }, { label: 'Visible' }]}
            rows={recs.map(r => ({
              key: r.id,
              cells: [
                { text: String(r.sess) },
                { text: r.title, isTitle: true, node: <b>{r.title}</b> },
                { text: dlabel(r.date) },
                { text: `${r.dur} min` },
                { text: `${roster7B.filter(s => spct(r, s.name, watch) >= 90).length} of 12` },
                { text: r.pub ? 'Yes' : 'Hidden', node: r.pub ? <Chip kind="good">Yes</Chip> : <Chip>Hidden</Chip> }
              ]
            }))}
          />
        </div>
        <div className="card">
          <h3>How recordings are handled</h3>
          <p className="small muted" style={{ marginTop: 6 }}>
            Recordings contain the shared screen and the trainer’s voice only. Student faces and voices are not recorded. They are visible only to the class, their parents and school staff, and are deleted after 12 months.
          </p>
        </div>
      </div>
    );
  }

  if (role === 'mentor') {
    const recSessions = new Set(recs.map(r => r.sess));
    const pend = sessions.filter(s => s.d <= TODAY && !s.x && !recSessions.has(s.n));
    const done = recs.filter(r => r.pub);
    const avgc = done.length ? Math.round(avg(done.map(r => avg(roster7B.map(s => spct(r, s.name, watch) >= 90 ? 100 : 0))))) : 0;
    const selectedSessNo = pubSess || (pend[0]?.n ? String(pend[0].n) : '');

    const publishRec = async () => {
      if (!selectedSessNo) return showToast('Choose a session');
      const fd = new FormData();
      fd.append('sessionNo', selectedSessNo);
      fd.append('title', pubTitle);
      fd.append('durationMin', pubDur);
      fd.append('url', pubUrl);
      fd.append('resources', pubRes);
      fd.append('chapters', pubChapters);
      if (pubFile) fd.append('file', pubFile);
      await mutate('/api/lms/recordings', { method: 'POST', body: fd }, 'Published. Students and parents are notified.');
      setPubTitle(''); setPubUrl(''); setPubFile(null); setPubRes(''); setPubChapters('');
      if (pubFileRef.current) pubFileRef.current.value = '';
    };

    return (
      <div className="wrap">
        <PageHead
          title="Recordings"
          subtitle="Publish each class recording so absent students can catch up. Parents can watch too."
          right={<Chip kind={pend.length ? 'warn' : 'good'}>{pend.length} need a recording</Chip>}
        />
        <div className="grid g4">
          <KpiCard value={done.length} label="Published" iconName="play" />
          <KpiCard value={`${avgc}%`} label="Average completion" detail="Students who finished" iconName="check" />
          <KpiCard value={`${Math.round(recs.reduce((a, r) => a + r.dur, 0) * 0.013 * 10) / 10} GB`} label="Storage used" detail="Kept for 12 months" iconName="box" />
          <KpiCard value={pend.length} label="Waiting" detail={pend.length ? `Session ${pend.map(s => s.n).join(', ')}` : ''} iconName="alert" />
        </div>

        {renderPlayer()}

        <div className="card stack">
          <h2>Publish a recording</h2>
          <p className="muted small">After class, add the recording from your meeting tool. Add chapters so students can jump to the part they need.</p>
          <div className="fgrid">
            <div>
              <label htmlFor="rc-s">Session</label>
              <select id="rc-s" className="in" value={selectedSessNo} onChange={e => setPubSess(e.target.value)}>
                {pend.length ? pend.map(s => <option key={s.n} value={s.n}>Session {s.n}: {s.topic}</option>) : <option value="">All sessions have recordings</option>}
              </select>
            </div>
            <div><label htmlFor="rc-t">Title</label><input type="text" className="in" id="rc-t" placeholder="Line-follower lab" value={pubTitle} onChange={e => setPubTitle(e.target.value)} /></div>
            <div><label htmlFor="rc-m">Length (minutes)</label><input type="number" className="in" id="rc-m" min={5} max={180} value={pubDur} onChange={e => setPubDur(e.target.value)} /></div>
          </div>
          <div className="fgrid">
            <div><label htmlFor="rc-u">Link (Zoom, Meet or Drive)</label><input type="text" className="in" id="rc-u" placeholder="https://" value={pubUrl} onChange={e => setPubUrl(e.target.value)} /></div>
            <div><label htmlFor="rc-f">Or upload a file</label><input ref={pubFileRef} type="file" className="in" id="rc-f" accept="video/*" onChange={e => setPubFile(e.target.files[0] || null)} /></div>
            <div><label htmlFor="rc-r">Resources (comma separated)</label><input type="text" className="in" id="rc-r" placeholder="Worksheet.pdf, Code.ino" value={pubRes} onChange={e => setPubRes(e.target.value)} /></div>
          </div>
          <div>
            <label className="small muted" htmlFor="rc-c">Chapters, one per line (minute:second then title)</label>
            <textarea id="rc-c" placeholder={'0:00 Recap\n5:30 Line follower demo\n24:00 Practice time'} value={pubChapters} onChange={e => setPubChapters(e.target.value)} />
          </div>
          <div className="inline">
            <button className="btn pri" disabled={!pend.length} onClick={publishRec}>Publish to Class 7B</button>
            <span className="muted small">Students and parents are notified.</span>
          </div>
        </div>

        <div className="card">
          <h2>Library</h2>
          <div className="stack">
            {recs.map(r => (
              <details key={r.id} className="card" style={{ boxShadow: 'none' }}>
                <summary style={{ cursor: 'pointer', listStyle: 'none' }}>
                  <div className="card-head">
                    <div>
                      <b>Session {r.sess}: {r.title}</b>
                      <div className="muted small">{dlabel(r.date)} · {r.dur} min · {r.ch.length} chapters</div>
                    </div>
                    <div className="inline">
                      {r.pub ? <Chip kind="good">Visible</Chip> : <Chip>Hidden</Chip>}
                      <Chip kind="info">{roster7B.filter(s => spct(r, s.name, watch) >= 90).length} of 12 finished</Chip>
                    </div>
                  </div>
                </summary>
                <div className="inline" style={{ margin: '8px 0' }}>
                  <button className="btn sm" onClick={() => openPlayer(r)}>Preview</button>
                  <button className="btn sm" onClick={() => mutate(`/api/lms/recordings/${r.id}/visibility`, { method: 'PATCH' }, r.pub ? 'Hidden from students' : 'Visible to students')}>
                    {r.pub ? 'Hide from students' : 'Show to students'}
                  </button>
                  <button className="btn sm ghost" onClick={() => { if (activeRecId === r.id) closePlayer(); mutate(`/api/lms/recordings/${r.id}`, { method: 'DELETE' }, 'Recording deleted'); }}>
                    Delete
                  </button>
                </div>
                <div className="t-wrap">
                  <table className="t">
                    <thead><tr><th>Student</th><th>Watched</th></tr></thead>
                    <tbody>
                      {roster7B.map(s => {
                        const p = spct(r, s.name, watch);
                        return (
                          <tr key={s.admission_no}>
                            <td>{s.name}</td>
                            <td style={{ minWidth: 160 }}>
                              <div className={`bar ${p >= 90 ? 'good' : ''}`}><i style={{ width: `${p}%` }} /></div>
                              <span className="small muted">{p}%</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </details>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Student & Parent
  const visibleRecs = recs.filter(r => r.pub);
  const filteredRecs = visibleRecs.filter(x => {
    const st = studentWatchState(x, watch);
    return filter === 'All' || (filter === 'To watch' ? st !== 'Completed' : st === 'Completed');
  });
  const doneCount = visibleRecs.filter(r => studentWatchState(r, watch) === 'Completed').length;

  return (
    <div className="wrap">
      <PageHead
        title="Recordings"
        subtitle={role === 'parent' ? 'Class recordings Aadhav can use to catch up. You can watch them too.' : 'Missed a class or want to see it again? Watch here, at your own speed.'}
        right={
          <div className="seg">
            {['All', 'To watch', 'Completed'].map(x => (
              <button key={x} className={filter === x ? 'on' : ''} onClick={() => setFilter(x)}>{x}</button>
            ))}
          </div>
        }
      />

      {renderPlayer()}

      <div className="grid g3">
        {filteredRecs.length ? filteredRecs.map(x => {
          const st = studentWatchState(x, watch);
          const p = studentWatchPct(x, watch);
          return (
            <div key={x.id} className="card vcard">
              <div className="vthumb">
                <span className="chip acc">Session {x.sess}</span>
                <span className="vdur">{x.dur} min</span>
              </div>
              <b>{x.title}</b>
              <div className="muted small">{dlabel(x.date)}</div>
              <div className={`bar ${st === 'Completed' ? 'good' : ''}`} style={{ margin: '8px 0 6px' }}><i style={{ width: `${p}%` }} /></div>
              <div className="inline" style={{ justifyContent: 'space-between' }}>
                <Chip kind={st === 'Completed' ? 'good' : st === 'New' ? 'acc' : 'info'}>{st}</Chip>
                <button className={`btn sm ${st === 'New' ? 'pri' : ''}`} onClick={() => openPlayer(x)}>
                  {st === 'Completed' ? 'Watch again' : st === 'New' ? 'Watch' : 'Resume'}
                </button>
              </div>
            </div>
          );
        }) : <div className="card"><p className="muted">Nothing here yet.</p></div>}
      </div>

      <p className="muted small">
        Recordings show the screen and the trainer’s voice. Student faces and voices are never recorded.{' '}
        {role === 'student' ? `You have finished ${doneCount} of ${visibleRecs.length}.` : ''}
      </p>

      <div className="card stack">
        <div className="card-head">
          <div>
            <h2>Data saver</h2>
            <p className="muted small">Videos use less mobile data. A 45-minute class is about {Math.round(45 * mbPer)} MB at this quality.</p>
          </div>
          <div className="inline">
            <label className="small muted" htmlFor="vq-select">Quality</label>
            <select id="vq-select" className="in" style={{ width: 'auto' }} value={vq} onChange={e => updatePrefs({ videoQuality: e.target.value })}>
              {VQ_OPTIONS.map(([label]) => <option key={label} value={label}>{label}</option>)}
            </select>
          </div>
        </div>
        <div className="inline">
          <button
            className="btn"
            onClick={() => {
              const mb = Math.round(48 * mbPer);
              mutate('/api/lms/recordings/offline', { method: 'POST', body: { mb } }, `Saved. ${mb} MB on this phone.`);
            }}
          >
            Save latest recording for offline
          </button>
          {offline.n && <Chip kind="good">Saved for offline · {offline.mb} MB</Chip>}
        </div>
        <p className="small muted">Downloads start only on Wi-Fi. Saved videos play without internet, for example during a power cut or on a school trip.</p>
      </div>
    </div>
  );
}

export function LeaderboardView() {
  const { state, role, roster7B, meStudent, navigate, mutate, showToast, enqueueCelebration } = useLms();
  const scopes = { student: ['class', 'classes', 'schools'], mentor: ['class', 'classes', 'schools'], parent: ['class'], admin: ['classes', 'schools'], hq: ['schools'] }[role] || ['class'];
  const [scope, setScope] = useState(scopes[0]);
  const [cfTab, setCfTab] = useState('ratings');
  const [metric, setMetric] = useState('rating');
  const [tierFilter, setTierFilter] = useState('all');
  const [handleSearch, setHandleSearch] = useState('');
  const [selectedStudentNo, setSelectedStudentNo] = useState(null);
  const [chalName, setChalName] = useState('');
  const [chalEnd, setChalEnd] = useState('');

  const activeScope = scopes.includes(scope) ? scope : scopes[0];
  const kv = state?.kv || {};
  const boardOn = kv.boardOn !== false;
  const chal = kv.chal || null;
  const consents = state?.consents || [];
  const classes = state?.classes || [];
  const schools = state?.schools || [];
  const lv = state?.schoolSettings?.levelLabel || 'Grade';

  const bst = s => ({
    rating: computeCfStats(s, state).rating,
    xp: s.xp,
    wk: s.week_xp,
    streak: s.streak,
    proj: s.projects_count || 0,
    badges: s.badges_count
  });

  const MET = {
    rating: { t: 'CF Rating', f: v => `${v}`, get: s => bst(s).rating, note: 'Codeforces-style rating computed from lessons, quizzes, challenges, projects and streaks.' },
    xp: { t: 'Overall XP', f: v => `${v.toLocaleString('en-IN')} XP`, get: s => bst(s).xp },
    wk: { t: 'Weekly Δ', f: v => `+${v} XP`, get: s => bst(s).wk, note: 'XP earned since Monday.' },
    streak: { t: 'Streak', f: v => `${v} ${v === 1 ? 'day' : 'days'}`, get: s => bst(s).streak },
    proj: { t: 'Projects', f: v => `${v}`, get: s => bst(s).proj },
    badges: { t: 'Badges', f: v => `${v}`, get: s => bst(s).badges }
  };

  const rankStudents = (mKey = metric) => {
    const m = MET[mKey] || MET.rating;
    const rows = roster7B.map(s => {
      const cf = computeCfStats(s, state);
      return { s, cf, v: m.get(s) };
    });
    rows.sort((a, b) => b.v - a.v || b.cf.rating - a.cf.rating || a.s.name.localeCompare(b.s.name));
    rows.forEach((r, i) => { r.rank = i + 1; });
    const prev = roster7B.map(s => ({ n: s.name, v: s.xp - s.week_xp })).sort((a, b) => b.v - a.v || a.n.localeCompare(b.n));
    rows.forEach(r => { r.chg = prev.findIndex(p => p.n === r.s.name) + 1 - r.rank; });
    return rows;
  };

  const shortName = s => s.name.split(' ')[0] + (s.me ? '' : ` ${s.name.split(' ')[1]?.[0] || ''}.`);

  const groupBoard = (rows, mine, unit) => {
    const mx = Math.max(...rows.map(r => r.v), 1);
    return (
      <div className="card">
        <div className="list">
          {rows.map((r, i) => (
            <div key={r.id} className={`lbrow ${r.id === mine ? 'me' : ''}`}>
              <span className={`lbrank ${i < 3 ? 'hi' : ''}`}>{i + 1}</span>
              <div className="grow">
                <b>{r.n}</b> {r.id === mine && <Chip kind="acc">Your {unit}</Chip>}
                <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${Math.round((r.v / mx) * 100)}%` }} /></div>
                <div className="muted small">{r.sub}</div>
              </div>
              <b className="tab">{r.v.toLocaleString('en-IN')} XP</b>
            </div>
          ))}
        </div>
        <p className="muted small" style={{ marginTop: 10 }}>Average XP per student, so small and large groups compete fairly.</p>
      </div>
    );
  };

  const subText = {
    class: 'Class 7B · Codeforces-style Competitive Standings & Ratings · Round #9',
    classes: 'Every class at Greenfield Public School',
    schools: 'All Robogenesis partner schools'
  }[activeScope];

  const myProjRank = rankStudents('proj').find(x => x.s.me);

  let body = null;
  if (activeScope === 'class') {
    if (role === 'student' && !consentOn(consents, 'board')) {
      body = (
        <div className="card">
          <h2>Your leaderboard is switched off</h2>
          <p className="muted" style={{ margin: '6px 0 12px' }}>Your parent turned off the class leaderboard, so classmates cannot see your name and you cannot see theirs. You can still earn XP and badges. Ask a parent to switch it back on in the Consent centre.</p>
          <div className="inline">
            <Chip kind="good">XP {meStudent.xp.toLocaleString('en-IN')}</Chip>
            <Chip kind="acc">Rating {computeCfStats(meStudent, state).rating}</Chip>
            <Chip>Streak {meStudent.streak} days</Chip>
          </div>
        </div>
      );
    } else if (!boardOn && role === 'student') {
      body = (
        <div className="card">
          <h2>Leaderboard is paused</h2>
          <p className="muted" style={{ marginTop: 6 }}>Your trainer paused the leaderboard for now. Keep earning XP. Your progress still counts.</p>
        </div>
      );
    } else {
      const allRanked = rankStudents(metric);
      const q = handleSearch.trim().toLowerCase();
      const rows = allRanked.filter(r =>
        (tierFilter === 'all' || r.cf.tier.name === tierFilter) &&
        (!q || r.s.name.toLowerCase().includes(q) || r.cf.handle.toLowerCase().includes(q))
      );
      const contestRows = [...allRanked].sort((a, b) =>
        b.cf.solvedCount - a.cf.solvedCount || b.cf.contestScore - a.cf.contestScore || a.cf.penalty - b.cf.penalty
      );
      const me = allRanked.find(x => x.s.me);
      const m = MET[metric];
      const A1 = rankStudents('wk')[0], A2 = rankStudents('streak')[0], A3 = rankStudents('proj')[0], A4 = rankStudents('rating')[0];
      const next = me && me.rank > 1 ? allRanked[me.rank - 2] : null;
      const gap = next ? next.v - me.v + 1 : 0;
      const podOrder = [allRanked[1], allRanked[0], allRanked[2]].filter(Boolean);
      const podHeights = { 1: 112, 2: 84, 3: 64 };
      const totWk = roster7B.reduce((a, s) => a + bst(s).wk, 0);
      const goalWk = 1500;
      const goalPct = Math.min(100, Math.round((totWk / goalWk) * 100));
      const focused = allRanked.find(r => r.s.admission_no === selectedStudentNo) || me || allRanked[0];

      const celebrateTopper = r => {
        if (!r) return;
        enqueueCelebration({
          kind: 'topper',
          title: `Rank #${r.rank} Leaderboard Topper!`,
          student: r.s,
          rank: r.rank,
          cf: r.cf
        });
      };

      body = (
        <>
          <div className="grid g4">
            {[['award', 'Rating leader', A4, `${A4?.cf?.rating} · ${A4?.cf?.tier?.name}`], ['bolt', 'Rating climber', A1, `+${Math.max(12, A1?.cf?.delta || 0)} this week`], ['flag', 'Streak star', A2, MET.streak.f(A2?.s?.streak || 0)], ['lab', 'Maker of the month', A3, `${A3?.s?.projects_count || 0} builds`]].map(([ic, t, x, v]) => x && (
              <button
                key={t}
                type="button"
                className="card inline"
                style={{ gap: 12, textAlign: 'left', cursor: 'pointer', width: '100%' }}
                onClick={() => celebrateTopper(x)}
                title="Click to celebrate topper"
              >
                <CartoonAvatar avatar={x.s.avatar} name={x.s.name} size={42} />
                <div style={{ minWidth: 0 }}>
                  <div className="muted small">{t}</div>
                  <b className="cf-handle" style={{ color: x.cf.tier.color }}>{x.cf.handle}</b>
                  <div className="muted small">{v}</div>
                </div>
              </button>
            ))}
          </div>

          <div className="grid g21">
            <div className="card stack">
              <div className="card-head" style={{ flexWrap: 'wrap', gap: 10 }}>
                <div className="seg" role="tablist" aria-label="Leaderboard views">
                  <button className={cfTab === 'ratings' ? 'on' : ''} onClick={() => setCfTab('ratings')}>Ratings &amp; Standings</button>
                  <button className={cfTab === 'contest' ? 'on' : ''} onClick={() => setCfTab('contest')}>Contest Grid (A–E)</button>
                  <button className={cfTab === 'graph' ? 'on' : ''} onClick={() => setCfTab('graph')}>Rating Graph</button>
                </div>
                <div className="inline">
                  {A4 && (
                    <button className="btn sm pri" onClick={() => celebrateTopper(A4)}>
                      <Icon name="award" /> Celebrate #1 Topper
                    </button>
                  )}
                </div>
              </div>

              {cfTab === 'ratings' && (
                <>
                  {allRanked.length >= 3 && (
                    <div className="podium">
                      {podOrder.map(r => (
                        <button
                          key={r.s.admission_no}
                          type="button"
                          className="pod"
                          style={{ background: 'none', border: 0, cursor: 'pointer' }}
                          onClick={() => celebrateTopper(r)}
                          title="Tap to celebrate topper"
                        >
                          <CartoonAvatar avatar={r.s.avatar} name={r.s.name} size={52} />
                          <b className="cf-handle" style={{ color: r.cf.tier.color }}>{r.cf.handle}{r.s.me ? ' (you)' : ''}</b>
                          <span className="cf-badge" style={{ background: r.cf.tier.color }}>{r.cf.tier.short} · {r.cf.rating}</span>
                          <div className={`pbase r${r.rank}`} style={{ height: podHeights[r.rank] }}>{r.rank}</div>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="inline" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <div className="inline" style={{ gap: 8 }}>
                      <input
                        type="search"
                        className="in"
                        style={{ width: 190 }}
                        placeholder="Filter handle or name..."
                        value={handleSearch}
                        onChange={e => setHandleSearch(e.target.value)}
                      />
                      <select className="in" style={{ width: 'auto' }} value={tierFilter} onChange={e => setTierFilter(e.target.value)} aria-label="Filter by tier">
                        <option value="all">All tiers</option>
                        {CF_TIERS.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
                      </select>
                    </div>
                    <div className="seg" role="tablist" aria-label="Sort metric">
                      {Object.keys(MET).map(k => (
                        <button key={k} className={k === metric ? 'on' : ''} onClick={() => setMetric(k)}>{MET[k].t}</button>
                      ))}
                    </div>
                  </div>
                  {m.note && <p className="muted small">{m.note}</p>}

                  <div className="t-wrap">
                    <table className="t" data-plain="1">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Competitor</th>
                          <th>Tier</th>
                          <th>Rating (Max)</th>
                          <th>Δ Week</th>
                          <th>Solved</th>
                          <th>{m.t}</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map(x => (
                          <tr key={x.s.admission_no} className={x.s.me ? 'sel' : ''}>
                            <td className="tab"><b>{x.rank}</b></td>
                            <td>
                              <div className="inline" style={{ gap: 10, flexWrap: 'nowrap' }}>
                                <CartoonAvatar avatar={x.s.avatar} name={x.s.name} size={34} />
                                <div>
                                  <button
                                    type="button"
                                    className="linkbtn cf-handle"
                                    style={{ color: x.cf.tier.color, textDecoration: 'none' }}
                                    onClick={() => { setSelectedStudentNo(x.s.admission_no); setCfTab('graph'); }}
                                  >
                                    {x.cf.handle}
                                  </button>
                                  {x.s.me && <Chip kind="acc" style={{ marginLeft: 6 }}>You</Chip>}
                                  <span className="sub">{shortName(x.s)} · {x.s.high_fives > 0 ? `${x.s.high_fives} high-fives` : `Lv ${Math.floor(x.s.xp / 400) + 1}`}</span>
                                </div>
                              </div>
                            </td>
                            <td><span className="cf-badge" style={{ background: x.cf.tier.color }}>{x.cf.tier.name}</span></td>
                            <td className="tab">
                              <b style={{ color: x.cf.tier.color }}>{x.cf.rating}</b>{' '}
                              <span className="muted small">({x.cf.maxRating})</span>
                            </td>
                            <td className="tab">
                              <span className={`chg ${x.cf.delta >= 0 ? 'up' : 'dn'}`}>
                                {x.cf.delta >= 0 ? `+${x.cf.delta}` : x.cf.delta}
                              </span>
                            </td>
                            <td className="tab">{x.cf.solvedCount}/5</td>
                            <td className="tab"><b>{m.f(x.v)}</b></td>
                            <td>
                              <div className="rowact">
                                {x.rank <= 3 && (
                                  <button className="btn sm" onClick={() => celebrateTopper(x)}>Topper</button>
                                )}
                                {role === 'student' && !x.s.me && (
                                  <button
                                    className="btn sm ghost"
                                    onClick={() => mutate('/api/lms/leaderboard/hifive', { method: 'POST', body: { studentName: x.s.name } }, `High-five sent to ${first(x.s.name)}`)}
                                  >
                                    High-five
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {!rows.length && <tr><td colSpan={8} className="muted">No competitors match this filter.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {cfTab === 'contest' && (
                <>
                  <div className="inline" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <b>{chal ? `Live Contest: ${chal.t}` : 'Robogenesis Round #9 (Div. 2 · Sense & Move)'}</b>
                      <div className="muted small">ICPC + Codeforces scoring · Time penalty + 10 min per wrong try</div>
                    </div>
                    <Chip kind="info">{CONTEST_PROBLEMS.length} Problems</Chip>
                  </div>
                  <div className="t-wrap">
                    <table className="t cf-grid" data-plain="1">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Who</th>
                          <th className="num">=</th>
                          <th className="num">Score</th>
                          {CONTEST_PROBLEMS.map(p => (
                            <th key={p.code} title={`${p.title} (${p.pts} pts)`} style={{ textAlign: 'center' }}>
                              <div>{p.code}</div>
                              <small className="muted">{p.pts}</small>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {contestRows.map((x, idx) => (
                          <tr key={x.s.admission_no} className={x.s.me ? 'sel' : ''}>
                            <td className="tab"><b>{idx + 1}</b></td>
                            <td>
                              <div className="inline" style={{ gap: 8, flexWrap: 'nowrap' }}>
                                <CartoonAvatar avatar={x.s.avatar} name={x.s.name} size={28} />
                                <button
                                  type="button"
                                  className="linkbtn cf-handle"
                                  style={{ color: x.cf.tier.color, textDecoration: 'none' }}
                                  onClick={() => { setSelectedStudentNo(x.s.admission_no); setCfTab('graph'); }}
                                >
                                  {x.cf.handle}
                                </button>
                              </div>
                            </td>
                            <td className="num tab"><b>{x.cf.solvedCount}</b></td>
                            <td className="num tab">
                              <b>{x.cf.contestScore}</b>
                              <span className="sub">{x.cf.penalty}m</span>
                            </td>
                            {x.cf.solveGrid.map((cell, ci) => (
                              <td key={ci} className={`cf-cell ${cell.ok ? 'ok' : cell.tries > 0 ? 'bad' : ''}`}>
                                {cell.ok ? (
                                  <>
                                    <b>+{cell.tries > 1 ? cell.tries - 1 : ''}</b>
                                    <small>{cell.time}</small>
                                  </>
                                ) : cell.tries > 0 ? (
                                  <b>-{cell.tries}</b>
                                ) : (
                                  <span className="muted">·</span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="chips-row">
                    {CONTEST_PROBLEMS.map((p, i) => {
                      const ac = contestRows.filter(r => r.cf.solveGrid[i]?.ok).length;
                      return (
                        <span key={p.code} className="chip">{p.code}. {p.title}: {ac}/{contestRows.length} solved</span>
                      );
                    })}
                  </div>
                </>
              )}

              {cfTab === 'graph' && focused && (
                <>
                  <div className="inline" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div className="inline" style={{ gap: 12 }}>
                      <CartoonAvatar avatar={focused.s.avatar} name={focused.s.name} size={48} />
                      <div>
                        <b className="cf-handle" style={{ color: focused.cf.tier.color, fontSize: 18 }}>{focused.cf.handle}</b>{' '}
                        <span className="cf-badge" style={{ background: focused.cf.tier.color }}>{focused.cf.tier.name}</span>
                        <div className="muted small">
                          {focused.s.name} · Current <b>{focused.cf.rating}</b> · Max <b>{focused.cf.maxRating}</b> ({focused.cf.maxTier.name})
                        </div>
                      </div>
                    </div>
                    <select
                      className="in"
                      style={{ width: 'auto' }}
                      aria-label="Inspect competitor rating graph"
                      value={focused.s.admission_no}
                      onChange={e => setSelectedStudentNo(e.target.value)}
                    >
                      {allRanked.map(r => (
                        <option key={r.s.admission_no} value={r.s.admission_no}>#{r.rank} {r.cf.handle} ({r.cf.rating})</option>
                      ))}
                    </select>
                  </div>

                  {(() => {
                    const W = 640, H = 240, pL = 44, pR = 16, pT = 16, pB = 34;
                    const minR = 800, maxR = 2600;
                    const Y = v => pT + (1 - (v - minR) / (maxR - minR)) * (H - pT - pB);
                    const X = i => pL + (i / 5) * (W - pL - pR);
                    const bands = [
                      [2400, 2600, '#FEE2E2'],
                      [2100, 2400, '#FFEDD5'],
                      [1900, 2100, '#F3E8FF'],
                      [1600, 1900, '#DBEAFE'],
                      [1400, 1600, '#CFFAFE'],
                      [1200, 1400, '#DCFCE7'],
                      [800, 1200, '#F1F5F9']
                    ];
                    const pts = focused.cf.history.map((h, i) => [X(i), Y(h.rating), h]);
                    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]} ${p[1]}`).join(' ');
                    return (
                      <svg className="chart cf-graph" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Codeforces rating history for ${focused.cf.handle}`}>
                        {bands.map(([lo, hi, fill]) => (
                          <rect key={lo} x={pL} y={Y(hi)} width={W - pL - pR} height={Y(lo) - Y(hi)} fill={fill} />
                        ))}
                        {[1200, 1400, 1600, 1900, 2100, 2400].map(t => (
                          <g key={t}>
                            <line x1={pL} y1={Y(t)} x2={W - pR} y2={Y(t)} stroke="rgba(15,23,42,0.12)" strokeDasharray="3 3" />
                            <text x={pL - 6} y={Y(t) + 4} textAnchor="end" fontSize="11">{t}</text>
                          </g>
                        ))}
                        <path d={d} fill="none" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                        {pts.map(([cx, cy, h], i) => (
                          <g key={i}>
                            <circle cx={cx} cy={cy} r="5.5" fill="#fff" stroke={focused.cf.tier.color} strokeWidth="3" />
                            <text x={cx} y={H - 10} textAnchor="middle" fontSize="11">{h.date}</text>
                            <text x={cx} y={cy - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">{h.rating}</text>
                          </g>
                        ))}
                      </svg>
                    );
                  })()}

                  <div className="t-wrap">
                    <table className="t" data-plain="1">
                      <thead><tr><th>Contest</th><th>Date</th><th>Rank</th><th>New Rating</th></tr></thead>
                      <tbody>
                        {focused.cf.history.slice().reverse().map((h, i) => (
                          <tr key={i}>
                            <td><b>{h.round}</b></td>
                            <td className="small muted">{h.date}</td>
                            <td className="tab">#{h.rank}</td>
                            <td className="tab"><b>{h.rating}</b></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <div className="stack">
              <div className="card">
                <h3>{role === 'student' ? 'Your Codeforces profile' : 'Class summary'}</h3>
                {role === 'student' && me ? (
                  <>
                    <div className="inline" style={{ marginTop: 10, gap: 12 }}>
                      <CartoonAvatar avatar={me.s.avatar} name={me.s.name} size={46} />
                      <div>
                        <b className="cf-handle" style={{ color: me.cf.tier.color }}>{me.cf.handle}</b>
                        <div className="small muted">{me.cf.tier.name} · {me.cf.rating} rating</div>
                      </div>
                    </div>
                    <p style={{ marginTop: 10 }}>You are <b>{ord(me.rank)}</b> in {m.t.toLowerCase()} ({me.cf.solvedCount}/5 contest tasks solved).</p>
                    {next ? (
                      <p className="small muted" style={{ marginTop: 4 }}>
                        {gap} pts to pass {first(next.s.name)} ({next.cf.handle}). Sharing a project gives +100 XP!
                      </p>
                    ) : <p className="small muted" style={{ marginTop: 4 }}>You are #1 on this board! Keep defending your Grandmaster spot.</p>}
                    <div className="inline" style={{ marginTop: 10 }}>
                      <button className="btn pri sm" onClick={() => navigate('student', 'work')}>Share a project</button>
                      <button className="btn sm" onClick={() => celebrateTopper(me)}>My Rank Card</button>
                    </div>
                  </>
                ) : (
                  <p className="small muted" style={{ marginTop: 8 }}>
                    Average rating {Math.round(avg(allRanked.map(r => r.cf.rating)))}. Top climber: {A1?.cf?.handle}.
                  </p>
                )}
              </div>

              <div className="card">
                <h3>Rating tiers</h3>
                <div className="stack" style={{ gap: 6, marginTop: 8 }}>
                  {CF_TIERS.map(t => (
                    <div key={t.name} className="inline" style={{ justifyContent: 'space-between', fontSize: 13 }}>
                      <span className="cf-handle" style={{ color: t.color }}>{t.name}</span>
                      <span className="mono small muted">{t.min ? `${t.min}+` : '< 1200'}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <h3>Class goal this week</h3>
                <div className={`bar ${goalPct >= 100 ? 'good' : ''}`} style={{ margin: '10px 0 6px' }}><i style={{ width: `${goalPct}%` }} /></div>
                <p className="small">{totWk.toLocaleString('en-IN')} of {goalWk.toLocaleString('en-IN')} XP as a class. {goalPct >= 100 ? 'Goal reached. Well done, 7B.' : 'Every lesson helps the whole class.'}</p>
              </div>

              {role === 'mentor' && (
                <div className="card">
                  <h3>Trainer controls</h3>
                  <label className="row" style={{ cursor: 'pointer', border: 0 }}>
                    <span><b>Show leaderboard to students</b><div className="muted small">Pause it during exams or after a tough week.</div></span>
                    <input
                      type="checkbox"
                      checked={boardOn}
                      onChange={e => mutate('/api/lms/leaderboard/toggle', { method: 'POST', body: { on: e.target.checked } }, e.target.checked ? 'Leaderboard visible to students' : 'Leaderboard paused for students')}
                      style={{ width: 20, height: 20, accentColor: 'var(--accent)' }}
                    />
                  </label>
                  <p className="muted small" style={{ marginTop: 8 }}>Students whose parents turned the leaderboard off never appear to classmates.</p>
                </div>
              )}
            </div>
          </div>
        </>
      );
    }
  } else if (activeScope === 'classes') {
    const rows = classes.map(c => ({
      id: c.code,
      n: clsName(c, lv),
      sub: `${c.mentor_name} · ${(state?.students || []).filter(s => s.class_code === c.code && s.status !== 'Left').length} students`,
      v: c.is_live ? Math.round(avg(roster7B.map(s => s.xp))) : Math.round(c.comp_pct * 17 + c.att_pct * 1.5)
    })).sort((a, b) => b.v - a.v);
    body = groupBoard(rows, '7B', 'class');
  } else {
    const rows = schools.map(s => ({
      id: s.name.startsWith('Greenfield') ? 'Greenfield Public School' : s.name,
      n: s.name,
      sub: `${s.city} · ${s.students_count} students`,
      v: s.name.startsWith('Greenfield') ? Math.round(avg(roster7B.map(r => r.xp)) * 1.02) : Math.round(s.completion_pct * 17 + s.active_pct * 2)
    })).sort((a, b) => b.v - a.v);
    body = groupBoard(rows, role === 'hq' ? null : 'Greenfield Public School', 'school');
  }

  return (
    <div className="wrap">
      <PageHead
        title="Leaderboard"
        subtitle={subText}
        right={scopes.length > 1 ? (
          <div className="seg">
            {scopes.map(k => (
              <button key={k} className={k === activeScope ? 'on' : ''} onClick={() => setScope(k)}>
                {{ class: 'My class', classes: 'Classes', schools: 'All schools' }[k]}
              </button>
            ))}
          </div>
        ) : null}
      />

      {role === 'hq' && (
        <div className="card stack">
          <h2>Program challenge</h2>
          <p className="muted small">Launch a time-boxed contest for every student. Students and trainers are notified and a banner appears on every leaderboard.</p>
          {chal ? (
            <div className="inline">
              <Chip kind="good">Running</Chip>
              <b>{chal.t}</b>
              <span className="muted small">ends {dlabel(chal.end)}</span>
              <button className="btn sm" onClick={() => mutate('/api/lms/challenges', { method: 'DELETE' }, 'Challenge ended')}>End challenge</button>
            </div>
          ) : (
            <div className="fgrid">
              <div><label htmlFor="ch-t">Name</label><input type="text" className="in" id="ch-t" placeholder="Build sprint" value={chalName} onChange={e => setChalName(e.target.value)} /></div>
              <div><label htmlFor="ch-d">Ends on</label><input type="date" className="in" id="ch-d" min={TODAY} value={chalEnd} onChange={e => setChalEnd(e.target.value)} /></div>
              <div>
                <button
                  className="btn pri"
                  onClick={async () => {
                    if (!chalName.trim() || !chalEnd) return showToast('Add a name and an end date');
                    await mutate('/api/lms/challenges', { method: 'POST', body: { t: chalName.trim(), end: chalEnd } }, 'Challenge started for all schools');
                    setChalName(''); setChalEnd('');
                  }}
                >
                  Start challenge
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {chal && (
        <div className="banner">
          <span>
            <b>Program challenge: {chal.t}.</b> Most projects shared wins a badge · ends {dlabel(chal.end)}.{' '}
            {role === 'student' ? (myProjRank ? `You have shared ${myProjRank.v} (${ord(myProjRank.rank)} in class).` : 'Share a project to enter.') : ''}
          </span>
          {role === 'student' && <button className="btn sm" onClick={() => navigate('student', 'work')}>Share a project</button>}
        </div>
      )}

      {body}
    </div>
  );
}

const WR_ROLES = ['Driver', 'Builder', 'Coder', 'Tester', 'Strategist', 'Scribe'];

export function WarRoomView() {
  const { user, state, role, roster7B, mutate, showToast } = useLms();
  const comps = state?.competitions || [];
  const allWarRooms = state?.warRooms?.length ? state.warRooms : (state?.war ? [state.war] : []);
  const stuName = user?.name || ME_NAME;
  const visibleWars = role === 'student'
    ? allWarRooms.filter(x => x.team?.includes(stuName) || x.team?.includes(ME_NAME))
    : allWarRooms;

  const [activeWarId, setActiveWarId] = useState(visibleWars[0]?.id || '');
  const [createOpen, setCreateOpen] = useState(false);
  const w = visibleWars.find(x => x.id === activeWarId) || visibleWars[0] || null;
  const warReq = state?.kv?.warReq || null;
  const warPast = state?.warPast || [];
  const teams = state?.teams || [];
  const myTeamMembers = (teams.find(t => t.members.includes(ME_NAME)) || { members: [] }).members;

  const [compId, setCompId] = useState(warReq?.comp || comps[0]?.id || 'c1');
  const [teamNameInput, setTeamNameInput] = useState('');
  const [selectedTeam, setSelectedTeam] = useState(myTeamMembers);
  const teamEditedRef = useRef(false);
  useEffect(() => {
    if (!teamEditedRef.current && myTeamMembers.length > 0 && selectedTeam.length === 0) {
      setSelectedTeam(myTeamMembers);
    }
  }, [myTeamMembers.length]);
  const [focusInput, setFocusInput] = useState(warReq ? 'Get three clean laps in a row on the competition track.' : '');
  const [newFocus, setNewFocus] = useState('');
  const [newCheckItem, setNewCheckItem] = useState('');
  const [lapTime, setLapTime] = useState('');
  const [runsToday, setRunsToday] = useState('');
  const [lostMoments, setLostMoments] = useState('');
  const [logNote, setLogNote] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [askClose, setAskClose] = useState(false);
  const [closeResult, setCloseResult] = useState('');

  const isMentor = role === 'mentor';

  const renderCreateForm = (compactCancel = false) => (
    <div className="card stack">
      <div className="card-head">
        <h2>Open a New War Room</h2>
        {compactCancel && (
          <button className="btn sm ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
        )}
      </div>
      <div className="fgrid">
        <div>
          <label htmlFor="wr-c">Competition</label>
          <select id="wr-c" className="in" value={compId} onChange={e => setCompId(e.target.value)}>
            {comps.map(c => <option key={c.id} value={c.id}>{c.n} · {dlabel(c.date)} · {c.venue}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="wr-tn">Team name (for multi-team tracking)</label>
          <input
            id="wr-tn"
            type="text"
            className="in"
            placeholder={`e.g. Team ${allWarRooms.length + 1} / Alpha Squad`}
            value={teamNameInput}
            onChange={e => setTeamNameInput(e.target.value)}
          />
        </div>
      </div>
      <div>
        <div className="small muted" style={{ marginBottom: 4 }}>Who is on this team? Choose 1 to 6 students.</div>
        <div className="chk">
          {roster7B.map(s => (
            <label key={s.admission_no}>
              <input
                type="checkbox"
                checked={selectedTeam.includes(s.name)}
                onChange={e => {
                  teamEditedRef.current = true;
                  setSelectedTeam(prev => e.target.checked ? [...prev, s.name] : prev.filter(n => n !== s.name));
                }}
              />
              {' '}{s.name}
            </label>
          ))}
        </div>
      </div>
      <div>
        <label className="small muted" htmlFor="wr-f">Practice focus for this team</label>
        <textarea id="wr-f" placeholder="Example: Get three clean laps in a row before Friday." value={focusInput} onChange={e => setFocusInput(e.target.value)} />
      </div>
      <div className="small muted">Trainers can open separate War Rooms for multiple teams competing in the same or different competitions.</div>
      <div>
        <button
          className="btn pri"
          onClick={async () => {
            if (selectedTeam.length < 1 || selectedTeam.length > 6) return showToast('Choose 1 to 6 students', true);
            const res = await mutate('/api/lms/war-room/open', {
              method: 'POST',
              body: { compId, teamName: teamNameInput.trim(), team: selectedTeam, focus: focusInput }
            }, 'War Room is open. The team has been told.');
            if (res?.warId) setActiveWarId(res.warId);
            setTeamNameInput('');
            setFocusInput('');
            setCreateOpen(false);
          }}
        >
          <Icon name="plus" /> Open War Room
        </button>
      </div>
    </div>
  );

  if (!w || (createOpen && isMentor)) {
    if (!w && role !== 'mentor') {
      return (
        <div className="wrap">
          <PageHead title="War Room" subtitle={role === 'admin' ? 'Competition preparation at your school.' : 'No war room is open right now.'} />
          <div className="card">
            <p className="muted">When a school opens a War Room for a competition, it shows up here for the team.</p>
            {role === 'admin' && warReq && <p className="small" style={{ marginTop: 8 }}>A request from Robogenesis is waiting for the trainer.</p>}
          </div>
        </div>
      );
    }

    return (
      <div className="wrap">
        <PageHead
          title="War Rooms"
          subtitle="Dedicated team rooms for every competition squad. Create one War Room per participating team."
          right={w && isMentor ? <button className="btn sm" onClick={() => setCreateOpen(false)}>Back to Live Rooms ({visibleWars.length})</button> : null}
        />
        {warReq && (
          <div className="banner">
            <span><b>Robogenesis HQ has asked you to open a War Room for {(comps.find(c => c.id === warReq.comp) || {}).n}.</b> {warReq.note}</span>
          </div>
        )}
        {renderCreateForm(!!w)}
        {warPast.length > 0 && (
          <div className="card">
            <h2>Past war rooms</h2>
            <div className="list">
              {warPast.map(p => (
                <div key={p.id} className="row">
                  <span><b>{p.n}</b><span className="muted small"> · {p.team.length} students</span></span>
                  <Chip kind="good">{p.result || 'Closed'}</Chip>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const c = comps.find(x => x.id === w.comp) || { n: 'Competition', kind: '', venue: '', date: TODAY };
  const dl = daysTo(c.date);
  const doneCount = w.list.filter(x => x.done).length;
  const readyPct = w.list.length ? Math.round((doneCount / w.list.length) * 100) : 0;
  const bestArr = w.logs.map(l => l.t);
  const bestNow = bestArr.length ? Math.min(...bestArr) : null;
  const canEdit = role === 'student' || role === 'mentor';

  return (
    <div className="wrap">
      <PageHead
        title={`War Room: ${c.n}${w.teamName ? ` · ${w.teamName}` : ''}`}
        subtitle={`${c.kind} · ${c.venue} · ${dlabel(c.date)}`}
        right={
          <div className="inline">
            <Chip kind="acc">LIVE ({visibleWars.length})</Chip>
            {isMentor && (
              <button className="btn pri sm" onClick={() => setCreateOpen(true)}>
                <Icon name="plus" /> New War Room
              </button>
            )}
            {isMentor && <button className="btn sm" onClick={() => setAskClose(true)}>Close room</button>}
          </div>
        }
      />

      {visibleWars.length > 1 && (
        <div className="war-switcher" role="tablist" aria-label="Switch active War Room">
          {visibleWars.map((rm, idx) => {
            const rmComp = comps.find(x => x.id === rm.comp);
            const rmDone = rm.list?.length ? Math.round((rm.list.filter(x => x.done).length / rm.list.length) * 100) : 0;
            const active = rm.id === w.id;
            return (
              <button
                key={rm.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`war-tab ${active ? 'on' : ''}`}
                onClick={() => { setActiveWarId(rm.id); setAskClose(false); }}
              >
                <div>
                  <b>{rm.teamName || `Team ${idx + 1}`}</b>
                  <small>{rmComp?.n || 'Competition'}</small>
                </div>
                <Chip kind={active ? 'acc' : 'info'}>{rm.team.length} · {rmDone}%</Chip>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid g4">
        <KpiCard value={dl} label={dl === 1 ? 'Day to go' : 'Days to go'} detail={dlabel(c.date)} iconName="cal" />
        <KpiCard value={`${readyPct}%`} label="Ready" detail={`${doneCount} of ${w.list.length} items done`} iconName="chart" />
        <KpiCard value={bestNow ? `${bestNow} s` : '—'} label="Best lap so far" detail={`${w.logs.length} practice ${w.logs.length === 1 ? 'entry' : 'entries'}`} iconName="bolt" />
        <KpiCard value={w.team.length} label="On the team" detail={w.team.slice(0, 2).map(first).join(', ') + (w.team.length > 2 ? ` and ${w.team.length - 2} more` : '')} iconName="users" />
      </div>

      <div className="banner">
        <span><b>Today’s focus:</b> {w.focus || 'Not set yet'}</span>
        {isMentor && (
          <span className="inline">
            <input type="text" className="in" style={{ width: 220 }} placeholder="Change today’s focus" value={newFocus} onChange={e => setNewFocus(e.target.value)} />
            <button
              className="btn sm"
              onClick={async () => {
                if (!newFocus.trim()) return showToast('Write the focus first');
                await mutate('/api/lms/war-room/focus', { method: 'PATCH', body: { warId: w.id, focus: newFocus } }, 'Focus updated');
                setNewFocus('');
              }}
            >
              Update
            </button>
          </span>
        )}
      </div>

      <div className="grid g2">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h2>Readiness checklist</h2>
              <Chip kind={readyPct >= 80 ? 'good' : readyPct >= 50 ? 'warn' : 'bad'}>{readyPct}%</Chip>
            </div>
            <div className={`bar ${readyPct >= 80 ? 'good' : readyPct >= 50 ? 'warn' : 'bad'}`} style={{ margin: '8px 0 10px' }}>
              <i style={{ width: `${readyPct}%` }} />
            </div>
            {w.list.map(x => (
              <div key={x.id} className="row">
                <label className="inline" style={{ gap: 10, cursor: canEdit ? 'pointer' : 'default' }}>
                  <input
                    type="checkbox"
                    checked={x.done}
                    disabled={!canEdit}
                    onChange={e => mutate(`/api/lms/war-room/checklist/${x.id}`, { method: 'PATCH', body: { warId: w.id, done: e.target.checked } }, r => r.awarded ? 'Done. +10 XP' : null)}
                    style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
                  />
                  <span style={x.done ? { textDecoration: 'line-through', opacity: 0.65 } : undefined}>{x.t}</span>
                </label>
                {x.done ? <span className="small muted">{x.by}</span> : isMentor ? (
                  <button className="btn sm ghost" onClick={() => mutate(`/api/lms/war-room/checklist/${x.id}?warId=${encodeURIComponent(w.id)}`, { method: 'DELETE' })}>Remove</button>
                ) : null}
              </div>
            ))}
            {isMentor && (
              <div className="inline" style={{ marginTop: 10 }}>
                <input type="text" className="in" style={{ flex: 1 }} placeholder="Add a checklist item" maxLength={80} value={newCheckItem} onChange={e => setNewCheckItem(e.target.value)} />
                <button
                  className="btn sm"
                  onClick={async () => {
                    if (!newCheckItem.trim()) return showToast('Write the item first');
                    await mutate('/api/lms/war-room/checklist', { method: 'POST', body: { warId: w.id, title: newCheckItem } });
                    setNewCheckItem('');
                  }}
                >
                  Add
                </button>
              </div>
            )}
          </div>

          <div className="card">
            <h2>Practice log</h2>
            <SparkLine values={bestArr} />
            {canEdit && (
              <div className="fgrid" style={{ marginTop: 10 }}>
                <div><label htmlFor="wl-t">Best lap (seconds)</label><input type="number" className="in" id="wl-t" step="0.1" min={3} max={120} placeholder="14.2" value={lapTime} onChange={e => setLapTime(e.target.value)} /></div>
                <div><label htmlFor="wl-r">Runs today</label><input type="number" className="in" id="wl-r" min={1} max={60} placeholder="8" value={runsToday} onChange={e => setRunsToday(e.target.value)} /></div>
                <div><label htmlFor="wl-l">Lost-line moments</label><input type="number" className="in" id="wl-l" min={0} max={30} placeholder="1" value={lostMoments} onChange={e => setLostMoments(e.target.value)} /></div>
                <div><label htmlFor="wl-n">What happened?</label><input type="text" className="in" id="wl-n" placeholder="Curve 2 still wobbles" maxLength={120} value={logNote} onChange={e => setLogNote(e.target.value)} /></div>
                <div>
                  <button
                    className="btn pri"
                    onClick={async () => {
                      await mutate('/api/lms/war-room/logs', { method: 'POST', body: { warId: w.id, lap: lapTime, runs: runsToday, lost: lostMoments || 0, note: logNote } }, 'Practice added');
                      setLapTime(''); setRunsToday(''); setLostMoments(''); setLogNote('');
                    }}
                  >
                    Add to the log
                  </button>
                </div>
              </div>
            )}
            <div className="t-wrap" style={{ marginTop: 8 }}>
              <table className="t">
                <thead><tr><th>When</th><th>Who</th><th>Best lap</th><th>Runs</th><th>Lost line</th><th>Note</th></tr></thead>
                <tbody>
                  {w.logs.length ? w.logs.slice().reverse().map((l, idx) => (
                    <tr key={idx}>
                      <td className="small">{l.when}</td>
                      <td>{first(l.who)}</td>
                      <td className="tab">{l.t} s</td>
                      <td className="tab">{l.r}</td>
                      <td className="tab">{l.l}</td>
                      <td className="small muted">{l.n}</td>
                    </tr>
                  )) : <tr><td colSpan={6} className="muted">No practice runs logged yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <h2>Team and roles</h2>
            <div className="list">
              {w.team.map(n => (
                <div key={n} className="row">
                  <span><b>{n}</b>{n === ME_NAME && <span className="muted small"> (you)</span>}</span>
                  {isMentor ? (
                    <select
                      className="in"
                      style={{ width: 'auto' }}
                      value={w.roles[n]}
                      onChange={e => mutate('/api/lms/war-room/roles', { method: 'PATCH', body: { warId: w.id, studentName: n, role: e.target.value } }, 'Role updated')}
                    >
                      {WR_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  ) : <Chip>{w.roles[n]}</Chip>}
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>Team chat</h2>
            <div className="thread" style={{ maxHeight: 300, overflow: 'auto' }} role="log" aria-label="War Room chat">
              {w.chat.map((m, idx) => (
                <div key={idx} className={`msg ${m.role === role ? 'me' : ''}`}>
                  <div className="small muted">{m.from} · {formatChatTime(m.ts, m.t)}</div>
                  <div>{m.text}</div>
                </div>
              ))}
            </div>
            {canEdit ? (
              <div className="inline" style={{ marginTop: 8 }}>
                <input
                  type="text"
                  className="in"
                  style={{ flex: 1 }}
                  placeholder="Message the team"
                  maxLength={300}
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && chatInput.trim()) {
                      e.preventDefault();
                      mutate('/api/lms/war-room/chat', { method: 'POST', body: { warId: w.id, text: chatInput } }).then(() => setChatInput(''));
                    }
                  }}
                />
                <button
                  className="btn pri sm"
                  onClick={async () => {
                    if (!chatInput.trim()) return;
                    await mutate('/api/lms/war-room/chat', { method: 'POST', body: { warId: w.id, text: chatInput } });
                    setChatInput('');
                  }}
                >
                  Send
                </button>
              </div>
            ) : <p className="small muted" style={{ marginTop: 8 }}>You can read the room. Only the team and trainer can post.</p>}
          </div>
        </div>
      </div>

      {askClose && isMentor && (
        <div className="card stack">
          <h2>Close the war room</h2>
          <p className="muted small">Archives the room and removes it from the team’s menu. The practice log stays in the archive.</p>
          <label className="small muted" htmlFor="wr-res">Result</label>
          <input type="text" className="in" id="wr-res" placeholder="2nd place, 14.6 s best lap" maxLength={80} value={closeResult} onChange={e => setCloseResult(e.target.value)} />
          <div className="inline">
            <button
              className="btn pri"
              onClick={async () => {
                await mutate('/api/lms/war-room/close', { method: 'POST', body: { warId: w.id, result: closeResult } }, 'War Room closed and archived');
                setAskClose(false);
                setCloseResult('');
              }}
            >
              Close it
            </button>
            <button className="btn" onClick={() => setAskClose(false)}>Keep it open</button>
          </div>
        </div>
      )}
    </div>
  );
}

const COMP_ROLES = ['Robot Driver', 'Hardware Builder', 'Coder / PID', 'Sensor Tester', 'Strategist'];

export function CompetitionsView() {
  const { user, state, role, roster7B, navigate, mutate, showToast } = useLms();
  const comps = state?.competitions || [];
  const allWarRooms = state?.warRooms?.length ? state.warRooms : (state?.war ? [state.war] : []);
  const w = allWarRooms[0] || null;
  const warReq = state?.kv?.warReq || null;
  const warPast = state?.warPast || [];
  const wrPct = w && w.list?.length ? Math.round((w.list.filter(x => x.done).length / w.list.length) * 100) : 0;
  const canManage = ['mentor', 'admin', 'hq'].includes(role);
  const stuName = role === 'student' ? (user?.name || ME_NAME) : ME_NAME;

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Trainer/Admin Create & Edit modal
  const [compModal, setCompModal] = useState(null); // null | { mode: 'create'|'edit', comp? }
  const [fName, setFName] = useState('');
  const [fDate, setFDate] = useState('2027-02-01');
  const [fDeadline, setFDeadline] = useState('2027-01-20');
  const [fVenue, setFVenue] = useState('');
  const [fKind, setFKind] = useState('Line follower');
  const [fGrades, setFGrades] = useState('Grades 6–10');
  const [fDesc, setFDesc] = useState('');
  const [savingComp, setSavingComp] = useState(false);

  // Student Show Interest modal
  const [interestModal, setInterestModal] = useState(null);
  const [iRole, setIRole] = useState(COMP_ROLES[0]);
  const [iContact, setIContact] = useState('');
  const [iNotes, setINotes] = useState('');

  // Trainer Register & War Room modal
  const [regModal, setRegModal] = useState(null);
  const [regSel, setRegSel] = useState([]);
  const [warTeamName, setWarTeamName] = useState('');
  const [warFocus, setWarFocus] = useState('');

  const openCreateModal = () => {
    setFName('');
    setFDate('2027-02-05');
    setFDeadline('2027-01-25');
    setFVenue('Chennai Robotics Arena');
    setFKind('Line follower');
    setFGrades('Grades 6–10');
    setFDesc('');
    setCompModal({ mode: 'create' });
  };

  const openEditModal = c => {
    setFName(c.n || '');
    setFDate(c.date || '2027-02-05');
    setFDeadline(c.deadline || c.date || '');
    setFVenue(c.venue || '');
    setFKind(c.kind || 'Robotics');
    setFGrades(c.grades || 'Grades 5–10');
    setFDesc(c.description || '');
    setCompModal({ mode: 'edit', comp: c });
  };

  const submitComp = async () => {
    if (!fName.trim() || !fDate.trim() || !fVenue.trim()) {
      showToast('Enter competition name, date, and venue.', true);
      return;
    }
    setSavingComp(true);
    try {
      const payload = {
        name: fName.trim(),
        date: fDate.trim(),
        deadline: fDeadline.trim() || fDate.trim(),
        venue: fVenue.trim(),
        kind: fKind.trim(),
        grades: fGrades.trim(),
        description: fDesc.trim()
      };
      if (compModal?.mode === 'edit' && compModal.comp) {
        await mutate(
          `/api/lms/competitions/${compModal.comp.id}`,
          { method: 'PATCH', body: payload },
          'Competition updated — students, parents & schools notified!'
        );
      } else {
        await mutate(
          '/api/lms/competitions',
          { method: 'POST', body: payload },
          'Competition published — Show Interest pop-up sent to students!'
        );
      }
      setCompModal(null);
    } finally {
      setSavingComp(false);
    }
  };

  const openRegModal = c => {
    const initial = new Set([...(c.registered || []), ...((c.interested || []).map(x => x.name))]);
    const existingCount = allWarRooms.filter(x => x.comp === c.id).length;
    setRegSel([...initial]);
    setWarTeamName(`Team ${existingCount + 1}`);
    setWarFocus(`${c.n}: Track speed, sensor tuning & rulebook readiness`);
    setRegModal(c);
  };

  const handleRegisterSelected = async () => {
    if (!regModal) return;
    if (!regSel.length) {
      showToast('Select at least one student to register.', true);
      return;
    }
    await mutate(
      `/api/lms/competitions/${regModal.id}/register`,
      { method: 'POST', body: { students: regSel } },
      `Registered ${regSel.length} student(s) for ${regModal.n}!`
    );
    setRegModal(prev => prev ? { ...prev, registered: Array.from(new Set([...(prev.registered || []), ...regSel])) } : null);
  };

  const handleCreateWarRoom = async () => {
    if (!regModal) return;
    const team = (regSel.length ? regSel : (regModal.registered || [])).slice(0, 6);
    if (!team.length) {
      showToast('Register or select 1–6 students first.', true);
      return;
    }
    const existingCount = allWarRooms.filter(x => x.comp === regModal.id).length;
    const tName = warTeamName.trim() || `Team ${existingCount + 1}`;
    await mutate(
      '/api/lms/war-room/open',
      { method: 'POST', body: { compId: regModal.id, teamName: tName, team, focus: warFocus || `Win ${regModal.n}` } },
      `War Room "${tName}" created for ${regModal.n} (${team.length} students)!`
    );
    setRegModal(null);
    if (role === 'mentor' || role === 'admin') navigate(role, 'war');
  };

  const totalInterested = comps.reduce((a, c) => a + (c.interested?.length || 0), 0);
  const totalRegistered = comps.reduce((a, c) => a + (c.registered?.length || 0), 0);
  const myInterestedCount = comps.filter(c => (c.interested || []).some(x => x.name === stuName)).length;
  const myRegisteredCount = comps.filter(c => (c.registered || []).includes(stuName)).length;
  const nextComp = [...comps].sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextCd = nextComp ? countdownParts(nextComp.date, nowMs) : null;

  return (
    <div className="wrap">
      <PageHead
        title="Upcoming Competitions & War Rooms"
        subtitle={
          role === 'student'
            ? 'Show your interest early, track live countdown timers until event day, and join your school War Room.'
            : role === 'admin'
              ? 'View all upcoming competitions, school registrations, interested students, and War Room readiness.'
              : 'Update upcoming competition details to notify students, collect interest, register finalists, and launch War Rooms.'
        }
        right={
          canManage && (
            <button className="btn pri" onClick={openCreateModal}>
              <Icon name="plus" /> Add Upcoming Competition
            </button>
          )
        }
      />

      {nextComp && nextCd && (
        <div className="comp-countdown-hero card">
          <div className="comp-ch-left">
            <span className="chip acc"><Icon name="bell" /> Next Timing Alert</span>
            <h2 style={{ marginTop: 6 }}>{nextComp.n}</h2>
            <p className="muted small">
              {dlabel(nextComp.date)} · {nextComp.venue} · {nextComp.kind}
              {nextComp.deadline ? ` · Interest deadline: ${dlabel(nextComp.deadline)}` : ''}
            </p>
          </div>
          <div className="comp-ch-timer">
            <div className="comp-timer-digits">{nextCd.text}</div>
            <div className="small muted">Time remaining until competition day</div>
          </div>
          {role === 'student' && (
            <div className="inline">
              {allWarRooms.some(x => x.comp === nextComp.id && x.team?.includes(stuName)) ? (
                <button className="btn pri" onClick={() => navigate('student', 'war')}>Open War Room</button>
              ) : (nextComp.interested || []).some(x => x.name === stuName) ? (
                <Chip kind="good"><Icon name="check" /> Interest Submitted</Chip>
              ) : (
                <button
                  className="btn pri"
                  onClick={() => { setIRole(COMP_ROLES[0]); setIContact(''); setINotes(''); setInterestModal(nextComp); }}
                >
                  Show Interest
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid g4">
        <KpiCard value={comps.length} label="Upcoming competitions" detail={nextComp ? `Next: ${dlabel(nextComp.date)}` : 'None'} iconName="award" />
        <KpiCard
          value={role === 'student' ? myInterestedCount : totalInterested}
          label={role === 'student' ? 'My interests sent' : 'Interested students'}
          detail={role === 'student' ? 'Sent to trainer' : 'Ready for review'}
          iconName="users"
        />
        <KpiCard
          value={role === 'student' ? myRegisteredCount : totalRegistered}
          label={role === 'student' ? 'Registered events' : 'Registered students'}
          detail="Confirmed school roster"
          iconName="check"
        />
        <KpiCard value={allWarRooms.length ? `${allWarRooms.length} Live` : '—'} label="Live War Rooms" detail={allWarRooms.length ? `${allWarRooms.length} active team room(s)` : 'Not active yet'} iconName="flag" />
      </div>

      <div className="stack">
        {comps.map(c => {
          const compWars = allWarRooms.filter(x => x.comp === c.id);
          const mineWar = compWars[0] || null;
          const rq = warReq && warReq.comp === c.id;
          const past = warPast.find(p => p.comp === c.id);
          const cd = countdownParts(c.date, nowMs);
          const interestedList = c.interested || [];
          const registeredList = c.registered || [];
          const stuInterested = interestedList.find(x => x.name === stuName);
          const stuRegistered = registeredList.includes(stuName);
          const stuInCompWar = compWars.some(x => x.team?.includes(stuName));

          return (
            <div key={c.id} className="card comp-card">
              <div className="card-head" style={{ gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div className="inline" style={{ flexWrap: 'wrap', gap: 6 }}>
                    <h2 style={{ margin: 0 }}>{c.n}</h2>
                    <Chip kind="info">{c.kind}</Chip>
                    <Chip>{c.grades || 'Grades 5–10'}</Chip>
                    {compWars.length > 0 && <Chip kind="acc">{compWars.length} War Room{compWars.length > 1 ? 's' : ''} Live</Chip>}
                    {rq && !mineWar && <Chip kind="warn">HQ Requested War Room</Chip>}
                    {past && <Chip kind="good">Completed: {past.result}</Chip>}
                  </div>
                  <p className="muted small" style={{ marginTop: 4 }}>
                    {c.description || 'Inter-school robotics competition.'}
                  </p>
                </div>

                <div className="comp-clock-pill" title="Live countdown until competition">
                  <span className="small muted">Countdown</span>
                  <b>{cd.text}</b>
                </div>
              </div>

              <div className="comp-meta-row">
                <div><span className="small muted">Date</span><div><b>{dlabel(c.date)}</b></div></div>
                <div><span className="small muted">Venue</span><div><b>{c.venue}</b></div></div>
                <div><span className="small muted">Interest Deadline</span><div><b>{c.deadline ? dlabel(c.deadline) : 'Open'}</b></div></div>
                <div><span className="small muted">Interested</span><div><b>{interestedList.length} students</b></div></div>
                <div><span className="small muted">Registered</span><div><b>{registeredList.length} students</b></div></div>
              </div>

              {registeredList.length > 0 && (
                <div className="inline" style={{ marginTop: 10, flexWrap: 'wrap', gap: 6 }}>
                  <span className="small muted"><b>Registered Roster:</b></span>
                  {registeredList.map(n => <Chip key={n} kind="good">{n}</Chip>)}
                </div>
              )}

              <div className="inline" style={{ marginTop: 14, justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div className="inline" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {role === 'student' && (
                    <>
                      {stuRegistered && <Chip kind="good"><Icon name="check" /> You are Registered</Chip>}
                      {stuInterested && !stuRegistered && (
                        <Chip kind="info">Interest Sent ({stuInterested.preferredRole})</Chip>
                      )}
                      {stuInCompWar && (
                        <button className="btn sm pri" onClick={() => navigate('student', 'war')}>
                          Open War Room
                        </button>
                      )}
                      <button
                        className={`btn sm ${stuInterested ? '' : 'pri'}`}
                        onClick={() => {
                          setIRole(stuInterested?.preferredRole || COMP_ROLES[0]);
                          setIContact(stuInterested?.contact || '');
                          setINotes(stuInterested?.notes || '');
                          setInterestModal(c);
                        }}
                      >
                        {stuInterested ? 'Update My Interest' : 'Show Interest'}
                      </button>
                    </>
                  )}

                  {canManage && (
                    <>
                      <button className="btn sm" onClick={() => openEditModal(c)}>
                        <Icon name="pen" /> Edit & Notify
                      </button>
                      <button className="btn sm pri" onClick={() => openRegModal(c)}>
                        Interested ({interestedList.length}) · Register & War Room
                      </button>
                      {mineWar && (role === 'mentor' || role === 'admin') && (
                        <button className="btn sm" onClick={() => navigate(role, 'war')}>
                          Open Active War Room
                        </button>
                      )}
                      {role === 'hq' && !mineWar && !rq && (
                        <button
                          className="btn sm"
                          disabled={!!w}
                          onClick={() => mutate('/api/lms/war-room/push', { method: 'POST', body: { compId: c.id } }, 'Pushed request to school trainer.')}
                        >
                          Push War Room Request
                        </button>
                      )}
                    </>
                  )}
                </div>
                {c.updatedAt ? <span className="small muted">Updated {formatChatTime(c.updatedAt)}</span> : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Portal Modal: Create / Edit Competition (Trainer / Admin / HQ) */}
      {compModal && createPortal(
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setCompModal(null); }}>
          <div className="modal" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">
              <h2>{compModal.mode === 'edit' ? 'Update Competition Details' : 'Add Upcoming Competition'}</h2>
              <button className="iconbtn" onClick={() => setCompModal(null)} aria-label="Close"><Icon name="x" /></button>
            </div>
            <p className="muted small" style={{ marginBottom: 12 }}>
              Saving sends an instant notification & Show Interest pop-up alert to students, parents, and school management.
            </p>
            <div className="stack">
              <div>
                <label className="small muted">Competition Name</label>
                <input className="in" value={fName} onChange={e => setFName(e.target.value)} placeholder="e.g. Regional Autonomous Robo Cup 2027" />
              </div>
              <div className="fgrid">
                <div>
                  <label className="small muted">Competition Date</label>
                  <input type="date" className="in" value={fDate} onChange={e => setFDate(e.target.value)} />
                </div>
                <div>
                  <label className="small muted">Interest Deadline</label>
                  <input type="date" className="in" value={fDeadline} onChange={e => setFDeadline(e.target.value)} />
                </div>
              </div>
              <div className="fgrid">
                <div>
                  <label className="small muted">Venue / City</label>
                  <input className="in" value={fVenue} onChange={e => setFVenue(e.target.value)} placeholder="Chennai IIT Research Park" />
                </div>
                <div>
                  <label className="small muted">Category</label>
                  <input className="in" value={fKind} onChange={e => setFKind(e.target.value)} placeholder="Line follower / AI Robotics" />
                </div>
              </div>
              <div>
                <label className="small muted">Eligible Grades</label>
                <input className="in" value={fGrades} onChange={e => setFGrades(e.target.value)} placeholder="Grades 6–10" />
              </div>
              <div>
                <label className="small muted">Details & Challenge Brief</label>
                <textarea className="in" rows={3} value={fDesc} onChange={e => setFDesc(e.target.value)} placeholder="Explain track format, team size, and rules..." />
              </div>
            </div>
            <div className="inline" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <button className="btn" onClick={() => setCompModal(null)}>Cancel</button>
              <button className="btn pri" disabled={savingComp} onClick={submitComp}>
                {savingComp ? 'Saving…' : compModal.mode === 'edit' ? 'Save & Notify Everyone' : 'Publish & Notify Students'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Portal Modal: Student Show Interest */}
      {interestModal && createPortal(
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setInterestModal(null); }}>
          <div className="modal" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">
              <h2>Show Interest · {interestModal.n}</h2>
              <button className="iconbtn" onClick={() => setInterestModal(null)} aria-label="Close"><Icon name="x" /></button>
            </div>
            <p className="muted small" style={{ marginBottom: 12 }}>
              {dlabel(interestModal.date)} · {interestModal.venue} · Submit your details so your trainer can register you and invite you to the War Room.
            </p>
            <div className="stack">
              <div>
                <label className="small muted">Preferred Team Role</label>
                <select className="in" value={iRole} onChange={e => setIRole(e.target.value)}>
                  {COMP_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="small muted">Parent / Student Contact (optional)</label>
                <input className="in" value={iContact} onChange={e => setIContact(e.target.value)} placeholder="10-digit mobile number for updates" />
              </div>
              <div>
                <label className="small muted">Why do you want to join / Your strengths</label>
                <textarea className="in" rows={3} value={iNotes} onChange={e => setINotes(e.target.value)} placeholder="I built the 3-sensor PID line follower and want to help test turns." />
              </div>
            </div>
            <div className="inline" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <button className="btn" onClick={() => setInterestModal(null)}>Cancel</button>
              <button
                className="btn pri"
                onClick={async () => {
                  await mutate(
                    `/api/lms/competitions/${interestModal.id}/interest`,
                    {
                      method: 'POST',
                      body: {
                        name: stuName,
                        classCode: '7B',
                        preferredRole: iRole,
                        contact: iContact,
                        notes: iNotes
                      }
                    },
                    `Interest submitted for ${interestModal.n}! Your trainer will review and register you.`
                  );
                  setInterestModal(null);
                }}
              >
                Submit Interest
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Portal Modal: Trainer Register Students & Create War Room */}
      {regModal && createPortal(
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setRegModal(null); }}>
          <div className="modal" style={{ maxWidth: 640, maxHeight: '88vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div className="card-head">
              <h2>Manage Entries & War Room · {regModal.n}</h2>
              <button className="iconbtn" onClick={() => setRegModal(null)} aria-label="Close"><Icon name="x" /></button>
            </div>

            <div className="subcard" style={{ marginBottom: 12 }}>
              <b>1. Collected Student Interest Responses ({(regModal.interested || []).length})</b>
              {(regModal.interested || []).length === 0 ? (
                <p className="muted small" style={{ marginTop: 4 }}>No students have clicked Show Interest yet. You can still select students from Class 7B below.</p>
              ) : (
                <div className="stack" style={{ marginTop: 8 }}>
                  {regModal.interested.map((it, idx) => (
                    <div key={idx} className="row" style={{ alignItems: 'flex-start' }}>
                      <div>
                        <b>{it.name}</b> <span className="small muted">({it.classCode} · {it.preferredRole}) · {formatChatTime(it.ts, it.at)}</span>
                        {it.notes && <div className="small muted">{it.notes}</div>}
                        {it.contact && <div className="small muted">Contact: {it.contact}</div>}
                      </div>
                      <Chip kind={(regModal.registered || []).includes(it.name) ? 'good' : 'info'}>
                        {(regModal.registered || []).includes(it.name) ? <><Icon name="check" /> Registered</> : 'Interested'}
                      </Chip>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="subcard" style={{ marginBottom: 12 }}>
              <b>2. Select Students to Register ({regSel.length} selected)</b>
              <div className="inline" style={{ flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {Array.from(new Set([...(regModal.interested || []).map(x => x.name), ...roster7B.map(s => s.name)])).map(name => {
                  const active = regSel.includes(name);
                  const interestedMatch = (regModal.interested || []).some(x => x.name === name);
                  return (
                    <button
                      key={name}
                      type="button"
                      className={`btn sm ${active ? 'pri' : ''}`}
                      onClick={() => setRegSel(prev => prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name])}
                    >
                      {active && <Icon name="check" />} {name} {interestedMatch && <Icon name="star" />}
                    </button>
                  );
                })}
              </div>
              <p className="small muted inline" style={{ marginTop: 6, gap: 4 }}>
                <Icon name="star" /> indicates students who submitted Show Interest. Register up to 6 students per War Room.
              </p>
            </div>

            <div className="fgrid">
              <div>
                <label className="small muted">3. War Room Team Name</label>
                <input className="in" value={warTeamName} onChange={e => setWarTeamName(e.target.value)} placeholder="e.g. Team Alpha / Squad 2" />
              </div>
              <div>
                <label className="small muted">4. Practice Focus</label>
                <input className="in" value={warFocus} onChange={e => setWarFocus(e.target.value)} placeholder="e.g. Sub-7s PID line calibration & obstacle turn drills" />
              </div>
            </div>

            <div className="inline" style={{ justifyContent: 'flex-end', marginTop: 14, flexWrap: 'wrap', gap: 8 }}>
              <button className="btn" onClick={() => setRegModal(null)}>Close</button>
              <button className="btn" onClick={handleRegisterSelected}>
                Register Selected ({regSel.length})
              </button>
              <button
                className="btn pri"
                disabled={!!w}
                title={w ? 'Another War Room is currently live — close it first' : ''}
                onClick={handleCreateWarRoom}
              >
                {w ? 'War Room Already Live' : 'Create War Room for Registered Team'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
