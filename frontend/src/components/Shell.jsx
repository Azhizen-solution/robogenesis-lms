import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLms } from '../context/LmsContext';
import { Icon } from '../utils/icons';
import { LOGO_MARK } from '../assets/brandAssets';
import { useFocusTrap } from '../utils/focusTrap';
import { CartoonAvatar } from '../utils/cartoonAvatars';
import {
  NAV_BY_ROLE, CRUMB, ME_NAME, MENTOR_NAME, initials, clsShort, taskStatus,
  assignStatus, forName, studentWatchState, spct, TODAY, dlabel, countdownParts
} from '../utils/helpers';
import { Modals } from './Modals';

export function Shell({ children }) {
  const {
    user, state, role, view, navigate,
    theme, cycleTheme,
    collapsed, setCollapsed, navOpen, setNavOpen,
    density, setDensity,
    toasts, dismissToast,
    setModal, confirmState, setConfirmState,
    drawer, setDrawer,
    paletteOpen, setPaletteOpen,
    tip, logout, mutate, copyText,
    setOpenLessonId, setRecordStudentId
  } = useLms();

  const [popOpen, setPopOpen] = useState(null);
  const [palQuery, setPalQuery] = useState('');
  const [palSel, setPalSel] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [alertRoleChoice, setAlertRoleChoice] = useState('Robot Driver');
  const [alertPhone, setAlertPhone] = useState('');
  const [alertNotes, setAlertNotes] = useState('');
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width:860px)').matches);
  const mainRef = useRef(null);
  const paletteRef = useRef(null);
  const drawerRef = useRef(null);
  const confirmRef = useRef(null);

  const warRooms = useMemo(() => {
    if (!state) return [];
    return state.warRooms?.length ? state.warRooms : (state.war ? [state.war] : []);
  }, [state]);

  const navItems = useMemo(() => {
    const base = [...(NAV_BY_ROLE[role] || [])].map(item => [...item]);
    const myWarLive = warRooms.some(w => w.team?.includes(user?.name || ME_NAME) || w.team?.includes(ME_NAME));
    if (role === 'student' && myWarLive && !base.some(x => x[0] === 'war')) {
      const idx = base.findIndex(x => x[0] === 'board');
      base.splice(idx + 1, 0, ['war', 'War Room', 'flag']);
    }
    if (role === 'mentor') {
      const classes = state?.classes || [];
      const mine = classes.filter(c => c.mentor_name === user?.name);
      const firstCode = mine[0]?.code || classes[0]?.code || '';
      const clsItem = base.find(x => x[0] === 'class');
      if (clsItem) clsItem[1] = firstCode ? `Class ${firstCode}` : 'My Class';
    }
    return base;
  }, [role, warRooms, user?.name, state?.classes]);

  const currentView = view[role] || navItems[0]?.[0];
  const currentNav = navItems.find(x => x[0] === currentView);

  useEffect(() => {
    const mq = window.matchMedia('(max-width:860px)');
    const onResize = () => {
      setIsMobile(mq.matches);
      if (!mq.matches) setNavOpen(false);
    };
    onResize();
    mq.addEventListener('change', onResize);
    return () => mq.removeEventListener('change', onResize);
  }, [setNavOpen]);

  useEffect(() => {
    document.body.classList.toggle('railx', !collapsed);
  }, [collapsed]);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [role, currentView]);

  useFocusTrap(paletteRef, paletteOpen, () => setPaletteOpen(false));
  useFocusTrap(drawerRef, !!drawer, () => setDrawer(null));
  useFocusTrap(confirmRef, !!confirmState, () => setConfirmState(null));

  useEffect(() => {
    document.title = (currentNav ? `${currentNav[1]} · ` : '') + 'Robogenesis';
  }, [currentNav]);

  useEffect(() => {
    if (role !== 'student') return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [role]);

  const upcomingStudentComp = useMemo(() => {
    if (role !== 'student') return null;
    const comps = [...(state?.competitions || [])].sort((a, b) => a.date.localeCompare(b.date));
    return comps[0] || null;
  }, [role, state?.competitions]);

  const activeCompAlert = useMemo(() => {
    if (role !== 'student') return null;
    const al = state?.kv?.compAlert;
    if (!al) return null;
    const userKey = String(user?.id || user?.name || 'student');
    const dismissedKey = state?.kv?.dismissedCompAlerts?.[userKey];
    if (dismissedKey === `${al.id}:${al.updatedAt || 0}`) return null;
    return al;
  }, [role, user?.id, user?.name, state?.kv?.compAlert, state?.kv?.dismissedCompAlerts]);

  useEffect(() => {
    const closePop = e => {
      if (!e.target.closest('.popwrap')) setPopOpen(null);
    };
    document.addEventListener('click', closePop);
    return () => document.removeEventListener('click', closePop);
  }, []);

  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalQuery('');
        setPalSel(0);
        setPaletteOpen(true);
        return;
      }
      if (e.key === 'Escape') {
        if (paletteOpen) { setPaletteOpen(false); return; }
        if (drawer) { setDrawer(null); return; }
        if (confirmState) { setConfirmState(null); return; }
        if (navOpen) { setNavOpen(false); return; }
        setModal(null);
        setPopOpen(null);
        return;
      }
      const el = e.target;
      const typing = el && el.matches && el.matches('input,textarea,select,[contenteditable]');
      if (typing || e.ctrlKey || e.metaKey || e.altKey || paletteOpen) return;
      if (e.key === '?') { e.preventDefault(); setModal({ type: 'keys' }); }
      else if (e.key === '[') { e.preventDefault(); setCollapsed(c => !c); }
      else if (e.key.toLowerCase() === 't') { cycleTheme(); }
      else if (e.key === '/') {
        const tq = document.querySelector('.tb input[data-tq]');
        e.preventDefault();
        if (tq) tq.focus();
        else { setPalQuery(''); setPaletteOpen(true); }
      } else if (/^[1-9]$/.test(e.key)) {
        const item = navItems[Number(e.key) - 1];
        if (item) navigate(role, item[0]);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [paletteOpen, drawer, confirmState, navOpen, navItems, role, navigate, cycleTheme, setCollapsed, setModal, setPaletteOpen, setDrawer, setConfirmState, setNavOpen]);

  const roleNotes = state?.notifications?.[role] || [];
  const unreadNotesCount = roleNotes.filter(n => !n.read).length;

  const getNavBadge = id => {
    if (!state) return 0;
    const msgView = role === 'mentor' ? 'announce' : 'messages';
    if (id === msgView) {
      return (state.threads || []).filter(t => t.members.includes(role)).reduce((a, t) => a + (t.un[role] || 0), 0);
    }
    if (id === 'tasks') {
      return (state.tasks || []).filter(t => t.to === role && taskStatus(t, state.kv || {}, state.recordings || []) !== 'Done').length;
    }
    if (id === 'assign' && role === 'student') {
      return (state.assignments || [])
        .filter(a => forName(a, ME_NAME, state.teams))
        .filter(a => ['Not started', 'In progress', 'Returned'].includes(assignStatus(a, ME_NAME, state.submissions || [], state.teams))).length;
    }
    if (id === 'grading' && role === 'mentor') {
      return (state.submissions || []).filter(s => !s.grade).length;
    }
    if (id === 'recordings') {
      if (role === 'mentor') {
        const recSess = new Set((state.recordings || []).map(r => r.sess));
        return (state.sessions || []).filter(s => s.d <= TODAY && !s.x && !recSess.has(s.n)).length;
      }
      if (role === 'student') {
        return (state.recordings || []).filter(r => r.pub && studentWatchState(r, state.watch || {}) !== 'Completed').length;
      }
    }
    if (id === 'war') {
      if (role === 'mentor') return warRooms.length || (state.kv?.warReq ? 1 : 0);
      if (role === 'student') {
        const myName = user?.name || ME_NAME;
        return warRooms.filter(w => w.team?.includes(myName) || w.team?.includes(ME_NAME)).length;
      }
    }
    return 0;
  };

  const schoolBoxContent = useMemo(() => {
    const lv = state?.schoolSettings?.levelLabel || 'Grade';
    const board = state?.schoolSettings?.board || 'CBSE';
    const schools = state?.schools || [];
    const classes = state?.classes || [];
    const mine = classes.filter(c => c.mentor_name === (user?.name || MENTOR_NAME));
    const activeStudents = (state?.students || []).filter(s => s.status !== 'Left').length;
    const gradesCount = new Set(classes.map(c => c.grade)).size;
    const myStu = (state?.students || []).find(s => (user?.name && s.name === user.name) || s.me);
    const myLevel = myStu ? Math.floor((myStu.xp || 0) / 400) + 1 : 1;
    const totalHqStudents = schools.reduce((a, s) => a + (s.students_count || 0), 0);
    const schoolTitle = user?.schoolName || schools[0]?.name || 'Your School';
    const matchedSchool = schools.find(s => s.name?.toLowerCase() === schoolTitle.toLowerCase()) || schools[0];
    const schoolSub = matchedSchool?.city ? `${matchedSchool.city} · ${board}` : board;

    if (role === 'hq') {
      return (
        <div className="sch-wrap">
          <div className="sch-top">
            <span className="sch-crest"><Icon name="school" /></span>
            <div className="sch-title">
              <b>Robogenesis HQ</b>
              <small>Program Console</small>
            </div>
            <span className="sch-live" title="Live network"><i />LIVE</span>
          </div>
          <div className="sch-chips">
            <span className="sch-pill">{schools.length} Schools</span>
            <span className="sch-pill">{(totalHqStudents || activeStudents).toLocaleString('en-IN')} Learners</span>
          </div>
        </div>
      );
    }

    const stuGradePill = myStu?.class_code ? `Class ${myStu.class_code}` : (user?.sub || `${lv} Tracker`);
    const pills = (role === 'student' || role === 'parent')
      ? [stuGradePill, board, `Level ${myLevel}`]
      : role === 'mentor'
        ? [`${mine.length} Sections`, mine.slice(0, 3).map(c => clsShort(c, lv)).join(' · '), `${activeStudents} Students`]
        : [`${activeStudents} Students`, `${gradesCount} ${lv}s`, board];

    return (
      <div className="sch-wrap">
        <div className="sch-top">
          <span className="sch-crest"><Icon name="school" /></span>
          <div className="sch-title">
            <b>{schoolTitle}</b>
            <small>{schoolSub}</small>
          </div>
          <span className="sch-live" title="Campus active"><i />ACTIVE</span>
        </div>
        <div className="sch-chips">
          {pills.filter(Boolean).map((p, i) => (
            <span key={i} className="sch-pill">{p}</span>
          ))}
        </div>
      </div>
    );
  }, [role, state, user?.name, user?.schoolName, user?.sub]);

  const palItems = useMemo(() => {
    const out = [];
    navItems.forEach(([id, t, ic]) => out.push({ t, s: 'Go to page', ic, run: () => navigate(role, id) }));
    if (role === 'mentor' || role === 'admin') {
      (state?.students || []).filter(s => s.class_code === '7B').forEach(s => {
        out.push({
          t: s.name,
          s: role === 'admin' ? 'Student record' : 'Class 7B',
          ic: 'users',
          run: () => {
            if (role === 'admin') {
              setRecordStudentId(s.admission_no);
              navigate('admin', 'records');
            } else {
              navigate('mentor', 'class');
            }
          }
        });
      });
    }
    if (role === 'student') {
      (state?.course?.modules || []).flatMap(m => m.lessons).forEach(l => {
        out.push({
          t: l.t,
          s: 'Lesson',
          ic: 'book',
          run: () => {
            if (l.kind === 'ext') navigate('student', 'work');
            else {
              navigate('student', 'course');
              setOpenLessonId(l.id);
            }
          }
        });
      });
    }
    out.push(
      { t: 'Settings', s: 'Account', ic: 'gear', run: () => setModal({ type: 'settings' }) },
      { t: 'Help and support', s: 'Account', ic: 'help', run: () => setModal({ type: 'help' }) },
      { t: 'Switch colour theme', s: 'Appearance', ic: 'sun', run: cycleTheme },
      { t: 'Sign out', s: 'Account', ic: 'logout', run: logout }
    );
    const q = palQuery.trim().toLowerCase();
    const filtered = q ? out.filter(x => x.t.toLowerCase().includes(q) || x.s.toLowerCase().includes(q)) : out;
    return filtered.slice(0, 11);
  }, [navItems, role, state, palQuery, navigate, cycleTheme, logout, setModal, setOpenLessonId, setRecordStudentId]);

  const markNotesRead = () => {
    mutate('/api/lms/notifications/read', { method: 'POST' });
    setPopOpen(null);
  };

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <div className={`app ${collapsed ? 'collapsed' : ''} ${navOpen ? 'navopen' : ''}`} id="app">
        <aside className="side" aria-label="Sidebar">
          <div className="side-brand-wrap">
            <div className="brand">
              <img id="sideLogo" src={LOGO_MARK} alt="Azhizen Academy" height={collapsed ? 28 : 26} />
              {!collapsed && <span className="brand-name">Azhizen Academy</span>}
            </div>
            <div className="progname"><span className="prog-dot" />Robogenesis LMS</div>
          </div>
          <div className="school">{schoolBoxContent}</div>
          <div className="nav-label">{CRUMB[role]} Workspace</div>
          <nav className="nav" id="nav" aria-label="Main">
            {navItems.map(([id, label, ic]) => {
              const badge = getNavBadge(id);
              const active = currentView === id;
              return (
                <button
                  key={id}
                  className={`nav-item ${active ? 'on' : ''}`}
                  data-tip={label}
                  title={collapsed ? label : ''}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigate(role, id)}
                >
                  <span className="nav-ic"><Icon name={ic} /></span>
                  <span className="nav-txt">{label}</span>
                  {badge > 0 && <span className="nbd">{badge}</span>}
                </button>
              );
            })}
          </nav>
          <div className="side-prof popwrap" style={{ marginTop: 'auto' }}>
            {collapsed && !isMobile ? (
              <button
                className="rail-av"
                data-tip={`${user.name} · Profile`}
                aria-label="Account and profile menu"
                aria-haspopup="true"
                aria-expanded={popOpen === 'sideUser'}
                onClick={() => setPopOpen(p => (p === 'sideUser' ? null : 'sideUser'))}
              >
                <CartoonAvatar avatar={user.avatar} name={user.name} size={42} style={{ border: 0, boxShadow: 'none' }} />
              </button>
            ) : (
              <button
                className="rail-prof-btn"
                aria-label="Account and profile menu"
                aria-haspopup="true"
                aria-expanded={popOpen === 'sideUser'}
                onClick={() => setPopOpen(p => (p === 'sideUser' ? null : 'sideUser'))}
              >
                <span className="rail-av-wrap">
                  <CartoonAvatar avatar={user.avatar} name={user.name} size={36} />
                  <i className="av-online" />
                </span>
                <span className="rail-meta">
                  <b>{user.name}</b>
                  <small>{user.label}{role === 'student' ? ` · ${((state?.students || []).find(s => s.name === user?.name || s.me)?.xp ?? 0).toLocaleString('en-IN')} XP` : ''}</small>
                </span>
                <Icon name="gear" style={{ width: 16, height: 16, opacity: 0.75, flex: 'none' }} />
              </button>
            )}
            {popOpen === 'sideUser' && (
              <div className="side-pop" role="menu">
                <div className="pop-head" style={{ display: 'block' }}>
                  <b>{user.name}</b>
                  <div className="muted small">{user.email}</div>
                  <div className="muted small">{user.sub}</div>
                </div>
                {role === 'student' && (
                  <button className="pop-item" onClick={() => { setPopOpen(null); navigate('student', 'profile'); }}>
                    <Icon name="user" /><span><b>My Profile</b><span>Skills, practice time, achievements & standing</span></span>
                  </button>
                )}
                <button className="pop-item" onClick={() => { setPopOpen(null); setModal({ type: 'settings' }); }}>
                  <Icon name="gear" /><span><b>Settings</b><span>Password, language, notifications</span></span>
                </button>
                <button className="pop-item" onClick={() => { setPopOpen(null); setModal({ type: 'help' }); }}>
                  <Icon name="help" /><span><b>Help and support</b><span>Ask the Robogenesis team</span></span>
                </button>
                <button className="pop-item" onClick={() => { setPopOpen(null); cycleTheme(); }}>
                  <Icon name="moon" /><span><b>Colour theme</b><span>Now: {theme}. Select to change.</span></span>
                </button>
                <button className="pop-item" onClick={() => { setPopOpen(null); logout(); }}>
                  <Icon name="logout" /><span><b>Sign out</b><span>Return to the sign-in page</span></span>
                </button>
              </div>
            )}
          </div>
        </aside>

        <main ref={mainRef} className={`main enter ${density === 'compact' ? 'dens-compact' : ''}`} id="main" tabIndex={-1}>
          <header className="top">
            <button
              className="iconbtn navtoggle"
              id="navtoggle"
              aria-label="Toggle navigation"
              aria-expanded={isMobile ? navOpen : !collapsed}
              title="Toggle sidebar ( [ )"
              onClick={() => {
                if (isMobile) setNavOpen(o => !o);
                else setCollapsed(c => !c);
              }}
            >
              <span className="d"><Icon name="right" /></span>
              <span className="m"><Icon name="menu" /></span>
            </button>
            <div className="crumb" aria-label="Breadcrumb">
              <span>{CRUMB[role]}</span><i>/</i><b>{currentNav ? currentNav[1] : ''}</b>
            </div>
            <div className="tools">
              <button
                className="iconbtn searchpill"
                id="searchbtn"
                aria-label="Search"
                onClick={() => { setPalQuery(''); setPalSel(0); setPaletteOpen(true); }}
              >
                <Icon name="search" />
                <span>Search pages, lessons, students…</span>
              </button>
              <div className="popwrap">
                <button
                  className="iconbtn"
                  aria-label="Notifications"
                  aria-haspopup="true"
                  onClick={() => setPopOpen(p => (p === 'notes' ? null : 'notes'))}
                >
                  <Icon name="bell" />
                  {unreadNotesCount > 0 && <span className="nbadge">{unreadNotesCount}</span>}
                </button>
                {popOpen === 'notes' && (
                  <div className="pop">
                    <div className="pop-head">
                      <b>Notifications</b>
                      {unreadNotesCount > 0 ? (
                        <button className="linkbtn small" onClick={markNotesRead}>Mark all read</button>
                      ) : (
                        <span className="muted small">All read</span>
                      )}
                    </div>
                    {roleNotes.slice(0, 8).map(n => (
                      <button
                        key={n.id}
                        className={`pop-item ${!n.read ? 'new' : ''}`}
                        onClick={() => {
                          markNotesRead();
                          if (n.v) navigate(role, n.v);
                        }}
                      >
                        <Icon name={n.ic} />
                        <span><b>{n.t}</b><span>{n.d}</span></span>
                      </button>
                    ))}
                    {roleNotes.length === 0 && <div className="pop-empty">No notifications</div>}
                  </div>
                )}
              </div>
              <button
                className="iconbtn"
                id="themebtn"
                aria-label="Switch colour theme"
                title={`Theme: ${theme}`}
                onClick={cycleTheme}
              >
                <Icon name={theme === 'dark' ? 'moon' : 'sun'} />
              </button>
              <div className="popwrap">
                <button
                  className="userbtn"
                  aria-haspopup="true"
                  onClick={() => setPopOpen(p => (p === 'user' ? null : 'user'))}
                >
                  <CartoonAvatar avatar={user.avatar} name={user.name} size={32} />
                  <span><b>{user.name}</b><small>{user.label}</small></span>
                </button>
                {popOpen === 'user' && (
                  <div className="pop">
                    <div className="pop-head" style={{ display: 'block' }}>
                      <b>{user.name}</b>
                      <div className="muted small">{user.email}</div>
                      <div className="muted small">{user.sub}</div>
                    </div>
                    {role === 'student' && (
                      <button className="pop-item" onClick={() => { setPopOpen(null); navigate('student', 'profile'); }}>
                        <Icon name="user" /><span><b>My Profile</b><span>Skills, practice time, achievements & standing</span></span>
                      </button>
                    )}
                    <button className="pop-item" onClick={() => { setPopOpen(null); setModal({ type: 'settings' }); }}>
                      <Icon name="gear" /><span><b>Settings</b><span>Password, language, notifications</span></span>
                    </button>
                    <button className="pop-item" onClick={() => { setPopOpen(null); setModal({ type: 'help' }); }}>
                      <Icon name="help" /><span><b>Help and support</b><span>Ask the Robogenesis team</span></span>
                    </button>
                    <button className="pop-item" onClick={() => { setPopOpen(null); cycleTheme(); }}>
                      <Icon name="moon" /><span><b>Colour theme</b><span>Now: {theme}. Select to change.</span></span>
                    </button>
                    <button className="pop-item" onClick={() => { setPopOpen(null); logout(); }}>
                      <Icon name="logout" /><span><b>Sign out</b><span>Return to the sign-in page</span></span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>
          {role === 'student' && upcomingStudentComp && (() => {
            const cd = countdownParts(upcomingStudentComp.date, nowMs);
            const myName = user?.name || ME_NAME;
            const compObj = (state?.competitions || []).find(c => c.id === upcomingStudentComp.id) || upcomingStudentComp;
            const isReg = (compObj.registered || []).includes(myName);
            const isInt = (compObj.interested || []).some(x => x.name === myName);
            return (
              <div className="comp-timing-strip" role="status">
                <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <Icon name="flag" />
                  <b>Timing Alert · {upcomingStudentComp.n}</b>
                  <span className="small muted">{dlabel(upcomingStudentComp.date)} · {upcomingStudentComp.venue}</span>
                  {isReg ? <span className="chip good"><Icon name="check" /> Registered</span> : isInt ? <span className="chip info">Interest Sent</span> : null}
                </div>
                <div className="inline" style={{ gap: 10 }}>
                  <span className="comp-strip-clock">{cd.text}</span>
                  <button className="btn sm pri" onClick={() => navigate('student', 'comps')}>
                    {isInt || isReg ? 'View Competition' : 'Show Interest'}
                  </button>
                </div>
              </div>
            );
          })()}
          {children}
        </main>
      </div>
      <div className="scrim" onClick={() => setNavOpen(false)} />

      {/* Search Dialog */}
      {paletteOpen && (
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setPaletteOpen(false); }}>
          <div ref={paletteRef} className="modal pal" role="dialog" aria-modal="true" aria-label="Search pages, students and lessons">
            <input
              autoFocus
              className="in"
              placeholder="Search pages, students, lessons…"
              value={palQuery}
              onChange={e => { setPalQuery(e.target.value); setPalSel(0); }}
              onKeyDown={e => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setPalSel(s => Math.min(s + 1, palItems.length - 1)); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); setPalSel(s => Math.max(s - 1, 0)); }
                else if (e.key === 'Enter' && palItems[palSel]) { e.preventDefault(); setPaletteOpen(false); palItems[palSel].run(); }
              }}
            />
            <div className="res">
              {palItems.length > 0 ? palItems.map((x, i) => (
                <button
                  key={i}
                  className={`it ${i === palSel ? 'on' : ''}`}
                  onClick={() => { setPaletteOpen(false); x.run(); }}
                >
                  <Icon name={x.ic} />
                  <span>{x.t}</span>
                  <small>{x.s}</small>
                </button>
              )) : <p className="muted" style={{ padding: 12 }}>Nothing found.</p>}
            </div>
          </div>
        </div>
      )}

      {/* Row Detail Drawer */}
      {drawer && (
        <>
          <div className="drawer-scrim" onClick={() => setDrawer(null)} />
          <aside ref={drawerRef} className="drawer" role="dialog" aria-label={`Details: ${drawer.title}`}>
            <header>
              <h2>{drawer.title}</h2>
              <button className="iconbtn" onClick={() => setDrawer(null)} aria-label="Close details">
                <Icon name="x" />
              </button>
            </header>
            <div className="body">
              <dl className="kvl">
                {drawer.fields.map((f, idx) => (
                  <React.Fragment key={idx}>
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </React.Fragment>
                ))}
              </dl>
              <p className="muted small">Full record, audit trail and actions open from the role&apos;s own screens. This panel keeps the table scannable.</p>
            </div>
            <footer>
              <span className="muted small">{drawer.pos + 1} of {drawer.total}</span>
              <span className="inline">
                <button
                  className="btn sm"
                  onClick={() => copyText(drawer.fields.map(f => `${f.label}: ${f.value}`).join('\n'), 'Row')}
                >
                  Copy
                </button>
                <button
                  className="iconbtn"
                  style={{ width: 32, height: 32 }}
                  disabled={!drawer.onPrev}
                  onClick={drawer.onPrev}
                  aria-label="Previous row"
                >
                  <Icon name="left" />
                </button>
                <button
                  className="iconbtn"
                  style={{ width: 32, height: 32 }}
                  disabled={!drawer.onNext}
                  onClick={drawer.onNext}
                  aria-label="Next row"
                >
                  <Icon name="right" />
                </button>
              </span>
            </footer>
          </aside>
        </>
      )}

      {/* Confirmation Dialog */}
      {confirmState && (
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setConfirmState(null); }}>
          <div ref={confirmRef} className="modal" role="dialog" aria-modal="true" aria-label={confirmState.title}>
            <h2>{confirmState.title}</h2>
            <p className="muted" style={{ margin: '8px 0 18px' }}>{confirmState.body}</p>
            <div className="inline" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" autoFocus onClick={() => setConfirmState(null)}>Cancel</button>
              <button
                className={`btn ${confirmState.danger ? 'danger' : 'pri'}`}
                onClick={() => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  if (fn) fn();
                }}
              >
                {confirmState.ok || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Modals />

      {/* Student Automatic "Show Interest" Pop-up for Trainer-Updated Competitions */}
      {activeCompAlert && createPortal(
        <div className="overlay" style={{ zIndex: 65 }}>
          <div className="modal" style={{ maxWidth: 500 }} role="dialog" aria-modal="true" aria-label="Upcoming Competition Interest">
            <div className="card-head">
              <div>
                <span className="chip acc"><Icon name="mega" /> Competition Alert</span>
                <h2 style={{ marginTop: 6 }}>{activeCompAlert.name}</h2>
              </div>
              <button
                className="iconbtn"
                aria-label="Remind me later"
                onClick={() => mutate(`/api/lms/competitions/${activeCompAlert.id}/dismiss-alert`, { method: 'POST', body: { updatedAt: activeCompAlert.updatedAt } })}
              >
                <Icon name="x" />
              </button>
            </div>
            <p className="muted small" style={{ marginBottom: 10 }}>
              {activeCompAlert.message}
            </p>
            <div className="comp-popup-meta">
              <div><span className="small muted">Date</span><div><b>{dlabel(activeCompAlert.date)}</b></div></div>
              <div><span className="small muted">Venue</span><div><b>{activeCompAlert.venue}</b></div></div>
              <div><span className="small muted">Countdown</span><div><b>{countdownParts(activeCompAlert.date, nowMs).text}</b></div></div>
            </div>
            <div className="stack" style={{ marginTop: 12 }}>
              <div>
                <label className="small muted">Preferred Role</label>
                <select className="in" value={alertRoleChoice} onChange={e => setAlertRoleChoice(e.target.value)}>
                  <option>Robot Driver</option>
                  <option>Hardware Builder</option>
                  <option>Coder / PID</option>
                  <option>Sensor Tester</option>
                  <option>Strategist</option>
                </select>
              </div>
              <div>
                <label className="small muted">Contact Number (optional)</label>
                <input className="in" value={alertPhone} onChange={e => setAlertPhone(e.target.value)} placeholder="Parent / student phone" />
              </div>
              <div>
                <label className="small muted">Note for your trainer (optional)</label>
                <input className="in" value={alertNotes} onChange={e => setAlertNotes(e.target.value)} placeholder="e.g. Ready to test PID sensor builds!" />
              </div>
            </div>
            <div className="inline" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <button
                className="btn"
                onClick={() => mutate(`/api/lms/competitions/${activeCompAlert.id}/dismiss-alert`, { method: 'POST', body: { updatedAt: activeCompAlert.updatedAt } })}
              >
                Later
              </button>
              <button
                className="btn pri"
                onClick={async () => {
                  await mutate(
                    `/api/lms/competitions/${activeCompAlert.id}/interest`,
                    {
                      method: 'POST',
                      body: {
                        name: user?.name || ME_NAME,
                        classCode: '7B',
                        preferredRole: alertRoleChoice,
                        contact: alertPhone,
                        notes: alertNotes
                      }
                    },
                    `Interest recorded for ${activeCompAlert.name}! Your trainer will contact you for registration.`
                  );
                  setAlertPhone('');
                  setAlertNotes('');
                }}
              >
                Show Interest
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Chart Tooltip */}
      <div id="tip" role="tooltip" className={tip.on ? 'on' : ''} style={{ left: tip.x, top: tip.y }}>
        <b>{tip.title}</b>
        <small>{tip.sub}</small>
      </div>

      {/* Toast Host */}
      <div id="toasts">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.warn ? 'warn' : ''}`} role="status">
            <span>{t.msg}</span>
            {t.undo && (
              <button className="tact" onClick={() => { dismissToast(); t.undo(); }}>
                Undo
              </button>
            )}
            <button className="tx" aria-label="Dismiss" onClick={dismissToast}>×</button>
          </div>
        ))}
      </div>
    </>
  );
}
