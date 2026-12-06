import React, { useState } from 'react';
import { useLms } from '../context/LmsContext';
import {
  Chip, AiTag, PageHead, GCard, DonutChart, HBarList, SliderBar, RadarChart, KpiCard
} from '../components/Charts';
import { ScheduleView, InboxView } from '../components/SharedViews';
import { RecordingsView } from '../components/RecordingsLeaderboardWar';
import { NewsletterView } from '../components/NewsletterView';
import {
  SKILLS, ME_NAME, MENTOR_NAME, LANGS, greet, first, dlabel, ord,
  consentOn, attRate, forName, riskOf, weakest, digest, digestPlain, studentWatchState
} from '../utils/helpers';

const HOME_ACT = [
  'Ask them to point out sensors at home: a lift button, an automatic door, a phone screen. How does each one “see”?',
  'Spin a toy car’s wheels by hand. Which side is stronger? Ask why a robot would drift.',
  'Ask them to teach you a loop using a daily routine: “repeat brush teeth 2 times a day”.',
  'Play “if this, then that” at dinner. If the glass is empty, then what? Make three rules.',
  'Ask them to explain a bug they fixed. Explaining it out loud is the best practice.',
  'Build something together from cardboard and tape, then test and improve it twice.'
];

export function ParentViews() {
  const {
    user, state, view, navigate, roster7B, meStudent, mutate, confirm, showToast, copyText, setModal
  } = useLms();
  const currentView = view.parent || 'home';
  const [plang, setPlang] = useState('en');
  const [pq, setPq] = useState('');

  if (currentView === 'schedule') return <ScheduleView />;
  if (currentView === 'newsletter') return <NewsletterView />;
  if (currentView === 'messages') return <InboxView />;
  if (currentView === 'recordings') return <RecordingsView />;

  const course = state?.course || { modules: [] };
  const allLessons = course.modules.flatMap(m => m.lessons);
  const courseProg = allLessons.length ? Math.round((allLessons.filter(l => l.done).length / allLessons.length) * 100) : 0;
  const lv = Math.floor(meStudent.xp / 400) + 1;
  const consents = state?.consents || [];
  const submissions = state?.submissions || [];
  const assignments = state?.assignments || [];
  const teams = state?.teams || [];
  const recs = state?.recordings || [];
  const watch = state?.watch || {};
  const kv = state?.kv || {};
  const dataRequests = state?.dataRequests || [];
  const g5 = submissions.find(s => s.id === 'g5');
  const g2 = submissions.find(s => s.id === 'g2');
  const stuDisplayName = meStudent?.name || 'Student';
  const schoolDisplayName = user?.schoolName || state?.schools?.[0]?.name || 'Partner School';
  const clsDisplay = meStudent?.class_code ? `Class ${meStudent.class_code}` : 'Enrolled';
  const extCount = submissions.filter(s => s.ext && s.who === stuDisplayName).length;
  const quizStr = kv.quiz?.graded ? `${kv.quiz.score} of 3` : 'No quiz taken yet this week';

  /* ---------- HOME (BENTO) ---------- */
  if (currentView === 'home') {
    const att = [...(meStudent.attendance_history || '')];
    const pc = c => att.filter(x => x === c).length;

    return (
      <div className="wrap">
        <PageHead bento title={`${greet()}, ${first(user.name)}`} subtitle={`Here is how ${first(stuDisplayName)} is doing. ${clsDisplay} · ${schoolDisplayName}.`} />
        <div className="bento">
          <div className="c8">
            <GCard title="This week in plain words" go="report" tip="Written from real progress and attendance">
              <p style={{ fontSize: 16, lineHeight: 1.65, maxWidth: '70ch' }}>{digestPlain(meStudent, kv, extCount)}</p>
              <div className="inline" style={{ marginTop: 16 }}>
                {consentOn(consents, 'msg') ? <Chip kind="good">Also sent by WhatsApp</Chip> : <Chip>Shown in the app only</Chip>}
                <button className="btn" onClick={() => navigate('parent', 'messages')}>Message the trainer</button>
              </div>
            </GCard>
          </div>

          <div className="c4">
            <section className="gcard">
              <div className="gh"><h2>Course completion<span className="inf">i</span></h2></div>
              <div className="nums">
                <div><b>{courseProg}%</b><span>Complete</span></div>
                <div style={{ textAlign: 'right' }}><b>Level {lv}</b><span>{meStudent.xp} XP</span></div>
              </div>
              <SliderBar pct={courseProg} tip={`${courseProg}%`} />
              <p className="fn">Quiz average {meStudent.quiz_avg}%.</p>
            </section>
          </div>

          <div className="c4">
            <GCard title="Attendance" tip="Present, late and absent">
              <DonutChart
                segments={[
                  { l: 'Present', v: pc('P'), c: '#6CCB7D' },
                  { l: 'Late', v: pc('L'), c: '#F6C253' },
                  { l: 'Absent', v: pc('A'), c: '#F28C86' }
                ]}
                center={`${attRate(meStudent)}%`}
                label="Last 8 sessions"
              />
            </GCard>
          </div>

          <div className="c4">
            <GCard title="Skills" tip="Skill scores out of 100">
              <HBarList items={SKILLS.map((s, i) => [s, meStudent.sk[i]])} format={v => `${v}%`} />
            </GCard>
          </div>

          <div className="c4">
            <GCard title="Recent results" go="report">
              <div className="list">
                <div className="row"><span>Traffic light circuit</span><b>{g5?.grade ? `${g5.grade.total} of 12` : 'Waiting'}</b></div>
                <div className="row"><span>Obstacle avoider sketch</span><b>{g2?.grade ? `${g2.grade.total} of 12` : 'Waiting'}</b></div>
                <div className="row"><span>Quiz</span><span className="small">{quizStr}</span></div>
              </div>
            </GCard>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- HELP AT HOME ---------- */
  if (currentView === 'coach') {
    if (!consentOn(consents, 'ai')) {
      return (
        <div className="wrap">
          <PageHead title="Help at home" subtitle="Plain-language answers about Aadhav." right={<div className="inline"><AiTag /><button className="btn sm ghost" onClick={() => setModal({ type: 'aiInfo' })}>How this works</button></div>} />
          <div className="card"><h2>AI features are switched off</h2><p className="muted" style={{ marginTop: 6 }}>You turned off AI features in the consent centre. You can switch them on again at any time.</p></div>
        </div>
      );
    }

    const w = weakest(meStudent.sk);
    const ws = SKILLS[w[0]];
    const r = riskOf(meStudent, roster7B, consents);
    const warRooms = state?.warRooms?.length ? state.warRooms : (state?.war ? [state.war] : []);
    const myWar = warRooms.find(w => w.team?.includes(ME_NAME)) || null;
    const comps = state?.competitions || [];
    const comp = myWar ? comps.find(c => c.id === myWar.comp) : null;
    const wrPct = myWar && myWar.list?.length ? Math.round((myWar.list.filter(x => x.done).length / myWar.list.length) * 100) : 0;

    const answer = q => {
      if (q === 'doing') return digest(plang, meStudent, kv);
      if (q === 'home') return `Aadhav’s lowest skill is ${ws}. Try this at home, about 10 minutes: ${HOME_ACT[w[0]]} You do not need to know robotics. Asking “why?” is enough. Second idea: ${HOME_ACT[w[1]]}`;
      if (q === 'ask') return 'Three good questions this week: 1) “What did your robot do today that surprised you?” 2) “What bug did you fix, and how?” 3) “What would you change in your project if you had one more hour?” Open questions like these build confidence more than asking about marks.';
      if (q === 'risk') return r ? `Aadhav’s early-warning level is ${r.level.toLowerCase()} (${r.score} of 100). ${r.f.length ? `Reasons: ${r.f.map(x => x[1].toLowerCase()).join('; ')}.` : 'Nothing is flagged.'} This is a simple, explainable score. It is a prompt for a conversation, not a judgement.` : 'Progress insights are switched off in your consent centre, so there is no early-warning score.';
      if (q === 'comp') return myWar && comp ? `Aadhav is on the team${myWar.teamName ? ` (${myWar.teamName})` : ''} for ${comp.n} (${Math.round((new Date(comp.date) - new Date('2026-11-27')) / 864e5)} days to go). The team is ${wrPct}% ready. Please sign the permission slip when the school sends it.` : 'Aadhav is not on a competition team right now. When a War Room opens, you will be told.';
      return '';
    };

    const Q = [['doing', 'How is Aadhav doing?'], ['home', 'How can I help at home?'], ['ask', 'What should I ask him?'], ['risk', 'Is Aadhav at risk?'], ['comp', 'Competition team?']];

    return (
      <div className="wrap">
        <PageHead
          title="Help at home"
          subtitle="Plain-language answers about Aadhav, and simple things you can do together. No robotics knowledge needed."
          right={
            <div className="inline">
              <AiTag />
              <button className="btn sm ghost" onClick={() => setModal({ type: 'aiInfo' })}>How this works</button>
              <div className="seg">
                {LANGS.map(([k, l]) => (
                  <button key={k} className={plang === k ? 'on' : ''} onClick={() => setPlang(k)}>{l}</button>
                ))}
              </div>
            </div>
          }
        />
        <div className="card stack">
          <div className="chips-row">
            {Q.map(([k, l]) => (
              <button key={k} style={pq === k ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined} onClick={() => setPq(k)}>{l}</button>
            ))}
          </div>
          <div className="aib" aria-live="polite" style={{ whiteSpace: 'pre-line' }}>
            {pq ? answer(pq) : <span className="muted">Pick a question above.</span>}
          </div>
          <p className="small muted">Answers are written from Aadhav’s own results. The weekly summary is available in English, Tamil, Kannada, Telugu and Malayalam. You can switch AI features off in the consent centre.</p>
        </div>
      </div>
    );
  }

  /* ---------- TERM REPORT ---------- */
  if (currentView === 'report') {
    const weak = SKILLS[meStudent.sk.indexOf(Math.min(...meStudent.sk))];
    const sorted = [...roster7B].sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name));
    const myRank = sorted.findIndex(x => x.me) + 1;
    const prev = [...roster7B].map(s => ({ n: s.name, v: s.xp - s.week_xp })).sort((a, b) => b.v - a.v || a.n.localeCompare(b.n));
    const chg = prev.findIndex(p => p.n === ME_NAME) + 1 - myRank;
    const visRecs = recs.filter(r => r.pub);
    const doneRecs = visRecs.filter(r => studentWatchState(r, watch) === 'Completed').length;

    const copyRep = () => {
      const txt = `Robogenesis term report\n${stuDisplayName}, ${clsDisplay}, ${schoolDisplayName}\nProgress ${courseProg}% · Attendance ${attRate(meStudent)}% · Quiz average ${meStudent.quiz_avg}%\nSkills: ${SKILLS.map((s, i) => `${s} ${meStudent.sk[i]}`).join(', ')}`;
      copyText(txt, 'Term report');
    };

    return (
      <div className="wrap">
        <PageHead title="Term report" subtitle={`${clsDisplay} · ${schoolDisplayName}`} right={<button className="btn" onClick={copyRep}>Copy report</button>} />
        <div className="card">
          <div className="inline" style={{ gap: 14 }}>
            <span className="avatar" style={{ width: 52, height: 52, fontSize: 18 }}>{stuDisplayName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'ST'}</span>
            <div><h2>{stuDisplayName}</h2><div className="muted small">{course?.title || 'Robotics Track'} · {schoolDisplayName}</div></div>
          </div>
          <div className="grid g4" style={{ marginTop: 14 }}>
            <KpiCard value={`${courseProg}%`} label="Course complete" iconName="book" />
            <KpiCard value={`${attRate(meStudent)}%`} label="Attendance" iconName="cal" />
            <KpiCard value={`${meStudent.quiz_avg}%`} label="Quiz average" iconName="check" />
            <KpiCard value={`Level ${lv}`} label={`${meStudent.xp} XP`} iconName="bolt" />
          </div>
        </div>

        <div className="grid g2">
          <div className="card">
            <h2>Skills</h2>
            <RadarChart values={meStudent.sk} size={260} />
          </div>
          <div className="stack">
            <div className="card">
              <h2>Work handed in</h2>
              <div className="list">
                <div className="row"><span>Traffic light project</span><b>{g5?.grade ? `${g5.grade.total} of 12` : '10 of 12'}</b></div>
                {assignments.filter(a => forName(a, ME_NAME, teams)).map(a => {
                  const sub = a.sid ? submissions.find(s => s.id === a.sid) : null;
                  return (
                    <div key={a.id} className="row">
                      <span>{a.title}</span>
                      <b>{sub?.grade ? `${sub.grade.total} of 12` : a.sid ? 'Submitted' : `Due ${dlabel(a.due)}`}</b>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card">
              <h2>Trainer’s note</h2>
              <p>{g2?.grade?.comment || 'Aadhav is steady and curious. He is quick with sensor ideas and is building confidence with code.'}</p>
              <p className="small muted" style={{ marginTop: 8 }}>Suggested focus at home: {weak}.</p>
            </div>

            <div className="card">
              <h2>Class standing</h2>
              {consentOn(consents, 'board') ? (
                <>
                  <p style={{ marginTop: 6 }}>
                    <b>{ord(myRank)} of {roster7B.length}</b> in Class 7B for XP{' '}
                    {chg !== 0 && <span className={`chg ${chg > 0 ? 'up' : 'dn'}`}>{chg > 0 ? '▲' : '▼'} {Math.abs(chg)} this week</span>}
                  </p>
                  <p className="small muted" style={{ marginTop: 4 }}>Classmates see only first names and XP.</p>
                </>
              ) : (
                <p className="muted small">The class leaderboard is off in your consent settings, so Aadhav’s rank is not shown.</p>
              )}
            </div>

            <div className="card">
              <h2>Class recordings</h2>
              <p style={{ marginTop: 6 }}><b>{doneRecs} of {visRecs.length}</b> watched by Aadhav</p>
              <div className={`bar ${doneRecs === visRecs.length ? 'good' : ''}`} style={{ margin: '8px 0 4px' }}>
                <i style={{ width: `${visRecs.length ? Math.round((doneRecs / visRecs.length) * 100) : 0}%` }} />
              </div>
              <p className="small muted">Recordings show the screen and the trainer’s voice only.</p>
            </div>

            <div className="card">
              <h2>Certificates</h2>
              <p><Chip kind="good">Level 1: Foundations</Chip> Verification code RG-L1-7F3K29</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- CONSENT CENTRE ---------- */
  const toggleConsent = c => {
    const doToggle = async () => {
      const was = c.on;
      await mutate(`/api/lms/consents/${c.id}/toggle`, { method: 'POST', body: { enabled: !was } }, !was ? 'Consent given' : 'Consent withdrawn. That use stops now.', {
        undo: () => mutate(`/api/lms/consents/${c.id}/toggle`, { method: 'POST', body: { enabled: was } }, 'Change undone')
      });
    };
    if (c.on) {
      confirm({
        title: `Withdraw consent for “${c.t}”?`,
        body: 'This use of your child’s data stops right away. You can turn it back on at any time.',
        ok: 'Withdraw consent',
        danger: true
      }, doToggle);
    } else {
      doToggle();
    }
  };

  const requestData = kind => {
    confirm({
      title: kind === 'export' ? 'Request a data export?' : 'Request erasure of Aadhav’s data?',
      body: kind === 'export'
        ? 'We prepare a copy of everything held about your child and send it to you.'
        : 'Erasure removes your child’s records from the program. Some records the school must keep by law are retained. This request is logged and reviewed by the school.',
      ok: kind === 'export' ? 'Request export' : 'Request erasure',
      danger: kind !== 'export'
    }, () => mutate('/api/lms/data-requests', { method: 'POST', body: { kind } }, kind === 'export' ? 'Data export recorded' : 'Erasure request recorded'));
  };

  return (
    <div className="wrap">
      <PageHead title="Consent centre" subtitle="You decide how Aadhav’s data is used. Each purpose is separate and you can withdraw at any time." />
      <div className="card">
        <div className="list">
          {consents.map(c => (
            <div key={c.id} className="row">
              <div>
                <b>{c.t}</b> {c.req && <Chip>Required</Chip>}
                <div className="muted small" style={{ maxWidth: 560 }}>{c.d}</div>
              </div>
              <button
                className={`tog ${c.on ? 'on' : ''}`}
                role="switch"
                aria-checked={c.on}
                aria-label={c.t}
                disabled={c.req}
                title={c.req ? 'Needed to run the course' : ''}
                onClick={() => toggleConsent(c)}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Your data rights</h2>
        <p className="muted small" style={{ margin: '4px 0 12px' }}>Requests are tracked and answered by the school and Robogenesis.</p>
        <div className="inline">
          <button className="btn" onClick={() => requestData('export')}>Request a copy of Aadhav’s data</button>
          <button className="btn" onClick={() => requestData('erase')}>Request erasure</button>
        </div>
        {dataRequests.length > 0 && (
          <div className="list" style={{ marginTop: 12 }}>
            {dataRequests.map(r => (
              <div key={r.id} className="row">
                <span>{r.kind}</span>
                <span className="small muted">{r.requested_at}</span>
                <Chip kind="info">{r.status}</Chip>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
