import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLms } from '../context/LmsContext';
import { Icon } from '../utils/icons';
import { Chip, KpiCard, PageHead } from './Charts';
import { CartoonAvatar } from '../utils/cartoonAvatars';
import { formatChatTime } from '../utils/helpers';

const KIND_META = {
  winning: { label: 'Winning Moment', icon: 'trophy', chip: 'good' },
  announcement: { label: 'Announcement', icon: 'mega', chip: 'acc' },
  competition: { label: 'Competition', icon: 'flag', chip: 'info' }
};

const REACT_META = [
  { key: '🏆', icon: 'trophy', label: 'Trophy' },
  { key: '👏', icon: 'thumbsUp', label: 'Applause' },
  { key: '🔥', icon: 'flame', label: 'Spark' }
];

export function NewsletterView() {
  const { user, state, role, mutate, showToast } = useLms();
  const posts = state?.newsletter || [];
  const canPost = ['mentor', 'admin', 'hq'].includes(role);

  const [filter, setFilter] = useState('all');
  const [composeOpen, setComposeOpen] = useState(false);
  const [pKind, setPKind] = useState('winning');
  const [pTitle, setPTitle] = useState('');
  const [pBody, setPBody] = useState('');
  const [pSchool, setPSchool] = useState('All Partner Schools');
  const [pMedia, setPMedia] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState({});
  const fileRef = useRef(null);

  const filtered = posts.filter(p => (filter === 'all' ? true : p.kind === filter));
  const winCount = posts.filter(p => p.kind === 'winning').length;
  const totalReplies = posts.reduce((a, p) => a + (p.comments?.length || 0), 0);

  const publishPost = async () => {
    if (!pTitle.trim() || !pBody.trim()) {
      showToast('Add a headline and message before posting.', true);
      return;
    }
    setPublishing(true);
    try {
      const fd = new FormData();
      fd.append('kind', pKind);
      fd.append('title', pTitle.trim());
      fd.append('body', pBody.trim());
      fd.append('schoolName', pSchool.trim() || 'All Partner Schools');
      if (pMedia) fd.append('media', pMedia);
      await mutate('/api/lms/newsletter', { method: 'POST', body: fd }, 'Newsletter published to all students, parents & schools!');
      setPTitle('');
      setPBody('');
      setPMedia(null);
      if (fileRef.current) fileRef.current.value = '';
      setComposeOpen(false);
    } finally {
      setPublishing(false);
    }
  };

  const sendComment = async postId => {
    const txt = (replyDrafts[postId] || '').trim();
    if (!txt) return showToast('Write a community message first.', true);
    await mutate(`/api/lms/newsletter/${postId}/comment`, { method: 'POST', body: { text: txt } });
    setReplyDrafts(prev => ({ ...prev, [postId]: '' }));
  };

  return (
    <div className="wrap">
      <PageHead
        title="Newsletter & Community Chat"
        subtitle="Trainer announcements and Winning Moments broadcast across all students, parents, trainers, and partner schools."
        right={
          canPost && (
            <button className="btn pri" onClick={() => setComposeOpen(true)}>
              <Icon name="mega" /> Post Announcement / Winning Moment
            </button>
          )
        }
      />

      <div className="grid g3">
        <KpiCard value={posts.length} label="Community broadcasts" detail="Reached all schools" iconName="mega" />
        <KpiCard value={winCount} label="Winning moments" detail="Student & team victories" iconName="award" />
        <KpiCard value={totalReplies} label="Community chat replies" detail="Students, parents & trainers" iconName="inbox" />
      </div>

      <div className="inline" style={{ flexWrap: 'wrap', gap: 8 }}>
        {[
          ['all', 'All Updates', 'list'],
          ['winning', 'Winning Moments', 'trophy'],
          ['announcement', 'Announcements', 'mega'],
          ['competition', 'Competitions', 'flag']
        ].map(([id, label, ic]) => (
          <button
            key={id}
            className={`btn sm ${filter === id ? 'pri' : ''}`}
            onClick={() => setFilter(id)}
          >
            <Icon name={ic} /> {label}
          </button>
        ))}
      </div>

      <div className="stack">
        {filtered.length === 0 ? (
          <div className="card"><p className="muted">No newsletter posts in this category yet.</p></div>
        ) : filtered.map(post => {
          const km = KIND_META[post.kind] || KIND_META.announcement;
          const reacts = post.reactions || { '🏆': 0, '👏': 0, '🔥': 0 };
          return (
            <article key={post.id} className={`card nl-card ${post.kind === 'winning' ? 'nl-win' : ''}`}>
              <div className="card-head" style={{ gap: 12, flexWrap: 'wrap' }}>
                <div className="inline" style={{ gap: 10 }}>
                  <CartoonAvatar avatar="" name={post.authorName} size={38} />
                  <div>
                    <div className="inline" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <b>{post.authorName}</b>
                      <Chip>{post.authorLabel || post.authorRole}</Chip>
                      <Chip kind="info">{post.schoolName || 'All Partner Schools'}</Chip>
                    </div>
                    <div className="small muted">
                      {formatChatTime(post.createdAt, 'Recent')}
                    </div>
                  </div>
                </div>
                <Chip kind={km.chip}><Icon name={km.icon} /> {km.label}</Chip>
              </div>

              <h2 style={{ marginTop: 10, fontSize: 18 }}>{post.title}</h2>
              <p style={{ marginTop: 6, lineHeight: 1.55 }}>{post.body}</p>

              {post.mediaUrl && (
                <div className="nl-media" style={{ marginTop: 12 }}>
                  {post.mediaKind === 'video' ? (
                    <video controls src={post.mediaUrl} style={{ width: '100%', maxHeight: 360, borderRadius: 10, background: '#000' }} />
                  ) : post.mediaKind === 'image' ? (
                    <img src={post.mediaUrl} alt={post.mediaName || post.title} style={{ maxWidth: '100%', maxHeight: 380, borderRadius: 10, objectFit: 'cover' }} />
                  ) : (
                    <a className="btn sm" href={post.mediaUrl} target="_blank" rel="noreferrer">Download {post.mediaName}</a>
                  )}
                </div>
              )}

              <div className="nl-reacts">
                {REACT_META.map(rm => (
                  <button
                    key={rm.key}
                    type="button"
                    className="btn sm"
                    aria-label={rm.label}
                    onClick={() => mutate(`/api/lms/newsletter/${post.id}/react`, { method: 'POST', body: { emoji: rm.key } })}
                  >
                    <Icon name={rm.icon} /> <b>{reacts[rm.key] || 0}</b>
                  </button>
                ))}
                <span className="small muted" style={{ marginLeft: 'auto' }}>
                  {(post.comments || []).length} community chat {(post.comments || []).length === 1 ? 'reply' : 'replies'}
                </span>
              </div>

              <div className="nl-chat-box">
                <div className="nl-chat-list">
                  {(post.comments || []).length === 0 ? (
                    <div className="small muted">Start the conversation — students, parents, and partner schools can reply here!</div>
                  ) : (post.comments || []).map(c => (
                    <div key={c.id} className="nl-chat-msg">
                      <div className="inline" style={{ justifyContent: 'space-between', gap: 8 }}>
                        <span className="inline" style={{ gap: 6, flexWrap: 'wrap' }}>
                          <b>{c.authorName}</b>
                          <span className="chip">{c.authorLabel || c.authorRole}</span>
                          {c.schoolName && <span className="small muted">{c.schoolName}</span>}
                        </span>
                        <span className="small muted">{formatChatTime(c.ts, c.at)}</span>
                      </div>
                      <div style={{ marginTop: 4 }}>{c.text}</div>
                    </div>
                  ))}
                </div>
                <div className="inline" style={{ marginTop: 10, gap: 8 }}>
                  <input
                    className="in"
                    style={{ flex: 1 }}
                    placeholder={`Reply as ${user?.name || 'Member'}…`}
                    value={replyDrafts[post.id] || ''}
                    onChange={e => setReplyDrafts(prev => ({ ...prev, [post.id]: e.target.value }))}
                    onKeyDown={e => { if (e.key === 'Enter') sendComment(post.id); }}
                  />
                  <button className="btn sm pri" onClick={() => sendComment(post.id)}>Send</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Portal Modal: Post Announcement or Winning Moment */}
      {composeOpen && createPortal(
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setComposeOpen(false); }}>
          <div className="modal" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
            <div className="card-head">
              <h2>Publish to Community Newsletter</h2>
              <button className="iconbtn" onClick={() => setComposeOpen(false)} aria-label="Close"><Icon name="x" /></button>
            </div>
            <p className="muted small" style={{ marginBottom: 12 }}>
              Reaches every student, parent, trainer, and school in the Robogenesis network with an instant notification.
            </p>
            <div className="stack">
              <div>
                <label className="small muted">Post Type</label>
                <div className="inline" style={{ gap: 8, marginTop: 4 }}>
                  {[
                    ['winning', 'Winning Moment', 'trophy'],
                    ['announcement', 'Announcement', 'mega'],
                    ['competition', 'Competition Highlight', 'flag']
                  ].map(([k, lbl, ic]) => (
                    <button key={k} type="button" className={`btn sm ${pKind === k ? 'pri' : ''}`} onClick={() => setPKind(k)}>
                      <Icon name={ic} /> {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="small muted">Headline</label>
                <input className="in" value={pTitle} onChange={e => setPTitle(e.target.value)} placeholder="e.g. Greenfield Team Wins Regional Robotics Gold Trophy!" />
              </div>
              <div>
                <label className="small muted">Message / Story</label>
                <textarea className="in" rows={4} value={pBody} onChange={e => setPBody(e.target.value)} placeholder="Share winning highlights, competition dates, or celebrations for all schools..." />
              </div>
              <div>
                <label className="small muted">Audience / School Tag</label>
                <input className="in" value={pSchool} onChange={e => setPSchool(e.target.value)} placeholder="All Partner Schools" />
              </div>
              <div>
                <label className="small muted">Photo or Video (optional)</label>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,video/*"
                  className="in"
                  onChange={e => setPMedia(e.target.files?.[0] || null)}
                />
                {pMedia && <div className="small muted" style={{ marginTop: 4 }}>Selected: {pMedia.name}</div>}
              </div>
            </div>
            <div className="inline" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <button className="btn" onClick={() => setComposeOpen(false)}>Cancel</button>
              <button className="btn pri" disabled={publishing} onClick={publishPost}>
                {publishing ? 'Publishing…' : 'Broadcast to Community'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
