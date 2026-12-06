import React, { useState, useRef, useCallback } from 'react';
import { useLms } from '../context/LmsContext';
import { Chip } from './Charts';
import { Icon } from '../utils/icons';
import { CartoonAvatar, AvatarPicker } from '../utils/cartoonAvatars';
import { consentOn } from '../utils/helpers';
import { apiRequest } from '../api/client';
import { useFocusTrap } from '../utils/focusTrap';

function CelebrationModal({ item, onClose, navigate, role }) {
  const ref = useRef(null);
  useFocusTrap(ref, !!item, onClose);
  if (!item) return null;

  return (
    <div className="overlay cel-overlay" style={{ zIndex: 60 }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className={`modal cel-modal cel-${item.kind}`} role="dialog" aria-modal="true" aria-label={item.title}>
        <div className="cel-confetti" aria-hidden="true">
          <span /><span /><span /><span /><span /><span />
        </div>

        {item.kind === 'badge' && (
          <div className="cel-body">
            <div className="cel-crest cel-gold">
              <Icon name={item.icon || 'award'} style={{ width: 42, height: 42 }} />
            </div>
            <Chip kind="acc">Achievement Unlocked</Chip>
            <h2>{item.badgeTitle || item.title}</h2>
            <p className="muted">{item.subtitle}</p>
            {item.xp > 0 && <div className="cel-xp">+{item.xp} XP Earned</div>}
            <div className="inline" style={{ justifyContent: 'center', marginTop: 14 }}>
              <button className="btn" onClick={() => { onClose(); navigate(role, role === 'student' ? 'portfolio' : 'board'); }}>View badges</button>
              <button className="btn pri" autoFocus onClick={onClose}>Awesome!</button>
            </div>
          </div>
        )}

        {item.kind === 'course' && (
          <div className="cel-body">
            {item.avatar ? (
              <CartoonAvatar avatar={item.avatar} size={80} />
            ) : (
              <div className="cel-crest cel-blue">
                <Icon name={item.icon || 'award'} style={{ width: 40, height: 40 }} />
              </div>
            )}
            <Chip kind="good">{item.pct === 100 ? '100% Complete' : 'Milestone Reached'}</Chip>
            <h2>{item.title}</h2>
            <p className="muted">{item.subtitle}</p>
            {item.xp > 0 && <div className="cel-xp">+{item.xp} XP Bonus</div>}
            <div className="inline" style={{ justifyContent: 'center', marginTop: 14 }}>
              <button className="btn" onClick={() => { onClose(); navigate(role, role === 'student' ? 'course' : 'board'); }}>View progress</button>
              <button className="btn pri" autoFocus onClick={onClose}>Continue</button>
            </div>
          </div>
        )}

        {item.kind === 'topper' && (
          <div className="cel-body">
            <div className="cel-rank-crown">Rank #{item.rank || 1}</div>
            <CartoonAvatar avatar={item.student?.avatar} name={item.student?.name} size={84} />
            <div style={{ marginTop: 4 }}>
              <span className="cf-handle" style={{ color: item.cf?.tier?.color || 'var(--accent)', fontSize: 18 }}>
                {item.cf?.handle || item.student?.name}
              </span>
              {item.cf?.tier && (
                <span className="cf-badge" style={{ background: item.cf.tier.color, marginLeft: 8 }}>
                  {item.cf.tier.name}
                </span>
              )}
            </div>
            <h2>{item.title || `${item.student?.name}`}</h2>
            <p className="muted">
              Rating <b>{item.cf?.rating}</b> (Peak {item.cf?.maxRating}) · {item.student?.xp?.toLocaleString('en-IN')} XP · {item.student?.streak}-day streak
            </p>
            {item.cf?.delta ? (
              <div className={`cel-xp ${item.cf.delta < 0 ? 'dn' : ''}`}>
                {item.cf.delta > 0 ? `+${item.cf.delta}` : item.cf.delta} Rating this week
              </div>
            ) : null}
            <div className="inline" style={{ justifyContent: 'center', marginTop: 14 }}>
              <button className="btn" onClick={() => { onClose(); navigate(role, 'board'); }}>Open Standings</button>
              <button className="btn pri" autoFocus onClick={onClose}>Celebrate!</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function Modals() {
  const { user, state, modal, setModal, updatePrefs, mutate, showToast, navigate, role, celebrationQueue, dismissCelebration } = useLms();
  const modalRef = useRef(null);
  const [pw0, setPw0] = useState('');
  const [pw1, setPw1] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwMsg, setPwMsg] = useState(null);
  const [hpKind, setHpKind] = useState('Question');
  const [hpSubj, setHpSubj] = useState('');
  const [hpBody, setHpBody] = useState('');
  const [hpMsg, setHpMsg] = useState(null);

  const close = useCallback(() => {
    setPwMsg(null);
    setHpMsg(null);
    setModal(null);
  }, [setModal]);

  useFocusTrap(modalRef, !!modal, close);

  const activeCel = celebrationQueue?.[0] || null;
  if (!modal && !activeCel) return null;
  if (!modal && activeCel) {
    return <CelebrationModal item={activeCel} onClose={dismissCelebration} navigate={navigate} role={role} />;
  }

  const savePw = async () => {
    try {
      const res = await apiRequest('/api/auth/password', {
        method: 'POST',
        body: { currentPassword: pw0, newPassword: pw1, confirmPassword: pw2 }
      });
      setPwMsg({ ok: true, text: res.message });
      setPw0(''); setPw1(''); setPw2('');
    } catch (e) {
      setPwMsg({ ok: false, text: e.message });
    }
  };

  const sendTicket = async () => {
    if (!hpSubj.trim() || !hpBody.trim()) {
      setHpMsg({ ok: false, text: 'Add a subject and some details.' });
      return;
    }
    try {
      await mutate('/api/lms/tickets', {
        method: 'POST',
        body: { kind: hpKind, subject: hpSubj, body: hpBody }
      });
      setHpSubj('');
      setHpBody('');
      setHpMsg({ ok: true, text: 'Sent. We will reply here.' });
    } catch (e) {
      setHpMsg({ ok: false, text: e.message });
    }
  };

  const myTickets = (state?.tickets || []).filter(t => t.from === user?.name);
  const msgConsent = consentOn(state?.consents, 'msg');

  const PILLARS = [
    ['Track reporting', 'Live dashboards for every school', 'admin', 'school'],
    ['Maintain records', 'One record per student, with audit trail', 'admin', 'records'],
    ['Student performance evaluation', 'Rubrics, quizzes, skill maps', 'mentor', 'grading'],
    ['Personalized communication', 'Parent digests and trainer messages', 'mentor', 'announce'],
    ['MIS reports', 'Cross-school program view', 'hq', 'overview'],
    ['Cost effective', 'Cost per active student', 'hq', 'overview']
  ];

  return (
    <>
    <div className="overlay" onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div ref={modalRef} className="modal" role="dialog" aria-modal="true">
        {modal.type === 'settings' && user && (
          <>
            <div className="card-head">
              <h2>Profile &amp; settings</h2>
              <button className="btn sm" onClick={close}>Close</button>
            </div>
            <div className="inline" style={{ gap: 14, marginBottom: 14 }}>
              <CartoonAvatar avatar={user.avatar} name={user.name} size={56} />
              <div>
                <b style={{ fontSize: 17 }}>{user.name}</b>
                <div className="muted small">{user.email} · {user.label}</div>
                {user.studentCode && <div className="mono small muted">{user.studentCode}</div>}
              </div>
            </div>
            <div className="field" style={{ marginBottom: 16 }}>
              <label>Cartoon avatar</label>
              <AvatarPicker
                compact
                value={user.avatar || 'bot:ocean'}
                onChange={async av => {
                  await updatePrefs({ avatar: av });
                  showToast('Cartoon avatar saved!');
                }}
              />
            </div>
            <div className="field" style={{ marginBottom: 12 }}>
              <label htmlFor="st-lang">Language</label>
              <select
                id="st-lang"
                className="in"
                value={user.language || 'English'}
                onChange={async e => {
                  await updatePrefs({ language: e.target.value });
                  showToast('Language saved');
                }}
              >
                {['English', 'தமிழ்', 'ಕನ್ನಡ', 'తెలుగు', 'മലയാളം'].map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
              <span className="muted small">Translated lessons arrive in a later phase. Your choice is saved.</span>
            </div>
            <h3 style={{ margin: '14px 0 4px' }}>Notifications</h3>
            <div className="list">
              <label className="row" style={{ cursor: 'pointer' }}>
                <span><b>Weekly summary</b><div className="muted small">A short note every Friday</div></span>
                <input
                  type="checkbox"
                  checked={!!user.prefs?.digest}
                  onChange={async e => {
                    await updatePrefs({ prefs: { ...user.prefs, digest: e.target.checked } });
                    showToast('Preference saved');
                  }}
                  style={{ width: 20, height: 20, accentColor: 'var(--accent)' }}
                />
              </label>
              <label className="row" style={{ cursor: 'pointer' }}>
                <span><b>Email</b><div className="muted small">Important updates by email</div></span>
                <input
                  type="checkbox"
                  checked={!!user.prefs?.email}
                  onChange={async e => {
                    await updatePrefs({ prefs: { ...user.prefs, email: e.target.checked } });
                    showToast('Preference saved');
                  }}
                  style={{ width: 20, height: 20, accentColor: 'var(--accent)' }}
                />
              </label>
              <label className="row" style={{ cursor: 'pointer' }}>
                <span>
                  <b>{user.role === 'parent' ? 'WhatsApp' : 'SMS and WhatsApp'}</b>
                  <div className="muted small">{user.role === 'parent' ? 'Linked to your consent for messages' : 'Urgent updates only'}</div>
                </span>
                <input
                  type="checkbox"
                  checked={user.role === 'parent' ? msgConsent : !!user.prefs?.wa}
                  onChange={async e => {
                    if (user.role === 'parent') {
                      await mutate('/api/lms/consents/msg/toggle', { method: 'POST', body: { enabled: e.target.checked } }, e.target.checked ? 'Consent given' : 'Consent withdrawn');
                    } else {
                      await updatePrefs({ prefs: { ...user.prefs, wa: e.target.checked } });
                      showToast('Preference saved');
                    }
                  }}
                  style={{ width: 20, height: 20, accentColor: 'var(--accent)' }}
                />
              </label>
            </div>
            <h3 style={{ margin: '16px 0 8px' }}>Change password</h3>
            <div className="stack">
              <input type="password" className="in" placeholder="Current password" value={pw0} onChange={e => setPw0(e.target.value)} />
              <input type="password" className="in" placeholder="New password (8 or more characters, with a number)" value={pw1} onChange={e => setPw1(e.target.value)} />
              <input type="password" className="in" placeholder="Repeat new password" value={pw2} onChange={e => setPw2(e.target.value)} />
              {pwMsg && <div className={pwMsg.ok ? 'okmsg' : 'err'}>{pwMsg.text}</div>}
              <div><button className="btn pri" onClick={savePw}>Update password</button></div>
            </div>
          </>
        )}

        {modal.type === 'help' && user && (
          <>
            <div className="card-head">
              <h2>Help and support</h2>
              <button className="btn sm" onClick={close}>Close</button>
            </div>
            <p className="muted small" style={{ marginBottom: 10 }}>Ask the Robogenesis team. We reply here, and you get a notification.</p>
            <div className="stack">
              <select className="in" value={hpKind} onChange={e => setHpKind(e.target.value)}>
                <option>Question</option>
                <option>Bug</option>
                <option>Data request</option>
              </select>
              <input type="text" className="in" placeholder="Subject" value={hpSubj} onChange={e => setHpSubj(e.target.value)} />
              <textarea placeholder="Tell us what happened" value={hpBody} onChange={e => setHpBody(e.target.value)} />
              {hpMsg && <div className={hpMsg.ok ? 'okmsg' : 'err'}>{hpMsg.text}</div>}
              <div><button className="btn pri" onClick={sendTicket}>Send to Robogenesis</button></div>
            </div>
            {myTickets.length > 0 && (
              <>
                <h3 style={{ margin: '16px 0 6px' }}>Your requests</h3>
                <div className="list">
                  {myTickets.map(t => (
                    <div key={t.id} className="row" style={{ alignItems: 'flex-start' }}>
                      <div>
                        <b>{t.subj}</b>
                        <div className="muted small">{t.id} · {t.t}</div>
                        {t.rep.map((r, i) => (
                          <div key={i} className="small" style={{ marginTop: 4 }}><b>{r.by}:</b> {r.text}</div>
                        ))}
                      </div>
                      <Chip kind={t.st === 'Resolved' ? 'good' : t.st === 'Open' ? 'warn' : 'info'}>{t.st}</Chip>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {modal.type === 'keys' && (
          <>
            <div className="card-head">
              <h2>Keyboard shortcuts</h2>
              <button className="btn sm" onClick={close}>Close</button>
            </div>
            <dl className="keys">
              <dt><kbd>Ctrl</kbd> <kbd>K</kbd></dt><dd>Search pages, students, lessons and commands</dd>
              <dt><kbd>?</kbd></dt><dd>Show this list</dd>
              <dt><kbd>[</kbd></dt><dd>Collapse or expand the sidebar</dd>
              <dt><kbd>1</kbd>–<kbd>9</kbd></dt><dd>Jump to the nth page in the sidebar</dd>
              <dt><kbd>/</kbd></dt><dd>Filter the first table on the page</dd>
              <dt><kbd>T</kbd></dt><dd>Switch colour theme</dd>
              <dt><kbd>↑</kbd> <kbd>↓</kbd> <kbd>Enter</kbd></dt><dd>Move between table rows, open details</dd>
              <dt><kbd>Esc</kbd></dt><dd>Close dialogs and panels</dd>
            </dl>
          </>
        )}

        {modal.type === 'aiInfo' && (
          <>
            <div className="card-head">
              <h2>How AI works in Robogenesis</h2>
              <button className="btn sm" onClick={close}>Close</button>
            </div>
            <div className="stack" style={{ marginTop: 8 }}>
              <div className="aib"><b>People decide.</b><div className="small muted">AI suggests. Trainers, parents and admins make every decision. Nothing is sent or graded without a person pressing the button.</div></div>
              <div className="aib"><b>You can see why.</b><div className="small muted">Each score and plan shows its reasons in plain words, built from lessons, attendance, quizzes and projects.</div></div>
              <div className="aib"><b>Parents are in control.</b><div className="small muted">Parents can switch off the study plan, RoboBuddy and progress insights in the consent centre at any time.</div></div>
              <div className="aib"><b>Safe for children.</b><div className="small muted">No advertising, no profiling for anything except learning, no personal details sent to a model, and a caring check-in if a child seems unsafe.</div></div>
              <div className="aib"><b>Demo note.</b><div className="small muted">In this simulation the AI is rule-based so you can try every flow. The real build uses a guard-railed language model and a tested early-warning model, checked for fairness across sections and genders.</div></div>
            </div>
          </>
        )}

        {modal.type === 'copy' && (
          <>
            <div className="card-head">
              <h2>{modal.label}</h2>
              <button className="btn sm" onClick={close}>Close</button>
            </div>
            <p className="muted small" style={{ marginBottom: 8 }}>Select all and copy.</p>
            <textarea readOnly style={{ minHeight: 200 }} className="mono" value={modal.text} />
          </>
        )}

        {modal.type === 'tempPw' && (
          <>
            <div className="card-head">
              <h2>Password reset</h2>
              <button className="btn sm" onClick={close}>Close</button>
            </div>
            <p>Temporary password for <b>{modal.userName}</b>:</p>
            <p className="mono" style={{ fontSize: 20, margin: '10px 0' }}>{modal.tempPassword}</p>
            <p className="muted small">In production, a reset link is emailed instead of displaying a temporary password.</p>
          </>
        )}

        {modal.type === 'pillars' && (
          <>
            <div className="card-head">
              <h2>Six pillars of Robogenesis LMS</h2>
              <button className="btn sm" onClick={close}>Close</button>
            </div>
            <div className="tour" style={{ marginTop: 10 }}>
              {PILLARS.map(([t, d, r, v]) => (
                <button key={t} onClick={() => { close(); navigate(r, v); }}>
                  <b>{t}</b>
                  <span>{d}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
    {activeCel && <CelebrationModal item={activeCel} onClose={dismissCelebration} navigate={navigate} role={role} />}
    </>
  );
}
