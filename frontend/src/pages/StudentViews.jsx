import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLms } from '../context/LmsContext';
import { Icon } from '../utils/icons';
import {
  Chip, AiTag, PageHead, GCard, DonutChart, HBarList, ColChart, SegmentedBar, SliderBar, DateTile
} from '../components/Charts';
import {
  ScheduleView, InboxView
} from '../components/SharedViews';
import {
  RecordingsView, LeaderboardView, WarRoomView, CompetitionsView
} from '../components/RecordingsLeaderboardWar';
import { NewsletterView } from '../components/NewsletterView';
import { ProjectLibraryView, SubmissionMediaGallery } from '../components/ProjectLibraryView';
import {
  TODAY, SKILLS, ME_NAME, MENTOR_NAME, dlabel, dparts, greet, first, hash, avg,
  consentOn, forName, assignStatus, studentWatchState, daysTo, weakest, formatChatTime
} from '../utils/helpers';
import { createSim, stepSim, sensorPoints, SIM_N } from '../utils/rgsim';
import { useFocusTrap } from '../utils/focusTrap';
import { CartoonAvatar } from '../utils/cartoonAvatars';

const QZ = [
  { q: 'Over a black line, an IR sensor usually reads…', o: ['More reflected light than over white floor', 'Less reflected light than over white floor', 'Exactly the same as white floor', 'Nothing at all'], a: 1, e: 'Black absorbs infrared light, so less bounces back and the number is lower.' },
  { q: 'Which Arduino call reads an analog sensor value?', o: ['digitalWrite()', 'delay()', 'analogRead()', 'pinMode()'], a: 2, e: 'analogRead() returns 0 to 1023. digitalWrite() sends a signal out instead.' },
  { q: 'Only the RIGHT sensor sees the line. The robot should…', o: ['Turn left', 'Turn right, toward the line', 'Reverse', 'Stop'], a: 1, e: 'The line is on the right, so steer right to bring it back under the centre sensor.' }
];

const BUDDY_LESSON = {
  'Why does black read lower?': 'The sensor shines infrared light and measures what comes back. Black surfaces absorb it, so less returns. Less light means a smaller number.',
  'What is a threshold?': 'A threshold is the cut-off number. In the explorer above, anything below it counts as "line" and anything above counts as "floor". Try 520.',
  'Hint for question 3': 'Picture the robot from above. If the line is under its right sensor, which way must the robot drift to bring the line back to the middle?'
};

const PARTS = ['Controller board', 'Left motor', 'Right motor', 'Left wheel', 'Right wheel', 'Caster ball', 'IR sensor array', 'Battery pack', 'Chassis plate', 'Jumper wires', 'Power switch', 'USB cable', 'Screw pack', 'Spare sensor'];
const STAGES = ['Chassis', 'Motors', 'Sensors', 'Controller', 'First test'];

const SYMP = {
  nomove: ['Robot does not move', [['Battery empty or switch off', 0.32, ['Check that the power switch is on', 'Swap in a charged battery pack']], ['A motor wire is loose', 0.28, ['Press each motor plug in firmly', 'Wiggle each wire. Does the motor twitch?']], ['Speed is set to zero in your code', 0.24, ['Look at your base speed value', 'Upload the code again']], ['Motor driver is not enabled', 0.16, ['Check the enable pins on the driver board']]]],
  drift: ['Drives to one side', [['One motor is stronger than the other', 0.36, ['Run each motor alone at the same speed', 'Add a small trim to the stronger side']], ['A wheel rubs the chassis', 0.26, ['Spin each wheel by hand. Does it spin freely?', 'Add a washer between wheel and chassis']], ['Caster ball is stuck', 0.2, ['Roll the robot by hand on the floor']], ['Wheels are different sizes', 0.18, ['Compare both wheels side by side']]]],
  wobble: ['Wobbles on curves', [['Turn strength is too high', 0.34, ['Lower turn strength by 0.1', 'Test again on the same curve']], ['Base speed is too fast for the curve', 0.28, ['Lower base speed by 10%']], ['Sensors are too far from the floor', 0.22, ['Lower the sensor bar to about 5 mm from the floor']], ['Sensor threshold is wrong', 0.16, ['Redo calibration in My robot']]]],
  lose: ['Loses the line', [['Sensor threshold is wrong', 0.34, ['Take new floor and line readings in this room', 'Set the threshold halfway between them']], ['Speed is too high for the curve', 0.26, ['Lower base speed by 10%', 'Try the tightest curve first']], ['Sensors are too high above the floor', 0.2, ['Lower the sensor bar to about 5 mm']], ['Your rules are in the wrong order', 0.2, ['Put the “line on the left” and “line on the right” rules before “go forward”']]]],
  stop: ['Stops at random', [['A battery wire is loose', 0.34, ['Check battery clip and wire', 'Gently pull each wire. Does it hold?']], ['Motors draw too much current and reset the board', 0.3, ['Use a fully charged battery', 'Lower the speed']], ['Code reaches the end of a loop', 0.22, ['Check your loop has no exit by mistake']], ['Controller overheats', 0.14, ['Let it rest and check for shorts']]]],
  slow: ['Moves too slowly', [['Base speed is set low', 0.38, ['Raise base speed by 10 and test']], ['Battery is weak', 0.28, ['Swap in a charged pack']], ['Wheels rub or catch', 0.22, ['Spin the wheels by hand']], ['Heavy extra parts', 0.12, ['Remove anything you do not need']]]]
};

const PLAN_ACT = [
  ['Take 5 floor and 5 line readings with your IR sensor in My robot', 12, 'robot'],
  ['Run each motor at three speeds and note which wheel is stronger', 10, 'robot'],
  ['Rewrite a repeated set of moves as a loop in Scratch or Arduino', 15, 'work'],
  ['Write if and else rules for a robot that avoids a wall, then test them', 15, 'work'],
  ['Use the Robot Doctor on one symptom and write down the fix', 12, 'robot'],
  ['Check wheel alignment and cable routing, then take a photo', 10, 'robot']
];

const SOFT = [
  ['Tinkercad', 'Circuits or 3D models'],
  ['Arduino IDE', 'Code for your board'],
  ['Scratch', 'Block programs'],
  ['MakeCode', 'micro:bit or Arcade'],
  ['Fusion 360', '3D design'],
  ['Python or Replit', 'Code projects'],
  ['Other', 'Any other tool']
];

const ACT_OPTS = [['forward', 'Go forward'], ['left', 'Turn left'], ['right', 'Turn right'], ['sharpL', 'Sharp left'], ['sharpR', 'Sharp right'], ['toward', 'Turn toward last line seen'], ['stop', 'Stop']];
const SEL_OPTS = [['line', 'sees line'], ['floor', 'sees floor'], ['any', 'anything']];
const CHALLENGES = {
  rookie: { t: 'Rookie lap', limit: 25, lostMax: 2, xp: 150, badge: 'line', d: 'Finish one lap in 25 s or less. Up to 2 lost-line moments are allowed.' },
  pro: { t: 'Pro lap', limit: 7.5, lostMax: 0, xp: 250, badge: 'pro', d: 'Finish one lap in 7.5 s or less without losing the line.' }
};
const DEFAULT_RULES = () => [
  { L: 'floor', C: 'line', R: 'floor', act: 'forward' },
  { L: 'line', C: 'any', R: 'floor', act: 'left' },
  { L: 'floor', C: 'any', R: 'line', act: 'right' },
  { L: 'line', C: 'line', R: 'line', act: 'forward' },
  { L: 'floor', C: 'floor', R: 'floor', act: 'toward' }
];

function SimulatorModal({ onClose }) {
  const { state, mutate, showToast } = useLms();
  const modalRef = useRef(null);
  const canvasRef = useRef(null);
  useFocusTrap(modalRef, true, onClose);
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [base, setBase] = useState(45);
  const [k, setK] = useState(0.7);
  const [track, setTrack] = useState('oval');
  const [chKey, setChKey] = useState('rookie');
  const [mul, setMul] = useState(1);
  const [running, setRunning] = useState(false);
  const [hud, setHud] = useState({ t: 0, pct: 0, lost: 0, sens: [false, false, false], ruleIdx: -1 });
  const [result, setResult] = useState(null);
  const [hint, setHint] = useState('Press Run to test your program. I will look at what happened and suggest one change.');

  const simRef = useRef(null);
  const rafRef = useRef(0);
  const accRef = useRef(0);
  const lastRef = useRef(0);
  const doneChallenge = state?.kv?.doneChallenge || {};

  const drawSim = () => {
    const cv = canvasRef.current;
    const s = simRef.current;
    if (!cv || !s) return;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 640, 400);
    g.fillStyle = '#E8ECEF';
    g.fillRect(0, 0, 640, 400);
    g.strokeStyle = 'rgba(16,27,38,.07)';
    g.lineWidth = 1;
    for (let x = 0; x <= 640; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 400); g.stroke(); }
    for (let y = 0; y <= 400; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(640, y); g.stroke(); }
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#17222D';
    g.beginPath();
    s.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.stroke();

    const p0 = s.pts[0], p1 = s.pts[1], a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    g.save(); g.translate(p0[0], p0[1]); g.rotate(a); g.fillStyle = '#fff'; g.fillRect(-2, -14, 4, 28); g.restore();

    if (s.trail.length > 1) {
      g.strokeStyle = 'rgba(242,92,31,.55)';
      g.lineWidth = 2;
      g.beginPath();
      s.trail.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.stroke();
    }

    g.save(); g.translate(s.x, s.y); g.rotate(s.th);
    g.fillStyle = '#10161C'; g.fillRect(-9, -15, 18, 5); g.fillRect(-9, 10, 18, 5);
    g.fillStyle = '#00B4D8'; g.beginPath();
    if (g.roundRect) g.roundRect(-12, -10, 26, 20, 5); else g.rect(-12, -10, 26, 20);
    g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(14, 0); g.lineTo(8, -4); g.lineTo(8, 4); g.closePath(); g.fill();
    g.restore();

    const sp = sensorPoints(s);
    sp.forEach((p, i) => {
      g.beginPath(); g.arc(p[0], p[1], 3.2, 0, 7);
      g.fillStyle = s.sens[i] ? '#00B4D8' : '#fff'; g.fill();
      g.strokeStyle = '#17222D'; g.lineWidth = 1.5; g.stroke();
    });
  };

  const resetSim = (trk = track) => {
    cancelAnimationFrame(rafRef.current);
    setRunning(false);
    simRef.current = createSim({ kind: trk, rules, base, k });
    accRef.current = 0;
    setResult(null);
    setHud({ t: 0, pct: 0, lost: 0, sens: [false, false, false], ruleIdx: -1 });
    drawSim();
  };

  useEffect(() => {
    resetSim(track);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const computeHint = (s, ch, pass) => {
    const swapped = rules.findIndex(r => (r.L === 'line' && r.R === 'floor' && (r.act === 'right' || r.act === 'sharpR')) || (r.R === 'line' && r.L === 'floor' && (r.act === 'left' || r.act === 'sharpL')));
    if (swapped >= 0) return pass ? `It passed, but rule ${swapped + 1} steers away from the line. That only works at low speed.` : `Rule ${swapped + 1} steers away from the line. If the line is on the left, turn left.`;
    if (s.failed && s.reason.startsWith('The robot left')) return s.lostPattern && !s.lostPattern.some(Boolean) ? 'When it lost the line, all three sensors saw the floor. Add a rule for floor, floor, floor with "Turn toward last line seen".' : 'It slipped off at speed. Lower the speed a little or raise turn strength so corrections are stronger.';
    if (s.failed) return 'The robot never completed a lap. Check that a rule moves it forward when the centre sensor sees the line.';
    if (s.done && s.lost > ch.lostMax) return `It finished but lost the line ${s.lost} times. Raise turn strength or reduce speed by about 20.`;
    if (s.done && s.t > ch.limit) return `Clean driving. You are ${(s.t - ch.limit).toFixed(1)} s over the limit, so raise the speed slider.`;
    if (pass && chKey === 'rookie') return 'Nice work. Try the Pro lap: it needs a higher speed and stronger turns.';
    if (pass) return 'Pro lap complete. Try the Wave track, or break the program on purpose to see which rule matters most.';
    return 'Good run.';
  };

  useEffect(() => {
    if (!running) return;
    lastRef.current = performance.now();
    const loop = ts => {
      const s = simRef.current;
      if (!s) return;
      const dt = Math.min(0.05, (ts - lastRef.current) / 1000);
      lastRef.current = ts;
      accRef.current += dt * 60 * mul;
      let n = Math.floor(accRef.current);
      accRef.current -= n;
      while (n-- > 0 && !s.done && !s.failed) stepSim(s, 1 / 60);
      drawSim();
      setHud({
        t: s.t,
        pct: Math.max(0, Math.min(100, Math.round((s.progress / SIM_N) * 100))),
        lost: s.lost,
        sens: s.sens.slice(),
        ruleIdx: s.ruleIdx
      });
      if (s.done || s.failed) {
        setRunning(false);
        const ch = CHALLENGES[chKey];
        const pass = s.done && s.t <= ch.limit && s.lost <= ch.lostMax;
        setResult({ pass, failed: s.failed, reason: s.reason, t: s.t, lost: s.lost, done: s.done, xpAwarded: 0, badgeEarned: null });
        setHint(computeHint(s, ch, pass));
        if (pass && !doneChallenge[chKey]) {
          const bTitle = ((state?.badges || []).find(b => b.id === ch.badge) || {}).t || ch.badge;
          mutate('/api/lms/lab/complete', {
            method: 'POST',
            body: { challenge: chKey, lapTime: s.t.toFixed(1), lostCount: s.lost }
          }).then(res => {
            if (res?.awarded) {
              setResult(r => (r ? { ...r, xpAwarded: res.awarded, badgeEarned: bTitle } : r));
              showToast(`Challenge complete: +${res.awarded} XP`);
            }
          });
        }
      } else {
        rafRef.current = requestAnimationFrame(loop);
      }
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [running, mul, chKey]);

  const toggleRun = () => {
    if (running) { setRunning(false); return; }
    const s = simRef.current;
    if (!s || s.done || s.failed || s.t > 0) {
      simRef.current = createSim({ kind: track, rules, base, k });
      accRef.current = 0;
      setResult(null);
    } else {
      s.rules = rules; s.base = base; s.k = k;
    }
    setRunning(true);
  };

  const ch = CHALLENGES[chKey];
  const badges = state?.badges || [];
  const badgeTitle = (badges.find(b => b.id === ch.badge) || {}).t || ch.badge;

  return createPortal(
    <div className="overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={modalRef} className="modal" style={{ maxWidth: 1060 }} role="dialog" aria-modal="true" aria-label="Robotics lab simulator">
        <div className="card-head">
          <div>
            <h2>Robotics lab · 3-sensor line follower</h2>
            <p className="muted small">Program a three-sensor line follower, then test it on the track. Rules are checked top to bottom; the first match wins.</p>
          </div>
          <div className="inline">
            <Chip kind={doneChallenge.rookie ? 'good' : ''}>{doneChallenge.rookie ? 'Rookie lap done' : 'Rookie lap open'}</Chip>
            <button className="btn sm" onClick={onClose}>Close</button>
          </div>
        </div>

        <div className="lab">
          <div className="stack">
            <div className="stage">
              <canvas ref={canvasRef} width={640} height={400} role="img" aria-label="Top-down view of the line follower robot on the track" />
              <div className="hud">
                <span className="chip tab">{hud.t.toFixed(1)} s</span>
                <span className="chip tab">Lap {hud.pct}%</span>
                <span className="chip tab">Lost line {hud.lost}</span>
              </div>
            </div>

            <div className="card">
              <div className="inline" style={{ justifyContent: 'space-between' }}>
                <div className="inline">
                  <button className="btn pri" onClick={toggleRun}>
                    {running ? 'Pause' : <><Icon name="play" /> Run</>}
                  </button>
                  <button className="btn" onClick={() => resetSim(track)}>Reset</button>
                  <div className="seg" role="group" aria-label="Simulation speed">
                    {[1, 2, 4].map(m => (
                      <button key={m} className={mul === m ? 'on' : ''} onClick={() => setMul(m)}>{m}x</button>
                    ))}
                  </div>
                </div>
                <div className="sens" aria-label="Sensor readings">
                  <span className="small muted">Sensors</span>
                  {hud.sens.map((on, i) => <i key={i} className={on ? 'on' : ''} />)}
                </div>
              </div>
            </div>

            <div className="card">
              <h2>Program</h2>
              <div className="stack" style={{ marginTop: 10 }}>
                {rules.map((r, i) => (
                  <div key={i} className={`rule ${running && hud.ruleIdx === i ? 'hit' : ''}`}>
                    <b className="mono">{i + 1}</b>
                    {['L', 'C', 'R'].map(f => (
                      <label key={f}>
                        {{ L: 'Left', C: 'Centre', R: 'Right' }[f]}
                        <select aria-label={`Rule ${i + 1} ${{ L: 'Left', C: 'Centre', R: 'Right' }[f]} sensor`} value={r[f]} onChange={e => setRules(rs => rs.map((x, idx) => idx === i ? { ...x, [f]: e.target.value } : x))}>
                          {SEL_OPTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                        </select>
                      </label>
                    ))}
                    <label>
                      Then
                      <select aria-label={`Rule ${i + 1} action`} value={r.act} onChange={e => setRules(rs => rs.map((x, idx) => idx === i ? { ...x, act: e.target.value } : x))}>
                        {ACT_OPTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                      </select>
                    </label>
                    <span className="inline" style={{ gap: 2 }}>
                      <button className="btn sm ghost" aria-label={`Move rule ${i + 1} up`} onClick={() => i > 0 && setRules(rs => { const c = [...rs]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; return c; })}>↑</button>
                      <button className="btn sm ghost" aria-label={`Move rule ${i + 1} down`} onClick={() => i < rules.length - 1 && setRules(rs => { const c = [...rs]; [c[i + 1], c[i]] = [c[i], c[i + 1]]; return c; })}>↓</button>
                      <button className="btn sm ghost" aria-label={`Remove rule ${i + 1}`} onClick={() => setRules(rs => rs.filter((_, idx) => idx !== i))}><Icon name="x" /></button>
                    </span>
                  </div>
                ))}
              </div>
              <div className="inline" style={{ marginTop: 12 }}>
                <button className="btn sm" onClick={() => setRules(rs => [...rs, { L: 'any', C: 'any', R: 'any', act: 'forward' }])}>Add rule</button>
                <button className="btn sm ghost" onClick={() => setRules(DEFAULT_RULES())}>Restore default program</button>
              </div>
              <p className="muted small" style={{ marginTop: 8 }}>If no rule matches, the robot goes forward.</p>
            </div>
          </div>

          <div className="stack">
            <div className="card">
              <h2>Challenge</h2>
              <div className="seg" style={{ margin: '10px 0' }}>
                {Object.keys(CHALLENGES).map(key => (
                  <button key={key} className={chKey === key ? 'on' : ''} onClick={() => setChKey(key)}>{CHALLENGES[key].t}</button>
                ))}
              </div>
              <p className="small">{ch.d}</p>
              <p className="muted small" style={{ marginTop: 6 }}>Reward: {ch.xp} XP and the {badgeTitle} badge.</p>
            </div>

            <div className="card">
              <h2>Robot settings</h2>
              <div className="stack" style={{ marginTop: 8 }}>
                <label className="small" htmlFor="sim-base">Speed <b className="mono">{base}</b></label>
                <input id="sim-base" type="range" min={30} max={300} value={base} onChange={e => { const v = +e.target.value; setBase(v); if (simRef.current) simRef.current.base = v; }} />
                <label className="small" htmlFor="sim-k">Turn strength <b className="mono">{k.toFixed(2)}</b></label>
                <input id="sim-k" type="range" min={0.3} max={1} step={0.05} value={k} onChange={e => { const v = +e.target.value; setK(v); if (simRef.current) simRef.current.k = v; }} />
                <label className="small" htmlFor="sim-tr">Track</label>
                <select id="sim-tr" value={track} onChange={e => { setTrack(e.target.value); resetSim(e.target.value); }}>
                  <option value="oval">Oval</option>
                  <option value="wave">Wave</option>
                </select>
              </div>
            </div>

            <div className="buddy">
              <span className="tag">RoboBuddy · reads your last run</span>
              <div className="say">{consentOn(state?.consents, 'ai') ? hint : 'RoboBuddy is off. Your parent can turn it on in the Consent centre.'}</div>
            </div>

            <div className="card">
              {result ? (
                <>
                  <h3>Last run: {result.pass ? 'Challenge passed' : result.failed ? 'Run failed' : 'Not quite'}</h3>
                  <div className="inline" style={{ margin: '6px 0' }}>
                    <Chip kind={result.pass ? 'good' : 'warn'}>{result.done ? `${result.t.toFixed(1)} s` : 'No lap'}</Chip>
                    <Chip kind={result.lost <= ch.lostMax ? '' : 'warn'}>Lost line {result.lost}</Chip>
                    {result.xpAwarded > 0 && <Chip kind="acc">+{result.xpAwarded} XP</Chip>}
                    {result.badgeEarned && <Chip kind="good">Badge: {result.badgeEarned}</Chip>}
                  </div>
                  {result.failed && <p className="small">{result.reason}</p>}
                </>
              ) : (
                <>
                  <h3>Last run</h3>
                  <p className="muted small">No runs yet.</p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function StudentViews() {
  const {
    user, state, view, navigate, openLessonId, setOpenLessonId,
    roster7B, meStudent, mutate, showToast, setModal,
    workSelectedAssignment, setWorkSelectedAssignment,
    showLabModal, setShowLabModal, updatePrefs, setPendingRecId, enqueueCelebration
  } = useLms();

  const chatBoxRef = useRef(null);
  const wkFileRef = useRef(null);
  const submittingAsgRef = useRef(false);

  const currentView = view.student || 'home';
  const [thrLocal, setThrLocal] = useState(state?.kv?.thr ?? 520);
  const [quizAns, setQuizAns] = useState(state?.kv?.quiz?.ans || {});
  const [buddyLessonMsg, setBuddyLessonMsg] = useState('');
  const [coachTab, setCoachTab] = useState('plan');
  const [buddyInput, setBuddyInput] = useState('');
  const [floorReading, setFloorReading] = useState('');
  const [lineReading, setLineReading] = useState('');
  const [symptom, setSymptom] = useState('');
  const [wkTitle, setWkTitle] = useState('');
  const [wkSoftware, setWkSoftware] = useState('Tinkercad');
  const [wkUrl, setWkUrl] = useState('');
  const [wkNotes, setWkNotes] = useState('');
  const [wkFile, setWkFile] = useState(null);
  const [asgDrafts, setAsgDrafts] = useState({});

  const course = state?.course || { title: 'Level 2: Sense and Move', modules: [] };
  const allLessons = course.modules.flatMap(m => m.lessons);
  const courseProg = allLessons.length ? Math.round((allLessons.filter(l => l.done).length / allLessons.length) * 100) : 0;
  const lv = Math.floor(meStudent.xp / 400) + 1;
  const into = meStudent.xp % 400;
  const badges = state?.badges || [];
  const consents = state?.consents || [];
  const submissions = state?.submissions || [];
  const assignments = state?.assignments || [];
  const teams = state?.teams || [];
  const sessions = state?.sessions || [];
  const recs = state?.recordings || [];
  const watch = state?.watch || {};
  const kv = state?.kv || {};
  const warRooms = state?.warRooms?.length ? state.warRooms : (state?.war ? [state.war] : []);
  const stuName = user?.name || ME_NAME;
  const myWarRooms = warRooms.filter(w => w.team?.includes(stuName) || w.team?.includes(ME_NAME));

  useEffect(() => {
    setThrLocal(kv.thr ?? 520);
  }, [kv.thr]);

  useEffect(() => {
    if (currentView === 'coach' && coachTab === 'buddy' && chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }
  }, [currentView, coachTab, kv?.bchat?.length]);

  useEffect(() => {
    if (workSelectedAssignment) {
      const a = assignments.find(x => x.id === workSelectedAssignment);
      if (a && !wkTitle) setWkTitle(a.title);
    }
  }, [workSelectedAssignment, assignments]);

  if (currentView === 'schedule') return <ScheduleView />;
  if (currentView === 'projects') return <ProjectLibraryView />;
  if (currentView === 'comps') return <CompetitionsView />;
  if (currentView === 'newsletter') return <NewsletterView />;
  if (currentView === 'messages') return <InboxView />;
  if (currentView === 'recordings') return <RecordingsView />;
  if (currentView === 'board') return <LeaderboardView />;
  if (currentView === 'war') return <WarRoomView />;

  /* ---------- HOME (BENTO) ---------- */
  if (currentView === 'home') {
    const next = allLessons.find(l => !l.done && l.kind);
    const top5 = [...roster7B].sort((a, b) => b.xp - a.xp).slice(0, 5);
    const names = roster7B.map(s => s.name);
    const dues = ['4 Dec 2026', '18 Dec 2026', '8 Jan 2027', 'Opens 1 Dec'];
    const buckets = { a: 0, o: 0, g: 0, s: 0 };
    roster7B.forEach(s => {
      if (s.progress >= 70) buckets.a++;
      else if (s.progress >= 40) buckets.o++;
      else if (s.progress >= 15) buckets.g++;
      else buckets.s++;
    });
    const prac = [20, 35, 15, 40, 45, 30, 25, 50, 38, 42, 22, 36, 48, 30];
    const medals = ['#F3B63F', '#9AA5B8', '#4FBF73', '#9B6BE0', '#3B82C4'];
    const AVC = ['#F2994A', '#6C63D9', '#2F9E8F', '#D95C7A', '#3B82C4', '#8A6DE9', '#C9784A'];
    const nextSess = sessions.filter(s => s.d > TODAY && !s.x).sort((a, b) => a.d.localeCompare(b.d))[0];
    const nextDue = assignments
      .filter(a => forName(a, ME_NAME, teams) && (!a.sid || !submissions.find(s => s.id === a.sid)?.grade))
      .sort((a, b) => a.due.localeCompare(b.due))[0];
    const catchRec = recs.filter(r => r.pub && studentWatchState(r, watch) !== 'Completed').sort((a, b) => b.sess - a.sess)[0];
    const s2Done = allLessons.find(l => l.id === 's2')?.done;
    const extCount = submissions.filter(s => s.ext && s.who === ME_NAME).length;
    const weakSkill = SKILLS[meStudent.sk.indexOf(Math.min(...meStudent.sk))];
    const liveWarBanners = myWarRooms.map(w => {
      const c = (state?.competitions || []).find(x => x.id === w.comp);
      const pct = w.list?.length ? Math.round((w.list.filter(x => x.done).length / w.list.length) * 100) : 0;
      return c ? { w, c, pct } : null;
    }).filter(Boolean);

    return (
      <div className="wrap">
        {liveWarBanners.map(({ w, c, pct }) => (
          <div key={w.id} className="banner">
            <span>
              <b>War Room live{w.teamName ? ` (${w.teamName})` : ''}: {c.n}.</b> {daysTo(c.date)} days to go · {pct}% ready.
            </span>
            <button className="btn sm pri" onClick={() => navigate('student', 'war')}>Open War Room</button>
          </div>
        ))}
        <PageHead bento title={`${greet()}, ${first(user.name)}`} subtitle="Check your latest learning activity." />

        <div className="bento">
          <div className="c7">
            <GCard title="My modules" go="course" tip="Modules unlock week by week">
              <div className="t-wrap">
                <table className="t" data-plain="1">
                  <thead><tr><th>Module</th><th>Classmates done</th><th>Progress</th><th>Due date</th><th>Avg. score</th></tr></thead>
                  <tbody>
                    {course.modules.map((m, i) => {
                      const d = m.lessons.filter(l => l.done).length;
                      const p = m.lock ? 0 : Math.round((d / m.lessons.length) * 100);
                      return (
                        <tr key={m.id}>
                          <td><b>{m.t}</b><span className="sub">{m.lessons.length} lessons</span></td>
                          <td>
                            <span className="avs">
                              {names.slice(i, i + 3).map((n, k) => (
                                <i key={k} style={{ background: AVC[(hash(n) + k) % AVC.length] }} title={n}>
                                  {n.split(/\s+/).map(w => w[0]).slice(0, 2).join('')}
                                </i>
                              ))}
                              <span>+{3 + (hash(m.t) % 9)}</span>
                            </span>
                          </td>
                          <td>{m.lock ? <span className="muted">Locked</span> : <SegmentedBar pct={p} cls={p < 40 ? 'warn' : ''} />}</td>
                          <td>{dues[i] || '—'}</td>
                          <td>{m.lock ? '—' : <span className="medal"><s />{(4 + (hash(m.t) % 10) / 10).toFixed(1)}</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </GCard>
          </div>

          <div className="c5">
            <GCard title="Class overview" go="board" tip="How the class is progressing">
              <DonutChart
                segments={[
                  { l: 'Ahead', v: buckets.a, c: '#1C86E3' },
                  { l: 'On track', v: buckets.o, c: '#6CCB7D' },
                  { l: 'Getting there', v: buckets.g, c: '#F6C253' },
                  { l: 'Just starting', v: buckets.s, c: '#F28C86' }
                ]}
                center={roster7B.length}
                label="Classmates"
              />
              <div style={{ marginTop: 16 }}>
                <SliderBar pct={courseProg} tip={`You ${courseProg}%`} />
              </div>
            </GCard>
          </div>

          <div className="c5">
            <GCard title="Coming up" go="schedule">
              <div className="stack" style={{ marginTop: 10 }}>
                {nextSess && (
                  <div className="sched">
                    <div className="d">{dparts(nextSess.d).d}<small>{dparts(nextSess.d).m}</small></div>
                    <div><b>{nextSess.topic}</b><div className="muted small">{dparts(nextSess.d).w} {nextSess.tm} · {nextSess.room} · {MENTOR_NAME}</div></div>
                  </div>
                )}
                {nextDue && (
                  <div className="sched">
                    <div className="d">{dparts(nextDue.due).d}<small>{dparts(nextDue.due).m}</small></div>
                    <div><b>{nextDue.title}</b><div className="muted small">{nextDue.sid ? 'Submitted. Waiting for grading' : 'Assignment due'}</div></div>
                  </div>
                )}
                {catchRec && (
                  <div className="sched">
                    <div className="d" style={{ fontSize: 14 }}><Icon name="play" /></div>
                    <div>
                      <b>Catch up: Session {catchRec.sess}</b>
                      <div className="muted small">
                        {catchRec.title} · {Math.max(1, Math.round(catchRec.dur - ((watch[catchRec.id]?.pos || 0) / 60)))} min left ·{' '}
                        <button className="linkbtn small" onClick={() => { setPendingRecId(catchRec.id); navigate('student', 'recordings'); }}>
                          {studentWatchState(catchRec, watch) === 'New' ? 'Watch' : 'Resume'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="inline" style={{ marginTop: 14 }}>
                <Chip kind="good">Kit RG-L2-0417 issued</Chip>
                <Chip kind="good">14 of 14 parts</Chip>
              </div>
            </GCard>
          </div>

          <div className="c4">
            <section className="gcard">
              <div className="gh"><h2>Course completion<span className="inf">i</span></h2></div>
              <div className="nums">
                <div><b>{courseProg}%</b><span>Complete</span></div>
                <div style={{ textAlign: 'right' }}><b>{100 - courseProg}%</b><span>To go</span></div>
              </div>
              <SliderBar pct={courseProg} tip={`${courseProg}%`} />
              {next ? (
                <button
                  className="btn"
                  style={{ marginTop: 12, width: '100%' }}
                  onClick={() => {
                    if (next.kind === 'ext') navigate('student', 'work');
                    else { navigate('student', 'course'); setOpenLessonId(next.id); }
                  }}
                >
                  <Icon name="play" /> {next.kind === 'ext' ? 'Share your project' : `Continue: ${next.t}`}
                </button>
              ) : <p className="fn">All set for now. Next module opens Mon 1 Dec.</p>}
            </section>
          </div>

          <div className="c3">
            <GCard title="This week">
              {[['Finish “Reading sensors in code”', !!s2Done], ['Share one project you built in other software', extCount > 0], ['Submit the obstacle avoider sketch', true]].map(([t, d]) => (
                <div key={t} className={`todo ${d ? 'done' : ''}`}>
                  <span className={`dot ${d ? 'done' : 'now'}`}>
                    {d && <svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10" /></svg>}
                  </span>
                  <span>{t}</span>
                </div>
              ))}
              <p className="muted small" style={{ marginTop: 10 }}>{400 - into} XP to level {lv + 1}</p>
            </GCard>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- MY PROFILE (SKILLS, PRACTICE TIME, ACHIEVEMENTS, CLASS LEADERBOARD) ---------- */
  if (currentView === 'profile') {
    const top5 = [...roster7B].sort((a, b) => b.xp - a.xp).slice(0, 5);
    const prac = [20, 35, 15, 40, 45, 30, 25, 50, 38, 42, 22, 36, 48, 30];
    const medals = ['#F3B63F', '#9AA5B8', '#4FBF73', '#9B6BE0', '#3B82C4'];
    const weakSkill = SKILLS[meStudent.sk.indexOf(Math.min(...meStudent.sk))];
    return (
      <div className="wrap">
        <PageHead
          bento
          title="My Profile"
          subtitle="Your avatar, skills mastery, practice time, achievements, and class standing."
        />

        <div className="bento">
          <div className="c4">
            <section className="prof">
              <div className="ring">
                <svg viewBox="0 0 132 132">
                  <circle cx="66" cy="66" r="62" fill="none" stroke="rgba(255,255,255,.3)" strokeWidth="5" />
                  <circle cx="66" cy="66" r="62" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(courseProg / 100) * 389.6} 389.6`} transform="rotate(-90 66 66)" />
                </svg>
                <div className="ring-av">
                  <CartoonAvatar avatar={user.avatar || meStudent.avatar} name={user.name} size={104} />
                </div>
              </div>
              <h2>{user.name}</h2>
              <p className="sub">{meStudent?.class_code ? `Class ${meStudent.class_code}` : (user.schoolName || 'Robogenesis LMS')} · Level {lv}{course?.title ? `: ${course.title.split(':')[0]}` : ''}</p>
              <div className="st">
                <div>Level<b>{lv}</b></div>
                <div>XP<b>{meStudent.xp}</b></div>
                <div>Day streak<b>{meStudent.streak}</b></div>
              </div>
              <button
                className="btn sm"
                style={{ marginTop: 12, background: 'rgba(255,255,255,.18)', color: '#fff', border: '1px solid rgba(255,255,255,.35)' }}
                onClick={() => setModal({ type: 'settings' })}
              >
                <Icon name="spark" /> Customise avatar
              </button>
            </section>
          </div>

          <div className="c4">
            <GCard title="My skills" go="coach" tip="Skill scores from lessons and challenges">
              <HBarList items={SKILLS.map((s, i) => [s, meStudent.sk[i]])} format={v => `${v}%`} />
              <p className="muted small" style={{ marginTop: 18 }}>
                Weakest right now: <b>{weakSkill}</b>. Lessons and challenges are tagged to these skills.
              </p>
            </GCard>
          </div>

          <div className="c4">
            <GCard title="Practice time" tip="Minutes on lessons and projects">
              <ColChart values={prac} label="Practice minutes" unit="min" />
              <p className="muted small" style={{ marginTop: 6, textAlign: 'center' }}>Sample data: 18% more practice than last month.</p>
            </GCard>
          </div>

          <div className="c6">
            <GCard title="Achievements" go="portfolio" tip="Badges you can earn">
              <div className="ach">
                {badges.slice(0, 5).map((bd, i) => {
                  const goal = 3;
                  const got = bd.on ? goal : hash(bd.id) % goal;
                  return (
                    <div key={bd.id} className="a">
                      <span className="md" style={{ background: medals[i] }}><Icon name={bd.ic} /></span>
                      <div>
                        <b><span>{bd.t}</span><span>{got}/{goal}</span></b>
                        <span className="pb"><i style={{ width: `${(got / goal) * 100}%` }} /></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </GCard>
          </div>

          <div className="c6">
            <GCard title="Class leaderboard" go="board">
              {consentOn(consents, 'board') ? (
                <div className="list">
                  {top5.map((s, i) => (
                    <div key={s.admission_no} className="row">
                      <span>{i + 1}. {first(s.name)}{s.me ? ' (you)' : ''}</span>
                      <b className="tab">{s.xp} XP</b>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted small">The leaderboard is off. A parent can turn it on in the consent centre.</p>
              )}
            </GCard>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- COURSE & LESSON ---------- */
  if (currentView === 'course') {
    if (openLessonId) {
      const lesson = allLessons.find(l => l.id === openLessonId);
      if (lesson && lesson.id !== 's2') {
        return (
          <div className="wrap">
            <PageHead title={lesson.t} subtitle="Sample lesson page" right={<button className="btn" onClick={() => setOpenLessonId(null)}>Back to course</button>} />
            <div className="card">
              <p>{lesson.done ? 'You completed this lesson.' : 'This lesson is not part of the interactive sample yet.'} The full course has video, text, code and challenges for every step.</p>
            </div>
          </div>
        );
      }

      const quizState = kv.quiz || { ans: {}, graded: false, score: 0 };
      const passed = quizState.graded && quizState.score >= 2;
      const readings = [['White floor', 820], ['Edge of the line', 540], ['Black line', 210]];

      return (
        <div className="wrap">
          <PageHead title="Reading sensors in code" subtitle="Module 3 · 15 min · Skills: Sensors, Logic" right={<button className="btn" onClick={() => setOpenLessonId(null)}>Back to course</button>} />
          <div className="grid g21">
            <div className="stack">
              <div className="card"><h2>Goal</h2><p style={{ marginTop: 6 }}>Read a number from an infrared sensor and decide whether the robot is over the line or over the floor.</p></div>

              <div className="card">
                <h2>Try the threshold</h2>
                <p className="muted small" style={{ margin: '4px 0 12px' }}>Drag the slider. The robot calls anything below your threshold &quot;line&quot;.</p>
                <div className="stack">
                  <label htmlFor="thr" className="small muted">Threshold: <b className="mono">{thrLocal}</b> (below this counts as line)</label>
                  <input
                    id="thr"
                    type="range"
                    min={0}
                    max={1023}
                    value={thrLocal}
                    onChange={e => setThrLocal(Number(e.target.value))}
                    onMouseUp={() => mutate('/api/lms/lessons/threshold', { method: 'POST', body: { thr: thrLocal } })}
                    onTouchEnd={() => mutate('/api/lms/lessons/threshold', { method: 'POST', body: { thr: thrLocal } })}
                  />
                  <div className="inline">
                    {readings.map(([n, v]) => (
                      <span key={n} className={`chip ${v < thrLocal ? 'acc' : ''}`}>{n} {v} → {v < thrLocal ? 'line' : 'floor'}</span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="card">
                <h2>The code</h2>
                <pre className="code" style={{ marginTop: 10 }}>
                  <span className="c">// Read the sensor 10 times a second</span>{'\n'}
                  int sensorPin = A0;{'\n'}
                  void setup() &#123; Serial.begin(9600); &#125;{'\n'}
                  void loop() &#123;{'\n'}
                  {'  '}int value = analogRead(sensorPin);{'   '}<span className="c">// 0 to 1023</span>{'\n'}
                  {'  '}if (value &lt; {thrLocal}) Serial.println(&quot;line&quot;);{'\n'}
                  {'  '}else Serial.println(&quot;floor&quot;);{'\n'}
                  {'  '}delay(100);{'\n'}
                  &#125;
                </pre>
              </div>

              <div className="card">
                <div className="card-head">
                  <h2>Check your understanding</h2>
                  {quizState.graded && <Chip kind={quizState.score >= 2 ? 'good' : 'warn'}>{quizState.score} of 3 correct</Chip>}
                </div>
                <div className="stack">
                  {QZ.map((z, i) => {
                    const a = quizAns[i];
                    const ok = quizState.graded && a === z.a;
                    const no = quizState.graded && a !== z.a;
                    return (
                      <div key={i} className={`q ${ok ? 'ok' : no ? 'no' : ''}`}>
                        <b>{i + 1}. {z.q}</b>
                        {z.o.map((o, j) => (
                          <label key={j}>
                            <input
                              type="radio"
                              name={`q${i}`}
                              checked={a === j}
                              disabled={quizState.graded}
                              onChange={() => setQuizAns(prev => ({ ...prev, [i]: j }))}
                            />
                            <span>{o}</span>
                          </label>
                        ))}
                        {quizState.graded && <div className="expl">{z.e}</div>}
                      </div>
                    );
                  })}
                  <div className="inline">
                    {!quizState.graded ? (
                      <button
                        className="btn pri"
                        disabled={Object.keys(quizAns).length < 3}
                        onClick={() => mutate('/api/lms/lessons/s2/quiz', { method: 'POST', body: { answers: quizAns } }, r => r.earnedXp ? `Lesson complete: +${r.earnedXp} XP` : null)}
                      >
                        Check answers
                      </button>
                    ) : passed ? (
                      allLessons.find(l => l.id === 's2')?.done && <Chip kind="good">Lesson complete</Chip>
                    ) : (
                      <button
                        className="btn"
                        onClick={async () => {
                          setQuizAns({});
                          await mutate('/api/lms/lessons/s2/quiz/retry', { method: 'POST' });
                        }}
                      >
                        Try again
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="stack">
              <div className="buddy">
                <span className="tag">RoboBuddy · answers come only from this lesson</span>
                {consentOn(consents, 'ai') ? (
                  <>
                    <div className="say">{buddyLessonMsg || 'Ask me about this lesson. I give hints, not answers.'}</div>
                    <div className="chips-row">
                      {Object.keys(BUDDY_LESSON).map(k => (
                        <button key={k} onClick={() => setBuddyLessonMsg(BUDDY_LESSON[k])}>{k}</button>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="say">RoboBuddy is off. Your parent can turn it on in the Consent centre.</div>
                )}
              </div>
              <div className="card">
                <h3>Skills practised</h3>
                <div className="inline" style={{ marginTop: 8 }}><Chip kind="acc">Sensors</Chip><Chip kind="acc">Logic</Chip></div>
                <p className="muted small" style={{ marginTop: 10 }}>Finishing this lesson adds XP and raises your Sensors skill.</p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="wrap">
        <PageHead title={course.title} subtitle="Lessons unlock week by week so every student moves at the same pace in class." />
        {course.modules.map(m => {
          const done = m.lessons.filter(l => l.done).length;
          const locked = !!m.lock;
          return (
            <div key={m.id} className="card">
              <div className="card-head">
                <h2>{m.t}</h2>
                {locked ? <Chip><Icon name="lock" /> {m.lock}</Chip> : <Chip kind={done === m.lessons.length ? 'good' : 'info'}>{done} of {m.lessons.length} done</Chip>}
              </div>
              <div className="list">
                {m.lessons.map(l => {
                  const avail = !locked && (l.done || l.kind === 'lesson' || l.kind === 'sim' || l.kind === 'ext');
                  const st = l.done ? 'done' : avail ? 'now' : 'lock';
                  return (
                    <div key={l.id} className="lesson-row">
                      <span className={`dot ${st}`}>{l.done && <svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10" /></svg>}</span>
                      <div>
                        <div>{l.t}</div>
                        <div className="muted small">
                          {l.min ? `${l.min} min` : 'Locked'}
                          {l.kind === 'sim' ? ' · Simulator challenge' : ''}
                          {l.kind === 'class' ? ' · In class, Mon 30 Nov' : ''}
                        </div>
                      </div>
                      {avail && (
                        <button
                          className={`btn sm ${l.done ? '' : 'pri'}`}
                          onClick={() => {
                            if (l.kind === 'ext') navigate('student', 'work');
                            else setOpenLessonId(l.id);
                          }}
                        >
                          {l.done ? 'Review' : 'Start'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  /* ---------- AI COACH ---------- */
  if (currentView === 'coach') {
    const aiOn = consentOn(consents, 'ai');
    if (!aiOn) {
      return (
        <div className="wrap">
          <PageHead title="AI coach" subtitle="Your plan and RoboBuddy." right={<div className="inline"><AiTag /><button className="btn sm ghost" onClick={() => setModal({ type: 'aiInfo' })}>How this works</button></div>} />
          <div className="card"><h2>AI features are switched off</h2><p className="muted" style={{ marginTop: 6 }}>Your parent has turned off RoboBuddy and the AI study plan in the consent centre. Your lessons, projects and leaderboard still work.</p></div>
        </div>
      );
    }

    const w = weakest(meStudent.sk);
    const best = meStudent.sk.indexOf(Math.max(...meStudent.sk));
    const classSk = i => Math.round(avg(roster7B.map(s => s.sk[i])));
    const plan = [
      ...[w[0], w[1], w[2]].map(i => ({ i, k: 'fix', min: PLAN_ACT[i][1], t: PLAN_ACT[i][0], view: PLAN_ACT[i][2], why: `${SKILLS[i]} is one of your three lowest skills (${meStudent.sk[i]}%). The class average is ${classSk(i)}%.` })),
      { i: best, k: 'stretch', min: 15, t: `Stretch: share a ${SKILLS[best].toLowerCase()} project you are proud of in My work`, view: 'work', why: `${SKILLS[best]} is your strongest skill (${meStudent.sk[best]}%). Teaching it back locks it in.` }
    ];
    const planDone = kv.planDone || {};
    const doneCnt = plan.filter(p => planDone[p.i + p.k]).length;
    const totalMins = plan.reduce((a, p) => a + p.min, 0);
    const leftMins = plan.filter(p => !planDone[p.i + p.k]).reduce((a, p) => a + p.min, 0);
    const lvlLabel = v => (v >= 80 ? 'Expert' : v >= 60 ? 'Skilled' : v >= 40 ? 'Building' : 'Beginner');
    const cals = state?.calibrations || [];

    const buddyReply = q => {
      const t = q.toLowerCase();
      const ws = SKILLS[w[0]];
      if (/(sad|bull|hurt myself|scared|unsafe|hate myself|alone|afraid|abus)/.test(t)) {
        return {
          safetyAlert: true,
          text: 'I am sorry you feel this way. You are not alone. Please talk to your trainer, your parent or another adult you trust today. In India you can call Childline on 1098 any time, free. I have also let your trainer know so they can check in with you.'
        };
      }
      if (/(answer|solution|do it for me|do my|homework)/.test(t)) return { text: 'I will not give the answer, but I will help you find it. Tell me what you tried first, and what happened. Then we can find the next small step together.' };
      if (/(hello|^hi\b|^hey|good morning)/.test(t)) return { text: `Hello ${first(ME_NAME)}! Want help with ${ws} (your lowest skill) or something else?` };
      if (/(next|what should i|what do i do|plan|study)/.test(t)) { const p = plan[0]; return { text: `Your plan starts with ${SKILLS[p.i]}: ${p.t} (${p.min} min). I picked it because ${p.why.toLowerCase()}`, go: ['Open my plan', 'coach', 'plan'] }; }
      if (/(sensor|threshold|ir\b|reading|calibrat)/.test(t)) { const c = cals[0]; return { text: `An IR sensor gives a number. Dark lines usually reflect less light, so the number is lower on the line than on the floor. The threshold is the number halfway between the two. ${c ? `Your last readings gave a threshold of ${Math.round((c.f + c.l) / 2)}.` : 'Take your first readings in My robot.'} Try changing the threshold by 20 and see what happens.`, go: ['Open My robot', 'robot'] }; }
      if (/(loop|repeat)/.test(t)) return { text: 'A loop repeats steps so you do not write them again. Look at your code: do you see the same few blocks twice or more? Try to write that part once and say how many times to repeat it. What would you repeat in your line follower?' };
      if (/(bug|debug|not working|wrong|wobble|drift|doesn.?t work|stuck|lost)/.test(t)) return { text: 'Debugging has four steps: 1) say what you expected, 2) say what happened, 3) change only one thing, 4) test again. If it is your robot, the Robot Doctor can rank likely causes for you.', go: ['Open Robot Doctor', 'robot'] };
      if (/(motor|wheel|speed|turn|spin)/.test(t)) return { text: 'If a robot drifts, one motor is probably stronger or one wheel rubs. Run each motor alone at the same speed and compare. What do you notice about the left and right?' };
      if (/(project|idea|make|build something)/.test(t)) return { text: `Project ideas for ${ws}: ${['a sensor that beeps when something is close', 'a two-motor test rig with speed labels', 'a counting loop with a light show', 'a wall-avoid rule chart', 'a bug diary for your robot', 'a better chassis for your wheels'][w[0]]}. Build it in Tinkercad or Scratch, then post it in My work.`, go: ['Open My work', 'work'] };
      if (/(competition|war room|cup|compete)/.test(t)) {
        const warComp = war && war.team.includes(ME_NAME) ? (state?.competitions || []).find(c => c.id === war.comp) : null;
        const wrPct = war && war.list.length ? Math.round((war.list.filter(x => x.done).length / war.list.length) * 100) : 0;
        return warComp
          ? { text: `Your War Room is open for ${warComp.n} (${daysTo(warComp.date)} days to go, team ${wrPct}% ready).`, go: ['Open War Room', 'war'] }
          : { text: 'No war room is open for you right now. When your trainer opens one for a competition, it appears in your menu.' };
      }
      if (/(rank|leaderboard|xp|level|score)/.test(t)) return { text: `You have ${meStudent.xp} XP and a ${meStudent.streak}-day streak. Finishing today’s plan gives about 80 XP.`, go: ['Open leaderboard', 'board'] };
      return { text: 'I am not sure about that yet. Try asking about sensors, loops, motors, debugging, project ideas, or “what should I do next?”.' };
    };

    const sendChat = async qText => {
      const q = (qText || buddyInput).trim();
      if (!q) return;
      const r = buddyReply(q);
      setBuddyInput('');
      await mutate('/api/lms/coach/chat', {
        method: 'POST',
        body: { question: q, replyText: r.text, go: r.go || null, safetyAlert: !!r.safetyAlert }
      });
    };

    const chatMsgs = (kv.bchat && kv.bchat.length)
      ? kv.bchat
      : [{ role: 'bot', text: `Hi ${first(ME_NAME)}! I am RoboBuddy. Ask me about sensors, loops, motors, debugging, your next step or your robot. I give hints, not answers.`, go: null }];

    return (
      <div className="wrap">
        <PageHead
          title="AI coach"
          subtitle="A plan built from your own results, and a helper that gives hints, not answers."
          right={
            <div className="inline">
              <AiTag />
              <button className="btn sm ghost" onClick={() => setModal({ type: 'aiInfo' })}>How this works</button>
              <div className="seg">
                <button className={coachTab === 'plan' ? 'on' : ''} onClick={() => setCoachTab('plan')}>My plan</button>
                <button className={coachTab === 'buddy' ? 'on' : ''} onClick={() => setCoachTab('buddy')}>Ask RoboBuddy</button>
              </div>
            </div>
          }
        />

        {coachTab === 'plan' ? (
          <div className="grid g21">
            <div className="stack">
              <div className="card">
                <div className="card-head">
                  <div>
                    <h2>Today’s plan</h2>
                    <p className="muted small">{plan.length} steps · about {totalMins} minutes · {doneCnt} done</p>
                  </div>
                  <div className="inline">
                    <label className="small muted" htmlFor="goal">Weekly goal</label>
                    <select id="goal" className="in" style={{ width: 'auto' }} value={user?.weeklyGoalMin || 60} onChange={e => updatePrefs({ weeklyGoalMin: Number(e.target.value) })}>
                      {[30, 60, 90, 120].map(m => <option key={m} value={m}>{m} min</option>)}
                    </select>
                  </div>
                </div>
                <div className="pbar" style={{ margin: '10px 0 6px' }} role="progressbar" aria-valuenow={doneCnt} aria-valuemax={plan.length}>
                  <i style={{ width: `${Math.round((doneCnt / plan.length) * 100)}%` }} />
                </div>
                {plan.map(p => {
                  const d = !!planDone[p.i + p.k];
                  return (
                    <div key={p.i + p.k} className="aib" style={{ marginTop: 10 }}>
                      <div className="inline" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <b style={d ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>{p.t}</b>
                          <div className="small muted">{SKILLS[p.i]} · {p.min} min{p.k === 'stretch' ? ' · stretch' : ''}</div>
                        </div>
                        <div className="inline">
                          {d ? <Chip kind="good">Done</Chip> : (
                            <>
                              <button className="btn sm" onClick={() => navigate('student', p.view)}>Open</button>
                              <button
                                className="btn sm pri"
                                onClick={() => mutate('/api/lms/coach/plan/done', {
                                  method: 'POST',
                                  body: { key: p.i + p.k, skillIndex: p.i, skillName: SKILLS[p.i] }
                                }, `Done. +20 XP`)}
                              >
                                Mark done
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <details style={{ marginTop: 6 }}>
                        <summary className="small" style={{ cursor: 'pointer' }}>Why this step?</summary>
                        <p className="small muted" style={{ marginTop: 4 }}>{p.why}</p>
                      </details>
                    </div>
                  );
                })}
                {doneCnt === plan.length ? (
                  <div className="inline" style={{ marginTop: 12 }}>
                    <Chip kind="good">Plan complete. +20 XP per step earned</Chip>
                    <button className="btn sm" onClick={() => mutate('/api/lms/coach/plan/reset', { method: 'POST' }, 'Fresh plan ready')}>Make a fresh plan</button>
                  </div>
                ) : (
                  <p className="small muted" style={{ marginTop: 10 }}>{leftMins} minutes left. Each finished step gives +20 XP and nudges that skill up.</p>
                )}
              </div>

              <div className="card">
                <h2>Your next lessons</h2>
                <div className="list">
                  {allLessons.filter(l => !l.done).slice(0, 3).map(l => (
                    <div key={l.id} className="row"><span>{l.t}</span><span className="small muted">{l.min || 15} min</span></div>
                  ))}
                </div>
              </div>
            </div>

            <div className="stack">
              <div className="card">
                <h2>Skill mastery</h2>
                <div className="stack" style={{ gap: 10, marginTop: 8 }}>
                  {SKILLS.map((s, i) => (
                    <div key={s}>
                      <div className="inline" style={{ justifyContent: 'space-between' }}>
                        <span className="small">{s}</span>
                        <span className="small muted">{meStudent.sk[i]}% · {lvlLabel(meStudent.sk[i])}</span>
                      </div>
                      <div className="pbar"><i style={{ width: `${meStudent.sk[i]}%` }} /></div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card">
                <h3>This week’s goal</h3>
                <p className="small" style={{ margin: '6px 0' }}>
                  Your goal is {user?.weeklyGoalMin || 60} minutes a week. Today’s plan is {totalMins} minutes. Finish it to keep your {meStudent.streak}-day streak.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="card stack">
            <div ref={chatBoxRef} className="chatbox" role="log" aria-label="RoboBuddy chat">
              {chatMsgs.map((m, idx) => (
                <div key={idx} className={`bub ${m.role === 'me' ? 'me' : ''}`}>
                  <div>{m.text}</div>
                  {(m.ts || m.t) && <div className="small muted" style={{ fontSize: 11, marginTop: 4 }}>{formatChatTime(m.ts, m.t)}</div>}
                  {m.go && (
                    <div style={{ marginTop: 6 }}>
                      <button
                        className="btn sm"
                        onClick={() => {
                          if (m.go[2]) { setCoachTab(m.go[2]); navigate('student', 'coach'); }
                          else navigate('student', m.go[1]);
                        }}
                      >
                        {m.go[0]}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="chips-row">
              {['What should I do next?', 'Help me with my sensor', 'My robot wobbles', 'Give me a project idea', 'Explain loops'].map(q => (
                <button key={q} onClick={() => sendChat(q)}>{q}</button>
              ))}
            </div>
            <div className="inline">
              <input
                type="text"
                className="in"
                style={{ flex: 1 }}
                maxLength={200}
                placeholder="Ask RoboBuddy"
                value={buddyInput}
                onChange={e => setBuddyInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); sendChat(); } }}
              />
              <button className="btn pri" onClick={() => sendChat()}>Send</button>
            </div>
            <p className="small muted">Rule-based coach answers for quick guidance. Safety keywords automatically notify your trainer for a caring check-in.</p>
          </div>
        )}
      </div>
    );
  }

  /* ---------- MY ROBOT ---------- */
  if (currentView === 'robot') {
    const cals = state?.calibrations || [];
    const robot = kv.robot || { stage: 3, parts: {}, fixed: {} };
    const badParts = PARTS.filter(p => robot.parts[p]).length;
    const calcCal = (f, l) => {
      const t = Math.round((f + l) / 2);
      const c = Math.abs(f - l);
      const q = c >= 400 ? 'Excellent' : c >= 250 ? 'Good' : c >= 120 ? 'Weak' : 'Poor';
      return { t, c, q, dark: l < f };
    };
    const latestCal = cals[0] ? calcCal(cals[0].f, cals[0].l) : null;
    const weakCal = !latestCal || latestCal.c < 250;
    const symData = symptom ? SYMP[symptom] : null;
    const causes = symData ? symData[1].map(([n, p, ch]) => [n, ch, p + (/threshold/i.test(n) && weakCal ? 0.2 : 0) + (/threshold/i.test(n) && !weakCal ? -0.1 : 0)]).sort((a, b) => b[2] - a[2]) : [];
    const causeTot = causes.reduce((a, c) => a + c[2], 0) || 1;

    return (
      <div className="wrap">
        <PageHead
          title="My robot"
          subtitle="Kit RG-L2-0417. Track your build, set up your sensor and fix problems like an engineer."
          right={
            <div className="inline">
              <button className="btn pri sm" onClick={() => setShowLabModal(true)}><Icon name="play" /> Line-follower simulator</button>
              <Chip kind={badParts ? 'warn' : 'good'}>{badParts ? `${badParts} part reported` : `${PARTS.length} of ${PARTS.length} parts OK`}</Chip>
            </div>
          }
        />

        <div className="card">
          <h2>Build progress</h2>
          <div className="stagebar" style={{ margin: '10px 0 6px' }}>
            {STAGES.map((s, i) => (
              <button
                key={s}
                className={i < robot.stage ? 'on' : ''}
                aria-pressed={i < robot.stage}
                onClick={() => mutate('/api/lms/robot/stage', { method: 'POST', body: { stage: i + 1 } }, r => r.awarded ? 'Build complete. +40 XP' : null)}
              >
                {i < robot.stage && <Icon name="check" />} {s}
              </button>
            ))}
          </div>
          <p className="small muted">
            {robot.stage >= STAGES.length ? 'Your robot is ready for line-follower runs.' : `Next: ${STAGES[robot.stage]}. Tap a stage when you finish it.`}
          </p>
        </div>

        <div className="grid g2">
          <div className="card stack">
            <div className="card-head"><h2>Sensor calibration</h2><AiTag /></div>
            <div className="fgrid">
              <div><label htmlFor="cl-f">Reading on the floor (0 to 1023)</label><input type="number" className="in" id="cl-f" min={0} max={1023} placeholder="820" value={floorReading} onChange={e => setFloorReading(e.target.value)} /></div>
              <div><label htmlFor="cl-l">Reading on the line (0 to 1023)</label><input type="number" className="in" id="cl-l" min={0} max={1023} placeholder="210" value={lineReading} onChange={e => setLineReading(e.target.value)} /></div>
              <div>
                <button
                  className="btn pri"
                  onClick={async () => {
                    await mutate('/api/lms/robot/calibration', { method: 'POST', body: { floor: floorReading, line: lineReading } }, 'Calibration saved');
                    setFloorReading(''); setLineReading('');
                  }}
                >
                  Calculate
                </button>
              </div>
            </div>
            {latestCal && (
              <div className="aib">
                <div className="inline" style={{ justifyContent: 'space-between' }}>
                  <b>Threshold {latestCal.t}</b>
                  <Chip kind={latestCal.q === 'Excellent' || latestCal.q === 'Good' ? 'good' : 'bad'}>{latestCal.q}</Chip>
                </div>
                <p className="small" style={{ marginTop: 4 }}>
                  In your code: the robot is on the line when the reading is {latestCal.dark ? 'below' : 'above'} {latestCal.t}. The gap between floor and line is {latestCal.c}.{' '}
                  {latestCal.c >= 250 ? 'That is a clear gap.' : 'That gap is small. Lower the sensor, shade it from sunlight, or try a darker line.'}
                </p>
              </div>
            )}
            <div className="t-wrap">
              <table className="t">
                <thead><tr><th>When</th><th>Floor</th><th>Line</th><th>Threshold</th></tr></thead>
                <tbody>
                  {cals.map(x => (
                    <tr key={x.id}><td className="small">{x.when}</td><td className="tab">{x.f}</td><td className="tab">{x.l}</td><td className="tab">{Math.round((x.f + x.l) / 2)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card stack">
            <div className="card-head"><h2>Robot Doctor</h2><AiTag /></div>
            <div>
              <label htmlFor="sym">What is your robot doing?</label>
              <select id="sym" className="in" value={symptom} onChange={e => setSymptom(e.target.value)}>
                <option value="">Choose a problem</option>
                {Object.entries(SYMP).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
              </select>
            </div>
            {symData ? (
              <div className="stack" style={{ marginTop: 10 }}>
                {causes.map(([n, ch, p], i) => (
                  <div key={n} className="aib">
                    <div className="inline" style={{ justifyContent: 'space-between' }}>
                      <b>{i + 1}. {n}</b>
                      <Chip kind={i === 0 ? 'warn' : ''}>{Math.round((p / causeTot) * 100)}% likely</Chip>
                    </div>
                    <div className="stack" style={{ gap: 2, marginTop: 6 }}>
                      {ch.map(c => (
                        <label key={c} className="inline small" style={{ gap: 8 }}>
                          <input type="checkbox" style={{ accentColor: 'var(--accent)' }} /> {c}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
                <p className="small muted">
                  {causes.some(([n]) => /threshold/i.test(n)) && (
                    !latestCal
                      ? 'You have no calibration yet, so a wrong threshold is a strong guess. '
                      : weakCal
                        ? `Your last calibration was ${latestCal.q.toLowerCase()} (contrast ${latestCal.c}), so a wrong threshold is more likely. `
                        : ''
                  )}
                  Ordered by how often each cause happens, adjusted by your own sensor calibration readings.
                </p>
                <div className="inline">
                  {robot.fixed[symptom] ? (
                    <Chip kind="good">Fixed. Nice debugging!</Chip>
                  ) : (
                    <button
                      className="btn pri"
                      onClick={() => mutate('/api/lms/robot/doctor-fixed', { method: 'POST', body: { symptom } }, r => r.awarded ? `Great debugging. +${r.awarded} XP` : null)}
                    >
                      It is fixed
                    </button>
                  )}
                  <button
                    className="btn"
                    onClick={() => mutate('/api/lms/robot/doctor-ask', { method: 'POST', body: { symptomLabel: symData[0] } }, 'Your trainer has been told')}
                  >
                    Ask my trainer
                  </button>
                </div>
              </div>
            ) : <p className="muted small">Pick what you see. The Doctor ranks likely causes and gives you quick checks. Fix one thing at a time.</p>}
          </div>
        </div>

        <div className="card">
          <h2>Kit parts</h2>
          <div className="chips-row" style={{ marginTop: 8 }}>
            {PARTS.map(p => (
              <button
                key={p}
                style={robot.parts[p] ? { borderColor: 'var(--bad)', color: 'var(--bad)' } : undefined}
                aria-pressed={!!robot.parts[p]}
                onClick={() => mutate('/api/lms/robot/part', { method: 'POST', body: { part: p } }, !robot.parts[p] ? 'Reported. Your trainer will help.' : null)}
              >
                <Icon name={robot.parts[p] ? 'warn2' : 'check'} /> {p}
              </button>
            ))}
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>Tap a part to report it as damaged or missing. Your trainer is told straight away.</p>
        </div>

        {showLabModal && <SimulatorModal onClose={() => setShowLabModal(false)} />}
      </div>
    );
  }

  /* ---------- MY WORK (EXTERNAL PROJECTS) ---------- */
  if (currentView === 'work') {
    const mine = submissions.filter(s => (s.who === user?.name || s.who === ME_NAME) && s.ext).slice().reverse();
    const openExt = assignments.filter(a => a.ext && forName(a, ME_NAME, teams) && !a.sid);

    const handleWorkSubmit = async () => {
      const fd = new FormData();
      fd.append('assignmentId', workSelectedAssignment);
      fd.append('software', wkSoftware);
      fd.append('title', wkTitle);
      fd.append('url', wkUrl);
      fd.append('notes', wkNotes);
      if (wkFile) fd.append('file', wkFile);

      await mutate('/api/lms/work/submit', { method: 'POST', body: fd }, 'Posted. Your trainer will review it.');
      setWorkSelectedAssignment('');
      setWkTitle('');
      setWkUrl('');
      setWkNotes('');
      setWkFile(null);
      if (wkFileRef.current) wkFileRef.current.value = '';
    };

    return (
      <div className="wrap">
        <PageHead
          title="My work"
          subtitle="Built something in Tinkercad, Arduino, Scratch or real-time hardware? Post it here. Your trainer evaluates it and awards XP."
          right={
            <div className="inline">
              <button className="btn sm" onClick={() => navigate('student', 'projects')}>Browse Project Library</button>
              <Chip kind={mine.length ? 'good' : ''}>{mine.length} shared</Chip>
            </div>
          }
        />

        <div className="card stack">
          <h2>Post your work</h2>
          <div className="fgrid">
            <div>
              <label htmlFor="wk-a">For which task?</label>
              <select
                id="wk-a"
                className="in"
                value={workSelectedAssignment}
                onChange={e => {
                  setWorkSelectedAssignment(e.target.value);
                  const a = assignments.find(x => x.id === e.target.value);
                  if (a && !wkTitle.trim()) setWkTitle(a.title);
                }}
              >
                <option value="">My own project</option>
                {openExt.map(a => <option key={a.id} value={a.id}>{a.title} (due {dlabel(a.due)})</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="wk-s">Software you used</label>
              <select id="wk-s" className="in" value={wkSoftware} onChange={e => setWkSoftware(e.target.value)}>
                {SOFT.map(([n]) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="wk-t">Title</label>
              <input type="text" className="in" id="wk-t" maxLength={80} placeholder="What did you make?" value={wkTitle} onChange={e => setWkTitle(e.target.value)} />
            </div>
            <div>
              <label htmlFor="wk-u">Link to your project</label>
              <input type="text" className="in" id="wk-u" placeholder="https://www.tinkercad.com/things/..." inputMode="url" value={wkUrl} onChange={e => setWkUrl(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="small muted" htmlFor="wk-f">Or attach a file (png, jpg, pdf, zip, ino, sb3, py, stl, mp4, mov. Up to 25 MB)</label>
            <input
              ref={wkFileRef}
              type="file"
              id="wk-f"
              accept=".png,.jpg,.jpeg,.pdf,.zip,.ino,.sb3,.py,.stl,.mp4,.mov"
              onChange={e => {
                const f = e.target.files[0];
                if (!f) { setWkFile(null); return; }
                const ext = (f.name.split('.').pop() || '').toLowerCase();
                if (!['png', 'jpg', 'jpeg', 'pdf', 'zip', 'ino', 'sb3', 'py', 'stl', 'mp4', 'mov'].includes(ext)) {
                  e.target.value = '';
                  setWkFile(null);
                  return showToast('File type not supported. Try png, jpg, pdf, zip, ino, sb3, py, stl or mp4.', { warn: true });
                }
                if (f.size > 25 * 1024 * 1024) {
                  e.target.value = '';
                  setWkFile(null);
                  return showToast('File is larger than 25 MB.', { warn: true });
                }
                setWkFile(f);
              }}
            />
            {wkFile && <div className="small" style={{ marginTop: 4 }}><Icon name="file" /> {wkFile.name} · {Math.max(1, Math.round(wkFile.size / 1024))} KB</div>}
          </div>

          <div>
            <label className="small muted" htmlFor="wk-n">Tell your trainer about it</label>
            <textarea id="wk-n" placeholder="What does it do? What was hard? What would you change?" value={wkNotes} onChange={e => setWkNotes(e.target.value)} />
          </div>

          <div className="notice small muted inline">
            <Icon name="shield" />
            <span>Do not share faces, names, addresses or phone numbers in files. Check that your link is set to “anyone with the link can view”.</span>
          </div>
          <div><button className="btn pri" onClick={handleWorkSubmit}>Post to my trainer</button></div>
        </div>

        <div className="card">
          <h2>Posted so far</h2>
          {mine.length ? mine.map(s => (
            <div key={s.id} className="row" style={{ alignItems: 'flex-start' }}>
              <div className="stack" style={{ gap: 3 }}>
                <b>{s.title}</b>
                <div className="inline" style={{ flexWrap: 'wrap', gap: 6 }}>
                  <Chip kind={s.buildMode === 'hardware' ? 'warn' : 'info'}>{s.sw || 'Project'}</Chip>
                  {s.file && <Chip><Icon name="file" /> {s.file}</Chip>}
                </div>
                <SubmissionMediaGallery submission={s} />
                {s.url && (
                  <div className="small">
                    <a href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a>
                    <span className="muted"> (opens in a new tab)</span>
                  </div>
                )}
                {s.text && <div className="small muted">{s.text}</div>}
                <div className="small muted">{s.when}</div>
              </div>
              <div className="stack" style={{ alignItems: 'flex-end', gap: 3 }}>
                {s.grade ? (
                  <>
                    <Chip kind="good">Evaluated{s.earnedXp ? ` · +${s.earnedXp} XP` : ''}</Chip>
                    <b>{s.grade.total} of 12</b>
                    <span className="small muted" style={{ maxWidth: 220, textAlign: 'right' }}>{s.grade.comment || ''}</span>
                  </>
                ) : <Chip kind="warn">Waiting for your trainer</Chip>}
              </div>
            </div>
          )) : <p className="muted">Nothing posted yet. Your first project earns 100 XP once your trainer reviews it.</p>}
        </div>
      </div>
    );
  }

  /* ---------- ASSIGNMENTS ---------- */
  if (currentView === 'assign') {
    const TROLE = ['Builder', 'Coder', 'Tester'];
    const myTeam = teams.find(t => t.members.includes(ME_NAME)) || { n: 'Spark', members: [] };
    const mine = assignments.filter(a => forName(a, ME_NAME, teams));
    const order = { Returned: 0, 'Not started': 1, 'In progress': 1, Submitted: 2, Graded: 3 };
    const list = mine.slice().sort((x, y) => order[assignStatus(x, ME_NAME, submissions, teams)] - order[assignStatus(y, ME_NAME, submissions, teams)] || x.due.localeCompare(y.due));
    const pend = mine.filter(a => ['Not started', 'In progress', 'Returned'].includes(assignStatus(a, ME_NAME, submissions, teams))).length;
    const SCH = { 'Not started': '', 'In progress': 'info', Submitted: 'warn', Graded: 'good', Returned: 'bad' };

    return (
      <div className="wrap">
        <PageHead
          title="Assignments"
          subtitle="Everything your trainer has given you. Marks and comments appear here and for your parent."
          right={<Chip kind={pend ? 'warn' : 'good'}>{pend} to do</Chip>}
        />
        <div className="card inline" style={{ gap: 14 }}>
          <span className="ktile" style={{ margin: 0 }}><Icon name="users" /></span>
          <div>
            <b>Your team: {myTeam.n}</b>
            <div className="muted small">{myTeam.members.map((n, i) => `${first(n)} (${TROLE[i % 3]})`).join(' · ')}</div>
          </div>
        </div>

        {list.length ? list.map(a => {
          const sb = a.sid ? submissions.find(s => s.id === a.sid) : null;
          const g = sb?.grade;
          const s = assignStatus(a, ME_NAME, submissions, teams);
          const over = a.due < TODAY && !a.sid;
          const draft = asgDrafts[a.id] ?? a.draft_text ?? '';

          return (
            <div key={a.id} className="card stack">
              <div className="card-head">
                <div>
                  <h2>{a.title}</h2>
                  <div className="muted small">
                    {a.ext ? 'Posted from outside software · ' : ''}
                    Due {dlabel(a.due)} · {a.to === 'teams' ? `Team work with ${myTeam.n}` : a.to === 'selected' ? 'Extra support, assigned to you' : 'Whole class'}
                  </div>
                </div>
                <div className="inline">
                  {a.prio === 'High' && <Chip kind="bad">High priority</Chip>}
                  {over && <Chip kind="bad">Overdue</Chip>}
                  <Chip kind={SCH[s]}>{s}</Chip>
                </div>
              </div>
              <p>{a.desc}</p>

              {a.ret && !a.sid && (
                <div className="err"><Icon name="alert" /><span>Returned by your trainer: {a.ret}</span></div>
              )}

              {g ? (
                <div className="row" style={{ border: 0, padding: 0 }}>
                  <b>{g.total} of 12</b>
                  <span className="muted small">{g.comment || 'No comment'}</span>
                </div>
              ) : sb ? (
                <>
                  <p className="small muted">Submitted {sb.when}{a.to === 'teams' ? ' for your team' : ''}. Your trainer will grade it soon.</p>
                  {sb.text && <p className="small" style={{ background: 'var(--surface-2)', borderRadius: 8, padding: 10 }}>{sb.text}</p>}
                </>
              ) : a.ext ? (
                <div className="inline">
                  <button className="btn pri" onClick={() => { setWorkSelectedAssignment(a.id); navigate('student', 'work'); }}>Post your project</button>
                  <span className="muted small">Build it in Tinkercad, Arduino, Scratch or any other software. Then share a link or a file.</span>
                </div>
              ) : (
                <>
                  <label className="small muted" htmlFor={`as-${a.id}`}>
                    Your answer{a.to === 'teams' ? ' (one submission for the whole team)' : ''}
                  </label>
                  <textarea
                    id={`as-${a.id}`}
                    placeholder="Write here. A short paragraph is enough."
                    value={draft}
                    onChange={e => setAsgDrafts(prev => ({ ...prev, [a.id]: e.target.value }))}
                    onBlur={() => {
                      if (submittingAsgRef.current) return;
                      if (draft !== (a.draft_text ?? '')) {
                        mutate(`/api/lms/assignments/${a.id}/draft`, { method: 'POST', body: { text: draft } }).catch(() => {});
                      }
                    }}
                  />
                  <div className="inline">
                    <button
                      className="btn pri"
                      onMouseDown={() => { submittingAsgRef.current = true; }}
                      onClick={async () => {
                        submittingAsgRef.current = true;
                        try {
                          await mutate(`/api/lms/assignments/${a.id}/submit`, { method: 'POST', body: { text: draft } }, a.to === 'teams' ? 'Submitted for your team' : 'Submitted. Your trainer will grade it.');
                        } finally {
                          submittingAsgRef.current = false;
                        }
                      }}
                    >
                      Submit to trainer
                    </button>
                    {s === 'Not started' && (
                      <button className="btn" onClick={() => mutate(`/api/lms/assignments/${a.id}/start`, { method: 'POST' }, 'Marked as started')}>
                        I have started
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        }) : <div className="card"><p className="muted">Nothing assigned to you right now.</p></div>}
      </div>
    );
  }

  /* ---------- PORTFOLIO ---------- */
  const gotBadges = badges.filter(b => b.on).length;
  const g2Sub = submissions.find(s => s.id === 'g2');
  const g5Sub = submissions.find(s => s.id === 'g5');
  return (
    <div className="wrap">
      <PageHead title="Portfolio" subtitle={`Everything ${first(user.name)} has built and earned, kept in one place for school and home.`} />
      <div className="card">
        <h2>Projects</h2>
        <div className="grid g3" style={{ marginTop: 12 }}>
          <div className="q">
            <b>Traffic light</b>
            <p className="muted small">Level 1 · graded {g5Sub?.grade ? `${g5Sub.grade.total} of 12` : '10 of 12'}</p>
            <p className="small" style={{ marginTop: 6 }}>&quot;Neat wiring and a clear timing diagram.&quot; {MENTOR_NAME}</p>
            {!consentOn(consents, 'media') && <p className="muted small" style={{ marginTop: 6 }}>Photos hidden (no media consent).</p>}
          </div>
          <div className="q">
            <b>Line follower (simulator)</b>
            <p className="muted small">Level 2 · {kv.doneChallenge?.rookie ? 'Rookie lap passed' : 'Not yet passed'}</p>
            <p className="small" style={{ marginTop: 6 }}>{kv.doneChallenge?.rookie ? 'Saved to your portfolio.' : 'Finish the Rookie lap in the Robotics lab.'}</p>
          </div>
          <div className="q">
            <b>Obstacle avoider</b>
            <p className="muted small">Level 2 project</p>
            <p className="small" style={{ marginTop: 6 }}>
              {g2Sub?.grade ? `Design sketch graded ${g2Sub.grade.total} of 12.` : 'Design sketch submitted. Waiting for grading.'}
            </p>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <h2>Badges</h2>
            <p className="muted small">Tap any unlocked badge to celebrate your achievement.</p>
          </div>
          <Chip kind="acc">{gotBadges} of {badges.length}</Chip>
        </div>
        <div className="badge-grid">
          {badges.map(b => (
            <button
              key={b.id}
              type="button"
              className={`badge ${b.on ? 'unlocked' : 'off'}`}
              disabled={!b.on}
              onClick={() => b.on && enqueueCelebration({
                kind: 'badge',
                title: 'Achievement Badge!',
                badgeTitle: b.t,
                subtitle: b.d,
                icon: b.ic,
                xp: b.id === 'pro' ? 250 : b.id === 'line' ? 150 : 50
              })}
            >
              <span className="medal"><Icon name={b.ic} style={{ width: 24, height: 24 }} /></span>
              <b className="small">{b.t}</b>
              <span className="muted small">{b.d}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Certificates</h2>
        <div className="row">
          <div>
            <b>Level 1: Foundations</b>
            <div className="muted small">Issued 14 Oct 2026 · Verification code <span className="mono">RG-L1-7F3K29</span></div>
          </div>
          <div className="inline">
            <Chip kind="good">Verified</Chip>
            <button
              className="btn sm"
              onClick={() => enqueueCelebration({
                kind: 'course',
                title: 'Level 1 Completed!',
                subtitle: 'Foundations · Verified certificate RG-L1-7F3K29',
                pct: 100,
                xp: 200,
                icon: 'award'
              })}
            >
              Celebrate
            </button>
          </div>
        </div>
        <div className="row">
          <div>
            <b>Level 2: Sense and Move</b>
            <div className="muted small">Issued automatically when the course is finished</div>
          </div>
          <Chip>{courseProg}% there</Chip>
        </div>
      </div>
    </div>
  );
}
