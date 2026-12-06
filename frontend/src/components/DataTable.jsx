import React, { useState, useMemo } from 'react';
import { Icon } from '../utils/icons';
import { useLms } from '../context/LmsContext';

const numOf = t => {
  const m = String(t).replace(/[,₹%\s]/g, '').match(/^-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
};

export function DataTable({ columns, rows, plain = false, minToolbarRows = 4, emptyText = 'No rows match.' }) {
  const { density, setDensity, setDrawer } = useLms();
  const [query, setQuery] = useState('');
  const [facets, setFacets] = useState({});
  const [sortCol, setSortCol] = useState(-1);
  const [sortDir, setSortDir] = useState(1);

  const showToolbar = !plain && rows.length >= minToolbarRows;

  const autoFacets = useMemo(() => {
    if (!showToolbar) return [];
    const out = [];
    columns.forEach((col, j) => {
      if (!col.label || col.hasControl || out.length >= 2) return;
      const vals = rows.map(r => String(r.cells[j]?.text ?? ''));
      const uniq = [...new Set(vals)];
      if (uniq.length >= 2 && uniq.length <= 6 && uniq.every(v => v && v.length <= 22 && isNaN(numOf(v)))) {
        out.push({ idx: j, label: col.label, options: uniq.sort() });
      }
    });
    return out;
  }, [columns, rows, showToolbar]);

  const numericCols = useMemo(() => {
    return columns.map((col, j) => {
      if (col.numeric) return true;
      const vals = rows.map(r => String(r.cells[j]?.text ?? ''));
      return vals.length > 0 && vals.filter(v => v && !isNaN(numOf(v))).length > vals.length * 0.7;
    });
  }, [columns, rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows.map((r, origIdx) => ({ r, origIdx })).filter(({ r }) => {
      const texts = r.cells.map(c => String(c?.text ?? ''));
      const matchQ = !q || texts.join(' ').toLowerCase().includes(q);
      const matchF = Object.entries(facets).every(([j, v]) => !v || texts[Number(j)] === v);
      return matchQ && matchF;
    });

    if (sortCol >= 0) {
      list.sort((a, b) => {
        const x = String(a.r.cells[sortCol]?.text ?? '');
        const y = String(b.r.cells[sortCol]?.text ?? '');
        const nx = numOf(x);
        const ny = numOf(y);
        const c = !isNaN(nx) && !isNaN(ny) ? nx - ny : x.localeCompare(y, undefined, { numeric: true });
        return (c || a.origIdx - b.origIdx) * sortDir;
      });
    }
    return list;
  }, [rows, query, facets, sortCol, sortDir]);

  const toggleSort = j => {
    if (columns[j]?.hasControl || !columns[j]?.label || plain) return;
    if (sortCol === j) {
      if (sortDir > 0) setSortDir(-1);
      else { setSortCol(-1); setSortDir(1); }
    } else {
      setSortCol(j);
      setSortDir(1);
    }
  };

  const openDrawer = pos => {
    const item = filtered[pos];
    if (!item) return;
    const cells = item.r.cells;
    const titleCell = cells.find(c => c?.isTitle) || cells.find(c => c?.text && isNaN(numOf(c.text)));
    const title = titleCell?.text || 'Row details';
    const fields = columns
      .map((col, j) => (col.label && !col.hasControl ? { label: col.label, value: cells[j]?.text || '—' } : null))
      .filter(Boolean);

    setDrawer({
      title,
      fields,
      pos,
      total: filtered.length,
      onPrev: pos > 0 ? () => openDrawer(pos - 1) : null,
      onNext: pos < filtered.length - 1 ? () => openDrawer(pos + 1) : null
    });
  };

  return (
    <>
      {showToolbar && (
        <div className="tb">
          <label className="tsearch">
            <Icon name="search" />
            <input
              type="search"
              data-tq="1"
              aria-label="Filter rows in this table"
              placeholder="Filter this table"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </label>
          {autoFacets.map(f => (
            <select
              key={f.idx}
              aria-label={`Filter by ${f.label}`}
              value={facets[f.idx] || ''}
              onChange={e => setFacets(prev => ({ ...prev, [f.idx]: e.target.value }))}
            >
              <option value="">{f.label}: all</option>
              {f.options.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          ))}
          <span className="tcount" aria-live="polite">
            Showing {filtered.length} of {rows.length}
          </span>
          <div className="seg" role="group" aria-label="Row density">
            <button
              className={density === 'comfortable' ? 'on' : ''}
              aria-pressed={density === 'comfortable'}
              onClick={() => setDensity('comfortable')}
            >
              Comfortable
            </button>
            <button
              className={density === 'compact' ? 'on' : ''}
              aria-pressed={density === 'compact'}
              onClick={() => setDensity('compact')}
            >
              Compact
            </button>
          </div>
        </div>
      )}

      <div className="t-wrap">
        <table className="t">
          <thead>
            <tr>
              {columns.map((col, j) => {
                const sortable = !plain && showToolbar && col.label && !col.hasControl;
                const sorted = sortCol === j;
                return (
                  <th
                    key={j}
                    data-sc={sortable ? j : undefined}
                    className={numericCols[j] ? 'num' : undefined}
                    tabIndex={sortable ? 0 : undefined}
                    aria-sort={sortable ? (sorted ? (sortDir > 0 ? 'ascending' : 'descending') : 'none') : undefined}
                    onClick={() => sortable && toggleSort(j)}
                    onKeyDown={e => {
                      if (sortable && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        toggleSort(j);
                      }
                    }}
                  >
                    {col.label}
                    {sortable && (
                      <span className="si" aria-hidden="true">
                        {sorted ? (sortDir > 0 ? '↑' : '↓') : '↕'}
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? (
              filtered.map(({ r }, pos) => (
                <tr
                  key={r.key || pos}
                  className={r.className}
                  data-row={!plain ? '1' : undefined}
                  tabIndex={!plain ? 0 : undefined}
                  onClick={e => {
                    if (plain) return;
                    if (e.target.closest('button,a,input,select,textarea,label')) return;
                    openDrawer(pos);
                  }}
                  onKeyDown={e => {
                    if (plain) return;
                    if (e.target !== e.currentTarget) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openDrawer(pos);
                    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                      e.preventDefault();
                      let sib = e.key === 'ArrowDown' ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling;
                      while (sib && (sib.hidden || !sib.dataset?.row)) {
                        sib = e.key === 'ArrowDown' ? sib.nextElementSibling : sib.previousElementSibling;
                      }
                      if (sib && sib.dataset?.row) sib.focus();
                    }
                  }}
                >
                  {r.cells.map((cell, j) => (
                    <td
                      key={j}
                      className={`${numericCols[j] ? 'num' : ''} ${cell?.className || ''}`.trim()}
                      style={cell?.style}
                    >
                      {cell?.node ?? cell?.text ?? ''}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr className="emptyrow">
                <td colSpan={columns.length}>
                  <div className="state">
                    <span className="big"><Icon name="filter" /></span>
                    <h2>No matching rows</h2>
                    <p>
                      {query ? `Nothing in this table matches “${query}”.` : emptyText}
                    </p>
                    {showToolbar && (
                      <button className="btn sm" onClick={() => { setQuery(''); setFacets({}); setSortCol(-1); }}>
                        Clear filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
