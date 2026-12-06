import React, { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useLms } from '../context/LmsContext';
import { Icon } from '../utils/icons';
import { Chip, PageHead, KpiCard } from './Charts';
import { computeCfStats } from '../utils/codeforces';
import { useFocusTrap } from '../utils/focusTrap';
import { first } from '../utils/helpers';

const DIFF_META = {
  Easy: { xp: 60, chip: 'good' },
  Medium: { xp: 100, chip: 'info' },
  Hard: { xp: 150, chip: 'warn' },
  Grandmaster: { xp: 250, chip: 'bad' }
};

const MODE_LABEL = {
  software: 'Software',
  hardware: 'Real-time Hardware',
  both: 'Software / Hardware'
};

export function SubmissionMediaGallery({ submission }) {
  const [zoomImg, setZoomImg] = useState(null);
  const media = Array.isArray(submission?.mediaFiles) && submission.mediaFiles.length > 0
    ? submission.mediaFiles
    : submission?.file_path
      ? [{
          name: submission.file || 'Attachment',
          url: submission.file_path,
          kind: /\.(mp4|mov|webm|m4v)$/i.test(submission.file || submission.file_path)
            ? 'video'
            : /\.(png|jpe?g|gif|webp)$/i.test(submission.file || submission.file_path)
              ? 'image'
              : 'file',
          roleLabel: 'Uploaded proof'
        }]
      : [];

  if (!media.length) return null;

  return (
    <div className="media-gal">
      {media.map((m, idx) => (
        <div key={idx} className="media-item">
          <div className="media-role">{m.roleLabel || 'Proof'}</div>
          {m.kind === 'image' ? (
            <button type="button" className="media-thumb-btn" onClick={() => setZoomImg(m)}>
              <img src={m.url} alt={m.name} />
            </button>
          ) : m.kind === 'video' ? (
            <video src={m.url} controls preload="metadata" style={{ width: '100%', maxHeight: 200, borderRadius: 8, background: '#000' }} />
          ) : (
            <a href={m.url} target="_blank" rel="noopener noreferrer" className="chip">
              <Icon name="file" /> {m.name}
            </a>
          )}
          <div className="small muted" style={{ marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {m.name}
          </div>
        </div>
      ))}
      {zoomImg && createPortal(
        <div className="overlay" style={{ zIndex: 70 }} onClick={() => setZoomImg(null)}>
          <div className="modal" style={{ maxWidth: 820, textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <div className="card-head">
              <b>{zoomImg.roleLabel}: {zoomImg.name}</b>
              <button className="btn sm" onClick={() => setZoomImg(null)}>Close</button>
            </div>
            <img src={zoomImg.url} alt={zoomImg.name} style={{ maxWidth: '100%', maxHeight: '72vh', borderRadius: 10 }} />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export function calcEvalXp(sub, total, libraryProjects = []) {
  const libProj = sub?.libraryProjectId ? libraryProjects.find(p => p.id === sub.libraryProjectId) : null;
  const baseMax = libProj ? libProj.max_xp : (sub?.ext ? 100 : 80);
  const hwBonus = sub?.buildMode === 'hardware' ? 20 : 0;
  const distBonus = total >= 10 ? 25 : 0;
  return Math.max(10, Math.round((total / 12) * baseMax) + hwBonus + distBonus);
}

export function ProjectLibraryView() {
  const { user, state, role, roster7B, meStudent, mutate, showToast } = useLms();
  const isStaff = ['mentor', 'admin', 'hq'].includes(role);
  const libraryProjects = state?.libraryProjects || [];
  const submissions = state?.submissions || [];

  const [libTab, setLibTab] = useState('browse');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [diffFilter, setDiffFilter] = useState('all');
  const [onlyAssigned, setOnlyAssigned] = useState(false);
  const [query, setQuery] = useState('');

  // Trainer create/upload project state
  const [showCreate, setShowCreate] = useState(false);
  const [cTitle, setCTitle] = useState('');
  const [cGrade, setCGrade] = useState('7');
  const [cMode, setCMode] = useState('both');
  const [cDiff, setCDiff] = useState('Medium');
  const [cMaxXp, setCMaxXp] = useState('120');
  const [cCat, setCCat] = useState('Sensors');
  const [cTools, setCTools] = useState('Arduino IDE / Tinkercad');
  const [cComp, setCComp] = useState('Arduino Uno, IR Sensor, Breadboard');
  const [cDesc, setCDesc] = useState('');
  const [cOut, setCOut] = useState('');
  const [cAssign, setCAssign] = useState('all');
  const [cDue, setCDue] = useState('2026-12-18');
  const [cTargets, setCTargets] = useState([]);
  const [cFile, setCFile] = useState(null);
  const cFileRef = useRef(null);

  // Student solve & submit modal state
  const [solveProj, setSolveProj] = useState(null);
  const [buildMode, setBuildMode] = useState('hardware');
  const [swTool, setSwTool] = useState('Tinkercad');
  const [projUrl, setProjUrl] = useState('');
  const [compUsed, setCompUsed] = useState('');
  const [solveNotes, setSolveNotes] = useState('');
  const [projMedia, setProjMedia] = useState([]);
  const [outMedia, setOutMedia] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const solveModalRef = useRef(null);
  useFocusTrap(solveModalRef, !!solveProj, () => setSolveProj(null));

  // Evaluation state (inside library eval tab)
  const [rubrics, setRubrics] = useState({});
  const [gradeComments, setGradeComments] = useState({});
  const getScore = (id, k) => rubrics[id]?.[k] ?? 3;

  const mySubsByProj = useMemo(() => {
    const map = new Map();
    const myName = user?.name;
    for (const s of submissions) {
      if (s.libraryProjectId && (s.who === myName || (role === 'student' && s.who === 'Aadhav Krishnan'))) {
        map.set(s.libraryProjectId, s);
      }
    }
    return map;
  }, [submissions, user?.name, role]);

  const openLibraryEvals = useMemo(
    () => submissions.filter(s => !s.grade && (s.libraryProjectId || s.ext)),
    [submissions]
  );

  const solvedCount = [...mySubsByProj.values()].filter(s => !!s.grade).length;
  const libXpEarned = [...mySubsByProj.values()].reduce((acc, s) => acc + (s.earnedXp || 0), 0);
  const myCf = computeCfStats(meStudent, state);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return libraryProjects.filter(p => {
      if (gradeFilter !== 'all' && Number(p.grade) !== Number(gradeFilter)) return false;
      if (modeFilter !== 'all' && p.mode !== modeFilter && p.mode !== 'both') return false;
      if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false;
      if (onlyAssigned && (!p.assigned_to || p.assigned_to === 'none')) return false;
      if (q && !(p.title + ' ' + p.description + ' ' + p.components + ' ' + p.tools + ' ' + p.category).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [libraryProjects, gradeFilter, modeFilter, diffFilter, onlyAssigned, query]);

  const openSolve = p => {
    setSolveProj(p);
    setBuildMode(p.mode === 'software' ? 'software' : 'hardware');
    setSwTool('Tinkercad');
    setProjUrl('');
    setCompUsed(p.components || '');
    setSolveNotes('');
    setProjMedia([]);
    setOutMedia([]);
  };

  const handleCreateProject = async () => {
    if (cTitle.trim().length < 3) return showToast('Enter a project title (min 3 chars)', { warn: true });
    if (cDesc.trim().length < 10) return showToast('Describe the project and goal for students', { warn: true });
    if (cAssign === 'selected' && cTargets.length === 0) return showToast('Pick at least one student to assign', { warn: true });

    const fd = new FormData();
    fd.append('title', cTitle.trim());
    fd.append('grade', cGrade);
    fd.append('mode', cMode);
    fd.append('difficulty', cDiff);
    fd.append('maxXp', cMaxXp);
    fd.append('category', cCat);
    fd.append('tools', cTools);
    fd.append('components', cComp);
    fd.append('description', cDesc.trim());
    fd.append('expectedOutput', cOut.trim());
    fd.append('assignTo', cAssign);
    fd.append('due', cDue);
    fd.append('targets', JSON.stringify(cTargets));
    if (cFile) fd.append('file', cFile);

    await mutate('/api/lms/projects/create', { method: 'POST', body: fd }, cAssign !== 'none' ? 'Project uploaded & assigned to students!' : 'Project added to library!');
    setCTitle(''); setCDesc(''); setCOut(''); setCFile(null); setCTargets([]);
    if (cFileRef.current) cFileRef.current.value = '';
    setShowCreate(false);
  };

  const handleSolveSubmit = async () => {
    if (!solveProj) return;
    if (buildMode === 'hardware' && projMedia.length === 0 && outMedia.length === 0) {
      return showToast('Upload at least one image or video of your hardware build or working output.', { warn: true });
    }
    if (buildMode === 'software' && !projUrl.trim() && projMedia.length === 0 && outMedia.length === 0) {
      return showToast('Add a simulation link or attach a screenshot/code file.', { warn: true });
    }
    if (solveNotes.trim().length < 8) {
      return showToast('Write a short explanation of how your project works.', { warn: true });
    }
    const fd = new FormData();
    fd.append('buildMode', buildMode);
    fd.append('software', swTool);
    fd.append('url', projUrl.trim());
    fd.append('componentsUsed', compUsed.trim());
    fd.append('notes', solveNotes.trim());
    projMedia.forEach(f => fd.append('projectFile', f));
    outMedia.forEach(f => fd.append('outputFile', f));

    setSubmitting(true);
    try {
      await mutate(
        `/api/lms/projects/${solveProj.id}/submit`,
        { method: 'POST', body: fd },
        'Submitted! Your trainer will evaluate it and award XP from your marks.'
      );
      setSolveProj(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wrap">
      <PageHead
        title="Project Library"
        subtitle={isStaff
          ? 'Browse grade-level robotics & coding challenges, upload new custom projects, assign them to classes, and evaluate real-time hardware proofs.'
          : 'Solve graded robotics & coding problems using software simulators or real-time hardware. Earn Chess.com-style rating & XP from your trainer’s evaluation!'}
        right={
          <div className="inline">
            {isStaff && (
              <>
                <div className="seg">
                  <button className={libTab === 'browse' ? 'on' : ''} onClick={() => setLibTab('browse')}>Library ({libraryProjects.length})</button>
                  <button className={libTab === 'eval' ? 'on' : ''} onClick={() => setLibTab('eval')}>Evaluate ({openLibraryEvals.length})</button>
                </div>
                <button className="btn pri" onClick={() => setShowCreate(s => !s)}>
                  <Icon name="plus" /> {showCreate ? 'Close creator' : 'Create & upload project'}
                </button>
              </>
            )}
            {!isStaff && <Chip kind="acc">Rating {myCf.rating} · {myCf.tier.name}</Chip>}
          </div>
        }
      />

      {/* Chess.com-style Stats Bar */}
      <div className="grid g4">
        <KpiCard value={libraryProjects.length} label="Library projects" detail="Grades 5 to 10 · Software & Hardware" iconName="lab" />
        <KpiCard
          value={role === 'student' ? myCf.rating : openLibraryEvals.length}
          label={role === 'student' ? `Problem rating (${myCf.tier.name})` : 'Awaiting evaluation'}
          detail={role === 'student' ? 'Updates after trainer marks' : 'Photos & videos ready to grade'}
          iconName="bolt"
        />
        <KpiCard
          value={role === 'student' ? solvedCount : submissions.filter(s => s.grade && s.ext).length}
          label={role === 'student' ? 'Solved & evaluated' : 'Evaluated builds'}
          detail={role === 'student' ? `${mySubsByProj.size} total attempted` : 'XP credited to students'}
          iconName="check"
        />
        <KpiCard
          value={role === 'student' ? `+${libXpEarned} XP` : libraryProjects.filter(p => p.assigned_to && p.assigned_to !== 'none').length}
          label={role === 'student' ? 'Library XP earned' : 'Assigned to classes'}
          detail={role === 'student' ? 'More problems solved = higher XP' : 'Active trainer assignments'}
          iconName="award"
        />
      </div>

      {/* Trainer Create & Upload Project Panel */}
      {isStaff && showCreate && (
        <div className="card stack">
          <div className="card-head">
            <div>
              <h2>Create &amp; upload a new project</h2>
              <p className="muted small">Upload a guide, schematic, or starter file and assign it directly to students.</p>
            </div>
          </div>
          <div className="fgrid">
            <div>
              <label htmlFor="cp-t">Project title</label>
              <input id="cp-t" className="in" type="text" placeholder="e.g. Smart Rain Alarm with Buzzer" value={cTitle} onChange={e => setCTitle(e.target.value)} />
            </div>
            <div>
              <label htmlFor="cp-g">Grade level</label>
              <select id="cp-g" className="in" value={cGrade} onChange={e => setCGrade(e.target.value)}>
                {[5, 6, 7, 8, 9, 10].map(g => <option key={g} value={g}>Grade {g}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="cp-m">Build mode</label>
              <select id="cp-m" className="in" value={cMode} onChange={e => setCMode(e.target.value)}>
                <option value="both">Software or Real-time Hardware</option>
                <option value="hardware">Real-time Hardware Components</option>
                <option value="software">Software Simulator Only</option>
              </select>
            </div>
            <div>
              <label htmlFor="cp-d">Difficulty &amp; Max XP</label>
              <select
                id="cp-d"
                className="in"
                value={cDiff}
                onChange={e => {
                  const d = e.target.value;
                  setCDiff(d);
                  setCMaxXp(String(DIFF_META[d]?.xp || 100));
                }}
              >
                <option value="Easy">Easy (60 XP base)</option>
                <option value="Medium">Medium (100 XP base)</option>
                <option value="Hard">Hard (150 XP base)</option>
                <option value="Grandmaster">Grandmaster (250 XP base)</option>
              </select>
            </div>
            <div>
              <label htmlFor="cp-xp">Custom Max XP</label>
              <input id="cp-xp" className="in" type="number" min={40} max={500} step={10} value={cMaxXp} onChange={e => setCMaxXp(e.target.value)} />
            </div>
            <div>
              <label htmlFor="cp-cat">Primary skill</label>
              <select id="cp-cat" className="in" value={cCat} onChange={e => setCCat(e.target.value)}>
                {['Sensors', 'Motors', 'Loops', 'Logic', 'Debugging', 'Building'].map(k => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
          </div>

          <div className="grid g2">
            <div>
              <label className="small" htmlFor="cp-tools">Software tools allowed</label>
              <input id="cp-tools" className="in" type="text" value={cTools} onChange={e => setCTools(e.target.value)} placeholder="Tinkercad, Wokwi, Arduino IDE, Scratch" />
            </div>
            <div>
              <label className="small" htmlFor="cp-comp">Hardware components required</label>
              <input id="cp-comp" className="in" type="text" value={cComp} onChange={e => setCComp(e.target.value)} placeholder="Arduino Uno, Ultrasonic HC-SR04, Buzzer" />
            </div>
          </div>

          <div>
            <label className="small" htmlFor="cp-desc">Problem description &amp; instructions</label>
            <textarea id="cp-desc" placeholder="What should students build, wire, or code?" value={cDesc} onChange={e => setCDesc(e.target.value)} />
          </div>

          <div className="grid g2">
            <div>
              <label className="small" htmlFor="cp-out">Expected output for evaluation</label>
              <input id="cp-out" className="in" type="text" placeholder="e.g. Video of buzzer beeping when rain drops touch sensor" value={cOut} onChange={e => setCOut(e.target.value)} />
            </div>
            <div>
              <label className="small" htmlFor="cp-file">Upload project brief / circuit diagram / code starter</label>
              <input ref={cFileRef} id="cp-file" className="in" type="file" accept=".pdf,.png,.jpg,.jpeg,.zip,.ino,.sb3,.py,.stl" onChange={e => setCFile(e.target.files[0] || null)} />
            </div>
          </div>

          <div className="fgrid">
            <div>
              <label htmlFor="cp-asg">Assign to students</label>
              <select id="cp-asg" className="in" value={cAssign} onChange={e => setCAssign(e.target.value)}>
                <option value="all">Assign to all students (Class 7B)</option>
                <option value="teams">Assign by project teams</option>
                <option value="selected">Pick specific students</option>
                <option value="none">Publish to library only</option>
              </select>
            </div>
            <div>
              <label htmlFor="cp-due">Due date</label>
              <input id="cp-due" className="in" type="date" value={cDue} onChange={e => setCDue(e.target.value)} />
            </div>
          </div>

          {cAssign === 'selected' && (
            <div className="chk">
              {roster7B.map(s => (
                <label key={s.admission_no}>
                  <input
                    type="checkbox"
                    checked={cTargets.includes(s.name)}
                    onChange={e => setCTargets(prev => e.target.checked ? [...prev, s.name] : prev.filter(x => x !== s.name))}
                  />
                  {' '}{first(s.name)}
                </label>
              ))}
            </div>
          )}

          <div className="inline">
            <button className="btn pri" onClick={handleCreateProject}>
              <Icon name="upload" /> Upload &amp; publish project
            </button>
            <button className="btn ghost" onClick={() => setShowCreate(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* TRAINER EVALUATION QUEUE TAB */}
      {isStaff && libTab === 'eval' ? (
        <div className="grid g2">
          {openLibraryEvals.length ? openLibraryEvals.map(s => {
            const d = getScore(s.id, 'd');
            const c = getScore(s.id, 'c');
            const n = getScore(s.id, 'n');
            const total = d + c + n;
            const previewXp = calcEvalXp(s, total, libraryProjects);
            return (
              <div key={s.id} className="card stack">
                <div className="inline" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <b>{s.who}</b>
                    <div className="muted small">{s.title} · {s.when}</div>
                  </div>
                  <Chip kind={s.buildMode === 'hardware' ? 'warn' : 'info'}>
                    {s.buildMode === 'hardware' ? 'Real-time Hardware' : s.sw || 'Software'}
                  </Chip>
                </div>

                {s.url && (
                  <div className="small">
                    <a href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a>
                  </div>
                )}

                <SubmissionMediaGallery submission={s} />

                {s.text && <p className="small" style={{ background: 'var(--surface-2)', borderRadius: 8, padding: 10 }}>{s.text}</p>}

                {[['d', 'Design & Wiring'], ['c', 'Code & Logic'], ['n', 'Working Output Proof']].map(([k, lbl]) => (
                  <div key={k}>
                    <label className="small">{lbl}: <b className="mono">{getScore(s.id, k)}</b> / 4</label>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      value={getScore(s.id, k)}
                      onChange={e => setRubrics(prev => ({ ...prev, [s.id]: { ...prev[s.id], [k]: Number(e.target.value) } }))}
                    />
                  </div>
                ))}

                <div className="inline" style={{ justifyContent: 'space-between', padding: '8px 12px', borderRadius: 10, background: 'var(--good-soft)' }}>
                  <span className="small"><b>Marks: {total} / 12</b></span>
                  <span className="small" style={{ color: 'var(--good)', fontWeight: 700 }}>Awards +{previewXp} XP</span>
                </div>

                <textarea
                  placeholder="Evaluation feedback for student & parent"
                  value={gradeComments[s.id] || ''}
                  onChange={e => setGradeComments(prev => ({ ...prev, [s.id]: e.target.value }))}
                />
                <button
                  className="btn pri"
                  onClick={() => mutate(`/api/lms/submissions/${s.id}/grade`, {
                    method: 'POST',
                    body: { d, c, n, comment: gradeComments[s.id] || '' }
                  }, r => `Evaluated (${r.total}/12) · Student awarded +${r.earnedXp} XP`)}
                >
                  Evaluate &amp; award +{previewXp} XP
                </button>
              </div>
            );
          }) : (
            <div className="card c12">
              <p className="muted">All library &amp; external hardware submissions are evaluated.</p>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Grade-level & Mode Filter Bar */}
          <div className="card stack" style={{ gap: 12 }}>
            <div className="inline" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div className="seg" role="tablist" aria-label="Filter by grade">
                <button className={gradeFilter === 'all' ? 'on' : ''} onClick={() => setGradeFilter('all')}>All Grades</button>
                {[5, 6, 7, 8, 9, 10].map(g => (
                  <button key={g} className={Number(gradeFilter) === g ? 'on' : ''} onClick={() => setGradeFilter(String(g))}>
                    Grade {g}
                  </button>
                ))}
              </div>
              <div className="inline" style={{ gap: 8 }}>
                <input
                  type="search"
                  className="in"
                  style={{ width: 210 }}
                  placeholder="Search projects or parts…"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                />
                <select className="in" style={{ width: 'auto' }} value={modeFilter} onChange={e => setModeFilter(e.target.value)} aria-label="Build mode">
                  <option value="all">Software &amp; Hardware</option>
                  <option value="hardware">Real-time Hardware</option>
                  <option value="software">Software Simulator</option>
                </select>
                <select className="in" style={{ width: 'auto' }} value={diffFilter} onChange={e => setDiffFilter(e.target.value)} aria-label="Difficulty">
                  <option value="all">All levels</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                  <option value="Grandmaster">Grandmaster</option>
                </select>
                <label className="inline small" style={{ gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={onlyAssigned} onChange={e => setOnlyAssigned(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
                  Assigned only
                </label>
              </div>
            </div>
          </div>

          {/* Project Cards */}
          <div className="grid g2">
            {filteredProjects.map(p => {
              const dm = DIFF_META[p.difficulty] || DIFF_META.Medium;
              const sub = mySubsByProj.get(p.id);
              const isAssigned = p.assigned_to && p.assigned_to !== 'none';
              return (
                <div key={p.id} className="card stack">
                  <div className="inline" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div className="inline" style={{ gap: 6 }}>
                      <Chip kind="info">Grade {p.grade}</Chip>
                      <Chip kind={dm.chip}>{p.difficulty}</Chip>
                      <Chip>{MODE_LABEL[p.mode] || p.mode}</Chip>
                      {isAssigned && <Chip kind="acc">Trainer assigned</Chip>}
                    </div>
                    <b className="mono" style={{ color: 'var(--accent-text)', fontSize: 13 }}>
                      Up to {p.max_xp}{p.mode !== 'software' ? '+20' : ''} XP
                    </b>
                  </div>

                  <div>
                    <h2 style={{ marginBottom: 4 }}>{p.title}</h2>
                    <p className="small muted">{p.description}</p>
                  </div>

                  <div className="small" style={{ display: 'grid', gap: 4 }}>
                    {p.components && <div><b>Hardware parts:</b> <span className="muted">{p.components}</span></div>}
                    {p.tools && <div><b>Software / Tools:</b> <span className="muted">{p.tools}</span></div>}
                    {p.expected_output && <div><b>Expected output:</b> <span className="muted">{p.expected_output}</span></div>}
                  </div>

                  {p.file_path && (
                    <div>
                      <a href={p.file_path} target="_blank" rel="noopener noreferrer" className="btn sm">
                        <Icon name="file" /> Starter file: {p.file_name || 'Download'}
                      </a>
                    </div>
                  )}

                  <div className="inline" style={{ justifyContent: 'space-between', marginTop: 'auto', paddingTop: 6, borderTop: '1px solid var(--line)' }}>
                    <span className="small muted">By {p.created_by} · {p.category}</span>
                    {role === 'student' ? (
                      sub ? (
                        sub.grade ? (
                          <div className="inline" style={{ gap: 6 }}>
                            <Chip kind="good">Evaluated: {sub.grade.total}/12 (+{sub.earnedXp || calcEvalXp(sub, sub.grade.total, libraryProjects)} XP)</Chip>
                            <button className="btn sm ghost" onClick={() => openSolve(p)}>Solve again</button>
                          </div>
                        ) : (
                          <Chip kind="warn">Submitted · Awaiting trainer marks</Chip>
                        )
                      ) : (
                        <button className="btn pri sm" onClick={() => openSolve(p)}>
                          <Icon name="play" /> Solve &amp; submit
                        </button>
                      )
                    ) : (
                      <Chip>{submissions.filter(s => s.libraryProjectId === p.id).length} submissions</Chip>
                    )}
                  </div>
                </div>
              );
            })}
            {!filteredProjects.length && (
              <div className="card c12">
                <p className="muted">No projects match your filters. Try switching grades or clearing the search box.</p>
              </div>
            )}
          </div>
        </>
      )}

      {/* STUDENT SOLVE & HARDWARE/SOFTWARE UPLOAD MODAL */}
      {solveProj && createPortal(
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setSolveProj(null); }}>
          <div ref={solveModalRef} className="modal" style={{ maxWidth: 680 }} role="dialog" aria-modal="true" aria-label={`Solve ${solveProj.title}`}>
            <div className="card-head">
              <div>
                <div className="inline" style={{ gap: 6, marginBottom: 4 }}>
                  <Chip kind="info">Grade {solveProj.grade}</Chip>
                  <Chip kind="acc">Max {solveProj.max_xp} XP{buildMode === 'hardware' ? ' + 20 XP Hardware Bonus' : ''}</Chip>
                </div>
                <h2>{solveProj.title}</h2>
              </div>
              <button className="btn sm" onClick={() => setSolveProj(null)}>Close</button>
            </div>

            <p className="small muted" style={{ marginBottom: 12 }}>{solveProj.description}</p>

            <div className="stack" style={{ gap: 12 }}>
              <div>
                <label className="small" style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>How did you build this project?</label>
                <div className="seg" role="tablist">
                  <button
                    type="button"
                    className={buildMode === 'hardware' ? 'on' : ''}
                    disabled={solveProj.mode === 'software'}
                    onClick={() => setBuildMode('hardware')}
                  >
                    Real-Time Hardware (+20 XP bonus)
                  </button>
                  <button
                    type="button"
                    className={buildMode === 'software' ? 'on' : ''}
                    disabled={solveProj.mode === 'hardware'}
                    onClick={() => setBuildMode('software')}
                  >
                    Software Simulator
                  </button>
                </div>
              </div>

              {buildMode === 'hardware' ? (
                <>
                  <div>
                    <label className="small" htmlFor="sl-comp">Hardware components used</label>
                    <input id="sl-comp" className="in" type="text" value={compUsed} onChange={e => setCompUsed(e.target.value)} placeholder="e.g. Arduino Uno, Ultrasonic sensor, Servo SG90" />
                  </div>
                  <div className="grid g2">
                    <div>
                      <label className="small" htmlFor="sl-pf">
                        1. Upload project &amp; wiring photo(s)
                      </label>
                      <input
                        id="sl-pf"
                        className="in"
                        type="file"
                        multiple
                        accept="image/*,.ino,.py,.pdf,.zip"
                        onChange={e => setProjMedia([...e.target.files])}
                      />
                      {projMedia.length > 0 && (
                        <div className="small muted" style={{ marginTop: 4 }}>{projMedia.length} build file(s): {projMedia.map(f => f.name).join(', ')}</div>
                      )}
                    </div>
                    <div>
                      <label className="small" htmlFor="sl-of">
                        2. Upload working output photo or video
                      </label>
                      <input
                        id="sl-of"
                        className="in"
                        type="file"
                        multiple
                        accept="image/*,video/*"
                        onChange={e => setOutMedia([...e.target.files])}
                      />
                      {outMedia.length > 0 && (
                        <div className="small muted" style={{ marginTop: 4 }}>{outMedia.length} output media file(s): {outMedia.map(f => f.name).join(', ')}</div>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid g2">
                    <div>
                      <label className="small" htmlFor="sl-sw">Software used</label>
                      <select id="sl-sw" className="in" value={swTool} onChange={e => setSwTool(e.target.value)}>
                        {['Tinkercad', 'Wokwi', 'Arduino IDE', 'Scratch', 'Python', 'MakeCode / micro:bit'].map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="small" htmlFor="sl-url">Simulation / project link</label>
                      <input id="sl-url" className="in" type="url" placeholder="https://www.tinkercad.com/things/..." value={projUrl} onChange={e => setProjUrl(e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <label className="small" htmlFor="sl-sf">Attach output screenshot, video, or code file (optional)</label>
                    <input id="sl-sf" className="in" type="file" multiple accept="image/*,video/*,.ino,.py,.sb3,.pdf,.zip,.stl" onChange={e => setOutMedia([...e.target.files])} />
                  </div>
                </>
              )}

              <div>
                <label className="small" htmlFor="sl-notes">Explain your solution &amp; observed output</label>
                <textarea id="sl-notes" placeholder="How did you wire/code it? What output did you observe?" value={solveNotes} onChange={e => setSolveNotes(e.target.value)} />
              </div>

              <div className="notice small muted">
                <Icon name="award" />
                <span>Your school trainer evaluates the build and output out of 12 marks. Higher marks earn more XP and boost your problem rating!</span>
              </div>

              <div className="inline" style={{ justifyContent: 'flex-end' }}>
                <button className="btn ghost" onClick={() => setSolveProj(null)}>Cancel</button>
                <button className="btn pri" disabled={submitting} onClick={handleSolveSubmit}>
                  {submitting ? 'Uploading…' : 'Submit for trainer evaluation'}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
