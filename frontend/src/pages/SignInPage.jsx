import React, { useState, useEffect } from 'react';
import { useLms } from '../context/LmsContext';
import { LOGO_MARK } from '../assets/brandAssets';
import { Icon } from '../utils/icons';
import { apiRequest } from '../api/client';
import { AvatarPicker } from '../utils/cartoonAvatars';

const USER_PROFILES = {
  student: {
    id: 'student',
    label: 'Student',
    portalTitle: 'Student Lab Portal',
    badge: 'Lab Learner',
    icon: 'bolt',
    desc: 'Join your class, build & track progress',
    tagline: 'Access lessons, robotics challenges, portfolio & team War Rooms.',
    supportsCodeLogin: true,
    defaultLoginMethod: 'code',
    supportsSchoolContext: false,
    codeLabel: 'Student Code',
    codePlaceholder: 'e.g. RG-7A-0001',
    pinLabel: '4-digit Lab PIN',
    emailLabel: 'Student Email',
    emailPlaceholder: 'student@school.edu',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter your password',
    tips: [
      'Sign in fastest during lab class with your Student Code (RG-...) and 4-digit PIN.',
      'Prefer email login? Switch tabs above or ask your trainer if you forgot your PIN.'
    ],
    cta: 'Sign in as Student',
    forgotHelp: 'Ask your Robotics Trainer or School Admin to reset your password or Lab PIN.'
  },
  mentor: {
    id: 'mentor',
    label: 'Trainer',
    portalTitle: 'Trainer & Coach Portal',
    badge: 'Lab Coach',
    icon: 'lab',
    desc: 'Manage classes, kits, competitions & war rooms',
    tagline: 'Mark attendance, manage kit inventory, evaluate builds & lead War Rooms.',
    supportsCodeLogin: false,
    defaultLoginMethod: 'email',
    supportsSchoolContext: true,
    emailLabel: 'Trainer Work Email',
    emailPlaceholder: 'trainer@school.edu',
    passwordLabel: 'Trainer Password',
    passwordPlaceholder: 'Enter your trainer password',
    tips: [
      'Sign in with the trainer email allotted to your school classes.',
      'Opens class attendance, kit assignments, submissions grading & multi-team War Rooms.'
    ],
    cta: 'Sign in as Trainer',
    forgotHelp: 'Enter your registered trainer email or request a reset from your School Admin.'
  },
  parent: {
    id: 'parent',
    label: 'Parent',
    portalTitle: 'Parent & Guardian Portal',
    badge: 'Family Access',
    icon: 'users',
    desc: 'Follow attendance & weekly progress',
    tagline: 'View live session attendance, kit status, consent controls & weekly reports.',
    supportsCodeLogin: false,
    defaultLoginMethod: 'email',
    supportsSchoolContext: true,
    emailLabel: 'Registered Parent Email',
    emailPlaceholder: 'parent@email.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter your password',
    tips: [
      'Monitor class attendance alerts, project feedback, and trainer announcements.',
      'Manage learning-record consents and data visibility preferences anytime.'
    ],
    cta: 'Sign in as Parent',
    forgotHelp: 'Enter the email address registered with your child’s school.'
  },
  admin: {
    id: 'admin',
    label: 'School Admin',
    portalTitle: 'School Office Portal',
    badge: 'Administration',
    icon: 'school',
    desc: 'Register school, grades, staff & students',
    tagline: 'Manage student admissions, grades & sections, trainer allotments & records.',
    supportsCodeLogin: false,
    defaultLoginMethod: 'email',
    supportsSchoolContext: true,
    emailLabel: 'School Office Email',
    emailPlaceholder: 'office@school.edu',
    passwordLabel: 'Admin Password',
    passwordPlaceholder: 'Enter your school admin password',
    tips: [
      'Admit students individually or via CSV, configure grades/sections, and allot trainers.',
      'Audit school-wide consent compliance and kit requests.'
    ],
    cta: 'Sign in as School Admin',
    forgotHelp: 'Enter your school office email or contact Robogenesis Program HQ.'
  },
  hq: {
    id: 'hq',
    label: 'Program HQ',
    portalTitle: 'Robogenesis Program HQ',
    badge: 'Central Ops',
    icon: 'shield',
    desc: 'Manage all partner schools & platform',
    tagline: 'Oversee partner schools, publish curriculum, push competitions & resolve tickets.',
    supportsCodeLogin: false,
    defaultLoginMethod: 'email',
    supportsSchoolContext: false,
    emailLabel: 'Program HQ Email',
    emailPlaceholder: 'team@robogenesis.in',
    passwordLabel: 'HQ Password',
    passwordPlaceholder: 'Enter your HQ password',
    tips: [
      'Authorized Azhizen Academy & Robogenesis program coordinators only.',
      'All school management, password resets, and kit dispatches are audit-logged.'
    ],
    cta: 'Sign in to Program HQ',
    forgotHelp: 'Contact the primary Robogenesis system owner for HQ credential recovery.'
  }
};

const LOGIN_ROLE_ORDER = ['student', 'mentor', 'parent', 'admin', 'hq'];
const SIGNUP_ROLE_ORDER = ['admin', 'mentor', 'student', 'parent', 'hq'];

export function SignInPage() {
  const { login, register } = useLms();

  const initialPage = typeof window !== 'undefined' && window.location.hash === '#/signup' ? 'signup' : 'login';
  const [page, setPage] = useState(initialPage);

  // Role-specific sign-in state
  const [loginRole, setLoginRole] = useState('student');
  const [loginMethod, setLoginMethod] = useState(USER_PROFILES.student.defaultLoginMethod);
  const [loginSchool, setLoginSchool] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [secret, setSecret] = useState('');

  // Role-specific sign-up state
  const [regRole, setRegRole] = useState('admin');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPw, setRegPw] = useState('');
  const [regConfirmPw, setRegConfirmPw] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regSchool, setRegSchool] = useState('');
  const [regSchoolSelect, setRegSchoolSelect] = useState('__new__');
  const [regCity, setRegCity] = useState('');
  const [regBoard, setRegBoard] = useState('CBSE');
  const [regGrade, setRegGrade] = useState('7');
  const [regSec, setRegSec] = useState('A');
  const [regParentPhone, setRegParentPhone] = useState('');
  const [regChildCode, setRegChildCode] = useState('');
  const [regAvatar, setRegAvatar] = useState('bot:ocean');
  const [schoolsList, setSchoolsList] = useState([]);

  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [mismatchRole, setMismatchRole] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(0);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMsg, setForgotMsg] = useState(null);

  const activeLoginProfile = USER_PROFILES[loginRole] || USER_PROFILES.student;

  useEffect(() => {
    document.title = page === 'signup' ? 'Sign up · Robogenesis LMS' : `${activeLoginProfile.label} Sign in · Robogenesis LMS`;
    if (typeof window !== 'undefined') {
      const targetHash = page === 'signup' ? '#/signup' : '#/login';
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    }
  }, [page, activeLoginProfile.label]);

  useEffect(() => {
    const onHash = () => {
      setPage(window.location.hash === '#/signup' ? 'signup' : 'login');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    apiRequest('/api/auth/schools')
      .then(res => {
        const list = res.schools || [];
        setSchoolsList(list);
        if (list.length > 0) {
          setRegSchoolSelect(list[0].name);
          setRegSchool(list[0].name);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const t = setTimeout(() => setLockSeconds(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [lockSeconds]);

  const selectLoginRole = nextRole => {
    const profile = USER_PROFILES[nextRole] || USER_PROFILES.student;
    setLoginRole(nextRole);
    setLoginMethod(profile.defaultLoginMethod);
    setError('');
    setMismatchRole('');
    setShowPw(false);
    setSecret('');
    if (!profile.supportsCodeLogin && loginMethod === 'code') {
      setIdentifier('');
    }
  };

  const switchPage = next => {
    setPage(next);
    setError('');
    setMismatchRole('');
    setShowPw(false);
    if (next === 'signup') {
      setRegRole(loginRole);
    } else {
      selectLoginRole(regRole);
    }
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (lockSeconds > 0 && page === 'login') return;
    setError('');
    setMismatchRole('');

    if (page === 'signup') {
      if (regName.trim().length < 2) return setError('Enter your full name.');
      if (!/.+@.+\..+/.test(regEmail.trim())) return setError('Enter a valid email address.');
      if (regPw.length < 6) return setError('Password must be at least 6 characters.');
      if (regPw !== regConfirmPw) return setError('Passwords do not match.');
      const chosenSchool = regRole === 'hq'
        ? 'Robogenesis HQ'
        : (regSchoolSelect !== '__new__' ? regSchoolSelect : regSchool).trim();
      if (regRole !== 'hq' && !chosenSchool) return setError('Enter your school name.');
      if (regRole === 'student' && regPin && !/^\d{4}$/.test(regPin)) {
        return setError('Student PIN must be 4 digits.');
      }

      setSubmitting(true);
      try {
        await register({
          role: regRole,
          name: regName.trim(),
          email: regEmail.trim(),
          password: regPw,
          pin: regPin,
          schoolName: chosenSchool,
          city: regCity.trim(),
          board: regBoard,
          parentPhone: regParentPhone.trim(),
          childCode: regChildCode.trim().toUpperCase(),
          grade: regGrade,
          section: regSec,
          avatar: regAvatar
        });
      } catch (err) {
        setError(err.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const effectiveMode = activeLoginProfile.supportsCodeLogin ? loginMethod : 'email';
    setSubmitting(true);
    try {
      await login(effectiveMode, identifier, secret, loginRole);
    } catch (err) {
      setError(err.message);
      if (err.data?.lockSeconds) setLockSeconds(err.data.lockSeconds);
      if (err.data?.actualRole && USER_PROFILES[err.data.actualRole]) {
        setMismatchRole(err.data.actualRole);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const sendForgot = async () => {
    try {
      const res = await apiRequest('/api/auth/forgot', {
        method: 'POST',
        body: { email: forgotEmail }
      });
      setForgotMsg({ ok: true, text: res.message });
    } catch (err) {
      setForgotMsg({ ok: false, text: err.message });
    }
  };

  const effectiveLoginMethod = activeLoginProfile.supportsCodeLogin ? loginMethod : 'email';

  return (
    <div id="login" className="login">
      <div className="lp">
        <div className={`si ${page === 'signup' ? 'si-signup' : 'si-login'}`}>
          <section className="si-form">
            <div className="auth-top">
              <div className="si-brand" style={{ marginBottom: 0 }}>
                <img src={LOGO_MARK} alt="Azhizen Academy" height="32" />
                <div>
                  <b>Azhizen Academy</b>
                  <span className="auth-subbrand">Robogenesis LMS</span>
                </div>
              </div>
              <div className="seg auth-mode-seg" role="tablist" aria-label="Authentication mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={page === 'login'}
                  className={page === 'login' ? 'on' : ''}
                  onClick={() => switchPage('login')}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={page === 'signup'}
                  className={page === 'signup' ? 'on' : ''}
                  onClick={() => switchPage('signup')}
                >
                  Sign up
                </button>
              </div>
            </div>

            <div className="auth-heading">
              <h1>{page === 'signup' ? 'Create your account' : 'Choose your portal to sign in'}</h1>
              <p className="muted">
                {page === 'signup'
                  ? 'Set up your school admin, trainer, student, parent, or HQ account.'
                  : 'Select your user role to load the tailored sign-in form for your workspace.'}
              </p>
            </div>

            <div className="login-card auth-card">
              {page === 'login' ? (
                <div className="stack" style={{ gap: 16 }}>
                  <div className="login-role-grid" role="tablist" aria-label="Select user type">
                    {LOGIN_ROLE_ORDER.map(rid => {
                      const p = USER_PROFILES[rid];
                      const active = loginRole === rid;
                      return (
                        <button
                          key={rid}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          className={`login-role-tab ${active ? 'on' : ''}`}
                          onClick={() => selectLoginRole(rid)}
                        >
                          <Icon name={p.icon} />
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="role-banner">
                    <div className="role-banner-ic">
                      <Icon name={activeLoginProfile.icon} />
                    </div>
                    <div className="role-banner-body">
                      <div className="role-banner-title">
                        <span>{activeLoginProfile.portalTitle}</span>
                        <span className="role-banner-badge">{activeLoginProfile.badge}</span>
                      </div>
                      <div className="role-banner-sub">{activeLoginProfile.tagline}</div>
                    </div>
                  </div>

                  {activeLoginProfile.supportsCodeLogin && (
                    <div className="seg" role="tablist" aria-label="Student sign-in method">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={effectiveLoginMethod === 'code'}
                        className={effectiveLoginMethod === 'code' ? 'on' : ''}
                        onClick={() => { setLoginMethod('code'); setError(''); setMismatchRole(''); setIdentifier(''); setSecret(''); }}
                      >
                        Student Code & PIN
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={effectiveLoginMethod === 'email'}
                        className={effectiveLoginMethod === 'email' ? 'on' : ''}
                        onClick={() => { setLoginMethod('email'); setError(''); setMismatchRole(''); setIdentifier(''); setSecret(''); }}
                      >
                        Email & Password
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} noValidate>
                    {effectiveLoginMethod === 'code' ? (
                      <div className="stack" style={{ gap: 14 }}>
                        <div className="field">
                          <label htmlFor="l-code">{activeLoginProfile.codeLabel}</label>
                          <input
                            id="l-code"
                            autoComplete="username"
                            placeholder={activeLoginProfile.codePlaceholder}
                            style={{ textTransform: 'uppercase' }}
                            value={identifier}
                            onChange={e => setIdentifier(e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="l-pin">{activeLoginProfile.pinLabel}</label>
                          <div className="input-wrap">
                            <input
                              id="l-pin"
                              type={showPw ? 'text' : 'password'}
                              inputMode="numeric"
                              maxLength={4}
                              placeholder="Enter 4-digit PIN"
                              value={secret}
                              onChange={e => setSecret(e.target.value.replace(/\D/g, ''))}
                            />
                            <button
                              type="button"
                              className="eye"
                              aria-label={showPw ? 'Hide PIN' : 'Show PIN'}
                              onClick={() => setShowPw(s => !s)}
                            >
                              <Icon name={showPw ? 'eyeoff' : 'eye'} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="stack" style={{ gap: 14 }}>
                        {activeLoginProfile.supportsSchoolContext && schoolsList.length > 0 && (
                          <div className="field">
                            <label htmlFor="l-sch">School (optional filter)</label>
                            <select
                              id="l-sch"
                              className="in"
                              value={loginSchool}
                              onChange={e => setLoginSchool(e.target.value)}
                            >
                              <option value="">All partner schools (auto-detect from email)</option>
                              {schoolsList.map(s => (
                                <option key={s.name} value={s.name}>
                                  {s.name}{s.city ? ` (${s.city})` : ''}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        <div className="field">
                          <label htmlFor="l-email">{activeLoginProfile.emailLabel}</label>
                          <input
                            id="l-email"
                            type="email"
                            autoComplete="username"
                            placeholder={activeLoginProfile.emailPlaceholder}
                            value={identifier}
                            onChange={e => setIdentifier(e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="l-pw">{activeLoginProfile.passwordLabel}</label>
                          <div className="input-wrap">
                            <input
                              id="l-pw"
                              type={showPw ? 'text' : 'password'}
                              autoComplete="current-password"
                              placeholder={activeLoginProfile.passwordPlaceholder}
                              value={secret}
                              onChange={e => setSecret(e.target.value)}
                            />
                            <button
                              type="button"
                              className="eye"
                              aria-label={showPw ? 'Hide password' : 'Show password'}
                              onClick={() => setShowPw(s => !s)}
                            >
                              <Icon name={showPw ? 'eyeoff' : 'eye'} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {error && (
                      <div style={{ marginTop: 14 }} role="alert" aria-live="polite">
                        <div className="err">
                          <Icon name="alert" />
                          <div className="stack" style={{ gap: 6 }}>
                            <span>{lockSeconds > 0 ? `Too many attempts. Try again in ${lockSeconds} s.` : error}</span>
                            {mismatchRole && USER_PROFILES[mismatchRole] && (
                              <button
                                type="button"
                                className="btn sm"
                                style={{ alignSelf: 'flex-start' }}
                                onClick={() => selectLoginRole(mismatchRole)}
                              >
                                Switch to {USER_PROFILES[mismatchRole].label} sign in
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      className="btn pri lg"
                      type="submit"
                      disabled={submitting || lockSeconds > 0}
                      style={{ marginTop: 16, width: '100%' }}
                    >
                      {submitting ? <span className="spin" /> : activeLoginProfile.cta}
                    </button>

                    <div className="auth-tips" style={{ marginTop: 14 }}>
                      {activeLoginProfile.tips.map((tip, i) => (
                        <div key={i}>
                          <Icon name="check" />
                          <span>{tip}</span>
                        </div>
                      ))}
                    </div>

                    <div className="auth-footer">
                      <button type="button" className="linkbtn small" onClick={() => { setForgotMsg(null); setForgotOpen(true); }}>
                        Forgot password?
                      </button>
                      <span className="muted" aria-hidden="true">·</span>
                      <span className="small muted">
                        New {activeLoginProfile.label.toLowerCase()}?{' '}
                        <button type="button" className="linkbtn" onClick={() => switchPage('signup')}>
                          Register as {activeLoginProfile.label}
                        </button>
                      </span>
                    </div>
                  </form>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate>
                  <div className="stack" style={{ gap: 14 }}>
                    <div className="field">
                      <label>Select account role</label>
                      <div className="login-role-grid" role="radiogroup" aria-label="Account role">
                        {SIGNUP_ROLE_ORDER.map(rid => {
                          const r = USER_PROFILES[rid];
                          return (
                            <button
                              key={r.id}
                              type="button"
                              role="radio"
                              aria-checked={regRole === r.id}
                              className={`login-role-tab ${regRole === r.id ? 'on' : ''}`}
                              onClick={() => { setRegRole(r.id); setError(''); }}
                            >
                              <Icon name={r.icon} />
                              <span>{r.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid g2">
                      <div className="field">
                        <label htmlFor="rg-n">Full name</label>
                        <input
                          id="rg-n"
                          type="text"
                          placeholder="Your full name"
                          value={regName}
                          onChange={e => setRegName(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="rg-e">Email address</label>
                        <input
                          id="rg-e"
                          type="email"
                          placeholder={USER_PROFILES[regRole]?.emailPlaceholder || 'you@school.org'}
                          value={regEmail}
                          onChange={e => setRegEmail(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid g2">
                      <div className="field">
                        <label htmlFor="rg-p">Password</label>
                        <div className="input-wrap">
                          <input
                            id="rg-p"
                            type={showPw ? 'text' : 'password'}
                            placeholder="Minimum 6 characters"
                            value={regPw}
                            onChange={e => setRegPw(e.target.value)}
                          />
                          <button
                            type="button"
                            className="eye"
                            aria-label={showPw ? 'Hide password' : 'Show password'}
                            onClick={() => setShowPw(s => !s)}
                          >
                            <Icon name={showPw ? 'eyeoff' : 'eye'} />
                          </button>
                        </div>
                      </div>
                      <div className="field">
                        <label htmlFor="rg-cp">Confirm password</label>
                        <input
                          id="rg-cp"
                          type={showPw ? 'text' : 'password'}
                          placeholder="Re-enter password"
                          value={regConfirmPw}
                          onChange={e => setRegConfirmPw(e.target.value)}
                        />
                      </div>
                    </div>

                    {regRole !== 'hq' && (
                      <div className="stack" style={{ gap: 14 }}>
                        {schoolsList.length > 0 && (
                          <div className="field">
                            <label htmlFor="rg-sch-sel">School</label>
                            <select
                              id="rg-sch-sel"
                              className="in"
                              value={regSchoolSelect}
                              onChange={e => setRegSchoolSelect(e.target.value)}
                            >
                              {schoolsList.map(s => (
                                <option key={s.name} value={s.name}>
                                  {s.name}{s.city ? ` (${s.city})` : ''}
                                </option>
                              ))}
                              <option value="__new__">+ Enter a new school</option>
                            </select>
                          </div>
                        )}
                        {(schoolsList.length === 0 || regSchoolSelect === '__new__') && (
                          <div className="grid g2">
                            <div className="field">
                              <label htmlFor="rg-sch">School name</label>
                              <input
                                id="rg-sch"
                                type="text"
                                placeholder="e.g. Bharathi Vidya Mandir"
                                value={regSchool}
                                onChange={e => setRegSchool(e.target.value)}
                              />
                            </div>
                            <div className="field">
                              <label htmlFor="rg-city">City</label>
                              <input
                                id="rg-city"
                                type="text"
                                placeholder="e.g. Coimbatore"
                                value={regCity}
                                onChange={e => setRegCity(e.target.value)}
                              />
                            </div>
                          </div>
                        )}
                        {regRole === 'admin' && (schoolsList.length === 0 || regSchoolSelect === '__new__') && (
                          <div className="field">
                            <label htmlFor="rg-board">Education Board</label>
                            <select id="rg-board" className="in" value={regBoard} onChange={e => setRegBoard(e.target.value)}>
                              {['CBSE', 'ICSE', 'State Board', 'Matriculation', 'IB'].map(b => (
                                <option key={b} value={b}>{b}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    )}

                    {regRole === 'parent' && (
                      <div className="grid g2">
                        <div className="field">
                          <label htmlFor="rg-pmob">Parent Mobile (optional)</label>
                          <input
                            id="rg-pmob"
                            type="tel"
                            placeholder="10-digit mobile number"
                            value={regParentPhone}
                            onChange={e => setRegParentPhone(e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="rg-ccode">Child’s Student Code (optional)</label>
                          <input
                            id="rg-ccode"
                            type="text"
                            placeholder="e.g. RG-7A-0001"
                            style={{ textTransform: 'uppercase' }}
                            value={regChildCode}
                            onChange={e => setRegChildCode(e.target.value)}
                          />
                        </div>
                      </div>
                    )}

                    {regRole === 'student' && (
                      <>
                        <div className="grid g3">
                          <div className="field">
                            <label htmlFor="rg-g">Grade</label>
                            <select id="rg-g" className="in" value={regGrade} onChange={e => setRegGrade(e.target.value)}>
                              {['5', '6', '7', '8', '9', '10', '11', '12'].map(g => (
                                <option key={g} value={g}>Grade {g}</option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="rg-s">Section</label>
                            <select id="rg-s" className="in" value={regSec} onChange={e => setRegSec(e.target.value)}>
                              {['A', 'B', 'C', 'D', '-'].map(s => (
                                <option key={s} value={s}>{s === '-' ? 'No section' : `Section ${s}`}</option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="rg-pin">4-digit PIN (optional)</label>
                            <input
                              id="rg-pin"
                              type="text"
                              inputMode="numeric"
                              maxLength={4}
                              placeholder="e.g. 2026"
                              value={regPin}
                              onChange={e => setRegPin(e.target.value.replace(/\D/g, ''))}
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label>Choose avatar</label>
                          <AvatarPicker compact value={regAvatar} onChange={setRegAvatar} />
                        </div>
                      </>
                    )}

                    {error && (
                      <div role="alert" aria-live="polite">
                        <div className="err">
                          <Icon name="alert" />
                          <span>{error}</span>
                        </div>
                      </div>
                    )}

                    <button
                      className="btn pri lg"
                      type="submit"
                      disabled={submitting}
                      style={{ width: '100%' }}
                    >
                      {submitting ? <span className="spin" /> : `Create ${USER_PROFILES[regRole]?.label || ''} account`}
                    </button>

                    <div className="auth-footer" style={{ justifyContent: 'center' }}>
                      <span className="small muted">
                        Already registered?{' '}
                        <button type="button" className="linkbtn" onClick={() => switchPage('login')}>
                          Sign in
                        </button>
                      </span>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </section>
        </div>
      </div>

      {forgotOpen && (
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setForgotOpen(false); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Reset your password">
            <div className="card-head">
              <h2>Reset {activeLoginProfile.label} credentials</h2>
              <button className="btn sm" onClick={() => setForgotOpen(false)}>Close</button>
            </div>
            <p className="muted small" style={{ marginBottom: 12 }}>
              {activeLoginProfile.forgotHelp}
            </p>
            <div className="field">
              <label htmlFor="fe">{activeLoginProfile.emailLabel}</label>
              <input
                id="fe"
                type="email"
                placeholder={activeLoginProfile.emailPlaceholder}
                value={forgotEmail}
                onChange={e => setForgotEmail(e.target.value)}
              />
            </div>
            {forgotMsg && (
              <div style={{ marginTop: 12 }}>
                <div className={forgotMsg.ok ? 'okmsg' : 'err'}>{forgotMsg.text}</div>
              </div>
            )}
            <div className="inline" style={{ marginTop: 14 }}>
              <button className="btn pri" onClick={sendForgot}>Send reset link</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
