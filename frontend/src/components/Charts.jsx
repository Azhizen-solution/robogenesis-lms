import React, { useState } from 'react';
import { Icon } from '../utils/icons';
import { clamp, dparts, SKILLS } from '../utils/helpers';
import { useLms } from '../context/LmsContext';

export function Chip({ children, kind = '' }) {
  return <span className={`chip ${kind}`}>{children}</span>;
}

export function AiTag() {
  return <span className="chip ai"><Icon name="spark" /> AI</span>;
}

export function DateTile({ iso }) {
  const p = dparts(iso);
  return <div className="dtile">{p.d}<small>{p.m}</small></div>;
}

export function PageHead({ title, subtitle, right, bento = false }) {
  return (
    <div className={`page-head ${bento ? 'gh2' : ''}`}>
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {right || null}
    </div>
  );
}

export function KpiCard({ value, label, detail, iconName }) {
  return (
    <div className="card kpi">
      {iconName && <span className="ktile"><Icon name={iconName} /></span>}
      <div className="v">{value}</div>
      <div className="l">{label}</div>
      {detail && <div className="d">{detail}</div>}
    </div>
  );
}

export function GCard({ title, tip, go, role, children, cls = '' }) {
  const { navigate } = useLms();
  return (
    <section className={`${cls} card`}>
      <div className="gh">
        <h2>
          {title}
          {tip && <span className="inf" title={tip}>i</span>}
        </h2>
        {go && (
          <button
            className="arr"
            onClick={() => navigate(role, go)}
            aria-label={`Open ${title}`}
          >
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 17L17 7M8 7h9v9" />
            </svg>
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

export function SegmentedBar({ pct, cls = '' }) {
  return (
    <span className="sbw">
      <span className={`bar ${cls}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${pct}%` }} />
      </span>
      <b>{pct}%</b>
    </span>
  );
}

export function SliderBar({ pct, tip }) {
  return (
    <div className="sl" role="img" aria-label={tip}>
      <span className="tp" style={{ left: `${clamp(pct, 9, 91)}%` }}>{tip}</span>
      <span className="tr" />
      <span className="fl" style={{ width: `${pct}%` }} />
      <span className="hd" style={{ left: `${pct}%` }} />
    </div>
  );
}

export function DonutChart({ segments, center, label }) {
  const tot = segments.reduce((a, s) => a + s.v, 0) || 1;
  const r = 84;
  const C = 2 * Math.PI * r;
  const gap = 15;
  let off = 0;

  return (
    <>
      <div className="dn">
        <svg viewBox="0 0 200 200" role="img" aria-label={`${label}: ${segments.map(s => `${s.l} ${s.v}`).join(', ')}`}>
          <circle cx="100" cy="100" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="15" />
          {segments.map((s, idx) => {
            const len = Math.max(2, (s.v / tot) * C - gap);
            const dashoffset = -off - gap / 2;
            off += (s.v / tot) * C;
            return (
              <circle
                key={idx}
                cx="100"
                cy="100"
                r={r}
                fill="none"
                stroke={s.c}
                strokeWidth="15"
                strokeLinecap="round"
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={dashoffset}
                transform="rotate(-90 100 100)"
              />
            );
          })}
        </svg>
        <div className="mid">
          <b>{center}</b>
          <span>{label}</span>
        </div>
      </div>
      <div className="lg" style={{ marginTop: 14 }}>
        {segments.map((s, idx) => (
          <div key={idx}>
            <i style={{ background: s.c }} />
            {s.l}
            <b>{s.v}</b>
          </div>
        ))}
      </div>
    </>
  );
}

export function HBarList({ items, format = v => v }) {
  return (
    <div className="hb">
      {items.map(([l, v, mx], idx) => (
        <div className="r" key={idx}>
          <div>
            <span>{l}</span>
            <b>{format(v)}</b>
          </div>
          <span className="tk" role="progressbar" aria-valuenow={v} aria-valuemax={mx || 100} aria-label={l}>
            <i style={{ width: `${clamp((v / (mx || 100)) * 100, 0, 100)}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}

export function ColChart({ values, label, unit }) {
  const { setTip } = useLms();
  const [hotIdx, setHotIdx] = useState(-1);
  const w = 320, h = 118, bw = 12;
  const gap = (w - values.length * bw) / (values.length - 1);
  const mx = Math.max(...values);
  const mn = Math.min(...values);
  const hi = values.indexOf(mx);
  const lo = values.indexOf(mn);
  const X = i => i * (bw + gap);

  const handleMove = (e, i) => {
    setHotIdx(i);
    const rect = e.currentTarget.ownerSVGElement.getBoundingClientRect();
    const k = rect.width / w;
    setTip({
      on: true,
      title: `Day ${i + 1}`,
      sub: `${label}: ${values[i]} ${unit}`,
      x: Math.min(window.innerWidth - 80, Math.max(80, rect.left + (X(i) + bw / 2) * k)),
      y: e.clientY
    });
  };

  return (
    <svg
      className={`chart ${hotIdx >= 0 ? 'hov' : ''}`}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`${label}: ${values.join(', ')} ${unit}`}
      onMouseLeave={() => { setHotIdx(-1); setTip(t => ({ ...t, on: false })); }}
    >
      {values.map((v, i) => {
        const bh = 12 + (v / mx) * 70;
        return (
          <g key={i}>
            <rect className={`b ${hotIdx === i ? 'hot' : ''}`} x={X(i)} y={88 - bh} width={bw} height={bh} rx="6" />
            <rect
              className="hit"
              x={X(i) - gap / 2}
              y="0"
              width={bw + gap}
              height="100"
              onMouseMove={e => handleMove(e, i)}
            />
          </g>
        );
      })}
      {[lo, hi].map((idx, k) => {
        const txt = (idx === lo ? mn : mx) + unit[0];
        return (
          <g key={k}>
            <circle cx={X(idx) + bw / 2} cy="94" r="4" fill="var(--amber)" stroke="#fff" strokeWidth="2" />
            <rect x={X(idx) + bw / 2 - 20} y="98" width="40" height="19" rx="9" fill="#0E1426" />
            <text x={X(idx) + bw / 2} y="111" textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff">{txt}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function BarChart({ values, labels, label = 'Value', alt = false, max = 100, w = 560 }) {
  const { setTip } = useLms();
  const [hotIdx, setHotIdx] = useState(-1);
  const h = 190, pl = 30, pb = 24, pt = 14, n = values.length;
  const bw = (w - pl) / n;
  const ph = h - pb - pt;

  const handleMove = (e, i) => {
    setHotIdx(i);
    const rect = e.currentTarget.ownerSVGElement.getBoundingClientRect();
    const k = rect.width / w;
    const cx = pl + i * bw + bw * 0.5;
    setTip({
      on: true,
      title: String(labels[i]),
      sub: `${label}: ${values[i]}`,
      x: Math.min(window.innerWidth - 80, Math.max(80, rect.left + cx * k)),
      y: e.clientY
    });
  };

  return (
    <svg
      className={`chart ${hotIdx >= 0 ? 'hov' : ''}`}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`${label}: ${labels.map((l, i) => `${l} ${values[i]}`).join(', ')}`}
      onMouseLeave={() => { setHotIdx(-1); setTip(t => ({ ...t, on: false })); }}
    >
      {[0, 50, 100].map(g => {
        const y = pt + ph - (g / 100) * ph * (100 / max);
        return (
          <g key={g}>
            <line className="ax" x1={pl} x2={w} y1={y} y2={y} />
            <text x={pl - 6} y={y + 4} textAnchor="end">{Math.round((g * max) / 100)}</text>
          </g>
        );
      })}
      {values.map((v, i) => {
        const bh = (v / max) * ph;
        const x = pl + i * bw + bw * 0.2;
        return (
          <g key={i}>
            <rect className={`${alt ? 'b2' : 'b'} ${hotIdx === i ? 'hot' : ''}`} x={x} y={pt + ph - bh} width={bw * 0.6} height={bh} rx="3" />
            <rect className="hit" x={pl + i * bw} y={pt} width={bw} height={ph} onMouseMove={e => handleMove(e, i)} />
            <text className="val" x={x + bw * 0.3} y={pt + ph - bh - 4} textAnchor="middle">{v}</text>
            <text x={x + bw * 0.3} y={h - 6} textAnchor="middle">{labels[i]}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function LineChart({ values, label = 'Trend', min = 50, max = 100, unit = 'W' }) {
  const { setTip } = useLms();
  const [hotIdx, setHotIdx] = useState(-1);
  const w = 560, h = 170, pl = 30, pb = 22, pt = 14, n = values.length, ph = h - pb - pt;
  const X = i => pl + (i * (w - pl - 12)) / (n - 1);
  const Y = v => pt + ph - ((v - min) / (max - min)) * ph;
  const pts = values.map((v, i) => `${X(i)},${Y(v)}`).join(' ');

  const handleMove = (e, i) => {
    setHotIdx(i);
    const rect = e.currentTarget.ownerSVGElement.getBoundingClientRect();
    const k = rect.width / w;
    setTip({
      on: true,
      title: i === n - 1 ? 'Now' : `${unit}-${n - 1 - i}`,
      sub: `${label}: ${values[i]}%`,
      x: Math.min(window.innerWidth - 80, Math.max(80, rect.left + X(i) * k)),
      y: rect.top + 20
    });
  };

  return (
    <svg
      className={`chart ${hotIdx >= 0 ? 'hov' : ''}`}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`${label}: from ${values[0]}% to ${values[n - 1]}%`}
      onMouseLeave={() => { setHotIdx(-1); setTip(t => ({ ...t, on: false })); }}
    >
      {[min, (min + max) / 2, max].map(g => (
        <g key={g}>
          <line className="ax" x1={pl} x2={w} y1={Y(g)} y2={Y(g)} />
          <text x={pl - 6} y={Y(g) + 4} textAnchor="end">{g}%</text>
        </g>
      ))}
      <polygon className="ar" points={`${X(0)},${Y(min)} ${pts} ${X(n - 1)},${Y(min)}`} />
      <polyline className="ln" points={pts} />
      {hotIdx >= 0 && <line className="cross" y1={pt} y2={pt + ph} x1={X(hotIdx)} x2={X(hotIdx)} />}
      {values.map((v, i) => (
        <g key={i}>
          <circle className={`hp ${hotIdx === i ? 'hot' : ''}`} cx={X(i)} cy={Y(v)} r="5" />
          <rect
            className="hit"
            x={X(i) - (w - pl) / (n - 1) / 2}
            y={pt}
            width={(w - pl) / (n - 1)}
            height={ph}
            onMouseMove={e => handleMove(e, i)}
          />
          {(i % 3 === 0 || i === n - 1) && (
            <text x={X(i)} y={h - 5} textAnchor="middle">{i === n - 1 ? 'Now' : `W-${n - 1 - i}`}</text>
          )}
        </g>
      ))}
      <circle className="pt" cx={X(n - 1)} cy={Y(values[n - 1])} r="5" />
      <text className="val" x={X(n - 1) - 8} y={Y(values[n - 1]) - 10} textAnchor="end">{values[n - 1]}%</text>
    </svg>
  );
}

export function RadarChart({ values, size = 260 }) {
  const c = size / 2;
  const r = size / 2 - 38;
  const n = values.length;
  const pt = (i, f) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [c + Math.cos(a) * r * f, c + Math.sin(a) * r * f];
  };
  return (
    <svg className="chart" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Skill radar: ${SKILLS.map((s, i) => `${s} ${values[i]}%`).join(', ')}`}>
      {[1, 0.66, 0.33].map(f => (
        <polygon key={f} className="rg" points={values.map((_, i) => pt(i, f).join(',')).join(' ')} />
      ))}
      {values.map((_, i) => {
        const [x, y] = pt(i, 1);
        return <line key={i} className="rg" x1={c} y1={c} x2={x} y2={y} />;
      })}
      <polygon className="rp" points={values.map((v, i) => pt(i, v / 100).join(',')).join(' ')} />
      {SKILLS.map((s, i) => {
        const [x, y] = pt(i, 1.2);
        return <text key={s} x={x} y={y + 4} textAnchor="middle">{s}</text>;
      })}
    </svg>
  );
}

export function FlowChart({ left, right, links }) {
  const W = 700, H = 290, lx = 232, rx = 468;
  const ly = left.map((_, i) => 12 + i * 90);
  const ry = right.map((_, i) => 12 + i * 90);
  return (
    <svg className="flowc" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Flow from ${left.map(l => l[1]).join(', ')} to ${right.map(r => r[0]).join(', ')}`}>
      {left.map((l, i) => (
        <g key={i}>
          <rect x="0" y={ly[i]} width="62" height="68" rx="16" fill="var(--surface-2)" />
          <text x="31" y={ly[i] + 40} textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--ink)">{l[0]}</text>
          <text x="76" y={ly[i] + 39} fontSize="14" fill="var(--muted)">{l[1]}</text>
        </g>
      ))}
      {links.map(([a, b, c, wd], i) => (
        <path
          key={i}
          d={`M${lx} ${ly[a] + 34} C ${(lx + rx) / 2} ${ly[a] + 34}, ${(lx + rx) / 2} ${ry[b] + 34}, ${rx} ${ry[b] + 34}`}
          fill="none"
          stroke={c}
          strokeOpacity=".32"
          strokeWidth={wd}
        />
      ))}
      {right.map((r, i) => (
        <g key={i}>
          <rect x={rx} y={ry[i]} width="232" height="68" rx="16" fill="var(--surface-2)" />
          <text x={rx + 20} y={ry[i] + 30} fontSize="15" fontWeight="600" fill="var(--ink)">{r[0]}</text>
          <text x={rx + 20} y={ry[i] + 51} fontSize="13" fill="var(--muted)">{r[2]} · {r[1]}</text>
        </g>
      ))}
    </svg>
  );
}

export function SparkLine({ values }) {
  if (!values || values.length < 2) return <p className="muted small">Log two runs to see your trend.</p>;
  const w = 520, h = 120, pl = 34;
  const lo = Math.floor(Math.min(...values) - 1);
  const hi = Math.ceil(Math.max(...values) + 1);
  const X = i => pl + (i * (w - pl - 10)) / (values.length - 1);
  const Y = v => 10 + ((hi - v) / (hi - lo)) * (h - 28);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Best lap time per practice, from ${values[0]} to ${values[values.length - 1]} seconds`} style={{ width: '100%', height: 'auto' }}>
      <line className="ax" x1={pl} x2={w} y1={Y(lo)} y2={Y(lo)} />
      <text x={pl - 6} y={Y(hi) + 4} textAnchor="end" fontSize="11">{hi}s</text>
      <text x={pl - 6} y={Y(lo) + 4} textAnchor="end" fontSize="11">{lo}s</text>
      <polyline fill="none" stroke="var(--accent)" strokeWidth="2.5" points={values.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} />
      {values.map((v, i) => <circle key={i} cx={X(i)} cy={Y(v)} r="3.5" fill="var(--accent)" />)}
      <text x={X(values.length - 1)} y={Y(values[values.length - 1]) - 8} textAnchor="end" fontSize="11" fontWeight="600">{values[values.length - 1]}s</text>
    </svg>
  );
}
