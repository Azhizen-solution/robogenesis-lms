import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { apiRequest, getToken, setToken } from '../api/client';
import { NAV_BY_ROLE, first, ME_NAME } from '../utils/helpers';
import { computeCfStats } from '../utils/codeforces';

export const LmsContext = createContext(null);

export function LmsProvider({ children }) {
  const [user, setUser] = useState(null);
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState('student');
  const [view, setView] = useState({
    student: 'home',
    parent: 'home',
    mentor: 'class',
    admin: 'school',
    hq: 'overview'
  });
  const [openLessonId, setOpenLessonId] = useState(null);
  const [theme, setTheme] = useState('light');
  const [collapsed, setCollapsed] = useState(true);
  const [navOpen, setNavOpen] = useState(false);
  const [density, setDensity] = useState('comfortable');
  const [toasts, setToasts] = useState([]);
  const [modal, setModal] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [drawer, setDrawer] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [tip, setTip] = useState({ on: false, title: '', sub: '', x: 0, y: 0 });
  const [workSelectedAssignment, setWorkSelectedAssignment] = useState('');
  const [composeTarget, setComposeTarget] = useState(null);
  const [recordStudentId, setRecordStudentId] = useState('');
  const [adminScope, setAdminScope] = useState({ g: '', s: '' });
  const [recordScope, setRecordScope] = useState({ g: '', s: '' });
  const [trendRange, setTrendRange] = useState(12);
  const [showLabModal, setShowLabModal] = useState(false);
  const [pendingRecId, setPendingRecId] = useState(null);
  const [celebrationQueue, setCelebrationQueue] = useState([]);

  const toastTimerRef = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const enqueueCelebration = useCallback(items => {
    const arr = Array.isArray(items) ? items.filter(Boolean) : [items].filter(Boolean);
    if (arr.length) setCelebrationQueue(q => [...q, ...arr]);
  }, []);

  const dismissCelebration = useCallback(() => {
    setCelebrationQueue(q => q.slice(1));
  }, []);

  const showToast = useCallback((msg, opts = {}) => {
    const id = Date.now() + Math.random();
    clearTimeout(toastTimerRef.current);
    setToasts([{ id, msg, warn: !!opts.warn, undo: opts.undo || null }]);
    toastTimerRef.current = setTimeout(() => {
      setToasts([]);
    }, opts.undo ? 7000 : 3600);
  }, []);

  const dismissToast = useCallback(() => {
    clearTimeout(toastTimerRef.current);
    setToasts([]);
  }, []);

  const applyThemeAttr = useCallback(t => {
    const resolved = !t || t === 'auto' ? 'light' : t;
    document.documentElement.setAttribute('data-theme', resolved);
  }, []);

  const fetchState = useCallback(async () => {
    const res = await apiRequest('/api/lms/state');
    setState(res.state);
    return res.state;
  }, []);

  useEffect(() => {
    const tok = getToken();
    if (!tok) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const me = await apiRequest('/api/auth/me');
        setUser(me.user);
        setRole(me.user.role);
        const resolved = me.user.theme === 'dark' ? 'dark' : 'light';
        setTheme(resolved);
        applyThemeAttr(resolved);
        await fetchState();
      } catch (e) {
        setToken(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [applyThemeAttr, fetchState]);

  const login = useCallback(async (mode, identifier, secret, expectedRole = '') => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { mode, identifier, secret, expectedRole }
    });
    setToken(res.token);
    setUser(res.user);
    setRole(res.user.role);
    const resolved = res.user.theme === 'dark' ? 'dark' : 'light';
    setTheme(resolved);
    applyThemeAttr(resolved);
    const firstView = NAV_BY_ROLE[res.user.role][0][0];
    setView(v => ({ ...v, [res.user.role]: firstView }));
    setOpenLessonId(null);
    await fetchState();
    showToast(`Welcome, ${first(res.user.name)}`);
    return res.user;
  }, [applyThemeAttr, fetchState, showToast]);

  const register = useCallback(async payload => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: payload
    });
    setToken(res.token);
    setUser(res.user);
    setRole(res.user.role);
    const resolved = res.user.theme === 'dark' ? 'dark' : 'light';
    setTheme(resolved);
    applyThemeAttr(resolved);
    const firstView = (NAV_BY_ROLE[res.user.role] && NAV_BY_ROLE[res.user.role][0]?.[0]) || 'home';
    setView(v => ({ ...v, [res.user.role]: firstView }));
    setOpenLessonId(null);
    await fetchState();
    if (res.user.role === 'student') {
      enqueueCelebration({
        kind: 'course',
        title: `Welcome, ${first(res.user.name)}!`,
        subtitle: res.studentCode
          ? `Your student code is ${res.studentCode}. Use your email or student code to sign in.`
          : `Your student account is ready.`,
        xp: 0,
        pct: 0,
        avatar: res.user.avatar,
        icon: 'spark'
      });
    } else {
      showToast(`Account created. Welcome, ${first(res.user.name)}!`);
    }
    return res;
  }, [applyThemeAttr, fetchState, enqueueCelebration, showToast]);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch (_) {}
    setToken(null);
    setUser(null);
    setState(null);
    setModal(null);
    setDrawer(null);
    setPaletteOpen(false);
  }, []);

  const cycleTheme = useCallback(async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyThemeAttr(next);
    if (user) {
      try {
        const res = await apiRequest('/api/auth/preferences', {
          method: 'PATCH',
          body: { theme: next }
        });
        setUser(res.user);
      } catch (_) {}
    }
  }, [theme, applyThemeAttr, user]);

  const updatePrefs = useCallback(async patch => {
    const res = await apiRequest('/api/auth/preferences', {
      method: 'PATCH',
      body: patch
    });
    setUser(res.user);
    if (patch.avatar !== undefined) {
      await fetchState().catch(() => {});
    }
    return res.user;
  }, [fetchState]);

  const navigate = useCallback((r, v) => {
    const targetRole = r || role;
    setRole(targetRole);
    setView(prev => ({ ...prev, [targetRole]: v }));
    if (targetRole === 'student') setOpenLessonId(null);
    setNavOpen(false);
    setDrawer(null);
  }, [role]);

  const mutate = useCallback(async (path, options = {}, successMsg = null, toastOpts = {}) => {
    try {
      const prev = stateRef.current;
      const res = await apiRequest(path, options);
      if (res.state) {
        const next = res.state;
        setState(next);

        if (prev && role === 'student') {
          const items = [];
          // 1. Newly unlocked badges
          const prevBadgeMap = new Map((prev.badges || []).map(b => [b.id, !!b.on]));
          for (const b of (next.badges || [])) {
            if (b.on && !prevBadgeMap.get(b.id)) {
              items.push({
                kind: 'badge',
                title: 'New Achievement Badge!',
                badgeTitle: b.t,
                subtitle: b.d,
                icon: b.ic || 'award',
                xp: b.id === 'pro' ? 250 : b.id === 'line' ? 150 : 40
              });
            }
          }

          // 2. Course / module / lesson / build / recording completions
          const prevModDone = new Map((prev.course?.modules || []).map(m => [m.id, m.lessons.length > 0 && m.lessons.every(l => l.done)]));
          for (const mod of (next.course?.modules || [])) {
            const doneNow = mod.lessons.length > 0 && mod.lessons.every(l => l.done);
            if (doneNow && !prevModDone.get(mod.id)) {
              items.push({
                kind: 'course',
                title: 'Module Completed!',
                subtitle: `${mod.t} — 100% mastered!`,
                pct: 100,
                xp: 60,
                icon: 'check'
              });
            }
          }
          const prevLessons = (prev.course?.modules || []).flatMap(m => m.lessons);
          const nextLessons = (next.course?.modules || []).flatMap(m => m.lessons);
          const prevPct = prevLessons.length ? Math.round((prevLessons.filter(l => l.done).length / prevLessons.length) * 100) : 0;
          const nextPct = nextLessons.length ? Math.round((nextLessons.filter(l => l.done).length / nextLessons.length) * 100) : 0;
          if (nextPct === 100 && prevPct < 100) {
            items.push({
              kind: 'course',
              title: 'Course Completed!',
              subtitle: next.course?.title || 'Robogenesis Robotics Track',
              pct: 100,
              xp: 200,
              icon: 'award'
            });
          } else if (res.earnedXp > 0) {
            items.push({
              kind: 'course',
              title: 'Lesson Completed!',
              subtitle: 'Reading sensors in code — Quiz passed',
              pct: nextPct,
              xp: res.earnedXp,
              icon: 'book'
            });
          } else if (path.includes('/robot/stage') && res.awarded > 0) {
            items.push({
              kind: 'course',
              title: 'Robot Build Complete!',
              subtitle: 'All 5 hardware stages finished and tested.',
              pct: 100,
              xp: res.awarded,
              icon: 'lab'
            });
          } else if (path.includes('/recordings/') && res.awarded > 0) {
            items.push({
              kind: 'course',
              title: 'Session Recording Finished!',
              subtitle: 'Great catch-up work on class concepts.',
              pct: 100,
              xp: res.awarded,
              icon: 'play'
            });
          }

          // 3. Leaderboard Top-3 or Codeforces Rank Tier promotion
          const prev7 = (prev.students || []).filter(s => s.class_code === '7B' && s.status !== 'Left');
          const next7 = (next.students || []).filter(s => s.class_code === '7B' && s.status !== 'Left');
          const pMe = prev7.find(s => s.me);
          const nMe = next7.find(s => s.me);
          if (pMe && nMe) {
            const pRanked = prev7.map(s => ({ s, cf: computeCfStats(s, prev) })).sort((a, b) => b.cf.rating - a.cf.rating);
            const nRanked = next7.map(s => ({ s, cf: computeCfStats(s, next) })).sort((a, b) => b.cf.rating - a.cf.rating);
            const pIdx = pRanked.findIndex(x => x.s.me);
            const nIdx = nRanked.findIndex(x => x.s.me);
            const pCf = pRanked[pIdx]?.cf;
            const nCf = nRanked[nIdx]?.cf;
            if (pCf && nCf && (nCf.tier.min > pCf.tier.min || (nIdx >= 0 && nIdx < 3 && pIdx >= 3))) {
              items.push({
                kind: 'topper',
                title: nCf.tier.min > pCf.tier.min ? `Promoted to ${nCf.tier.name}!` : `Top ${nIdx + 1} on the Leaderboard!`,
                student: nMe,
                rank: nIdx + 1,
                cf: nCf
              });
            }
          }

          if (items.length) enqueueCelebration(items);
        }
      }
      const msg = typeof successMsg === 'function' ? successMsg(res) : successMsg;
      if (msg) showToast(msg, toastOpts);
      return res;
    } catch (err) {
      showToast(err.message || 'Action failed', { warn: true });
      throw err;
    }
  }, [showToast, role, enqueueCelebration]);

  const confirm = useCallback((spec, onConfirm) => {
    setConfirmState({ ...spec, onConfirm });
  }, []);

  const copyText = useCallback((text, label) => {
    const fallback = () => setModal({ type: 'copy', label, text });
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(`${label} copied`), fallback);
      } else {
        fallback();
      }
    } catch (_) {
      fallback();
    }
  }, [showToast]);

  const studentsList = state?.students || [];
  const activeStudentsAll = studentsList.filter(s => s.status !== 'Left');
  const meStudent = (user?.role === 'student'
    ? activeStudentsAll.find(s => s.name === user?.name || s.admission_no === user?.studentCode)
    : null)
    || activeStudentsAll.find(s => s.me)
    || activeStudentsAll[0]
    || {
      admission_no: user?.studentCode || '',
      name: user?.name || ME_NAME || 'Student',
      class_code: (state?.classes || [])[0]?.code || '',
      progress: 0,
      quiz_avg: 0,
      xp: 0,
      streak: 0,
      week_xp: 0,
      attendance_history: '',
      sk: [0, 0, 0, 0, 0, 0]
    };
  const activeClassCode = meStudent.class_code || (state?.classes || [])[0]?.code || '';
  const roster7B = activeClassCode
    ? activeStudentsAll.filter(s => s.class_code === activeClassCode)
    : activeStudentsAll;

  return (
    <LmsContext.Provider value={{
      user, setUser, state, setState, fetchState, loading,
      role, setRole, view, setView, navigate,
      openLessonId, setOpenLessonId,
      theme, cycleTheme, updatePrefs,
      collapsed, setCollapsed, navOpen, setNavOpen,
      density, setDensity,
      toasts, showToast, dismissToast,
      modal, setModal,
      confirmState, setConfirmState, confirm,
      drawer, setDrawer,
      paletteOpen, setPaletteOpen,
      tip, setTip,
      workSelectedAssignment, setWorkSelectedAssignment,
      composeTarget, setComposeTarget,
      recordStudentId, setRecordStudentId,
      adminScope, setAdminScope,
      recordScope, setRecordScope,
      trendRange, setTrendRange,
      showLabModal, setShowLabModal,
      pendingRecId, setPendingRecId,
      celebrationQueue, enqueueCelebration, dismissCelebration,
      login, register, logout, mutate, copyText,
      roster7B, meStudent
    }}>
      {children}
    </LmsContext.Provider>
  );
}

export function useLms() {
  return useContext(LmsContext);
}
