// src/components/PostComments.jsx
// Share buttons and the comment thread for one Duma post, shown on its own review page
// (/duma/<slug>-<id>). The feed cards stay minimal and link here instead.
// Same endpoints as the feed: POST/DELETE /api/posts/:id/comments.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ContentActions } from './ContentActions';
import { BACKEND_URL } from '../utils/constants';
import { useModeration } from '../utils/moderation';

const shareText = (item) => `${item.prompt || 'A perspective from The Majorities'}\n${item.response || item.reason || item.desc || ''}\n#TheMajorities`;

export const ShareButtons = ({ item }) => {
  const share = async (platform) => {
    try { await navigator.clipboard.writeText(shareText(item)); } catch { /* the platform still opens */ }
    window.open(platform === 'instagram' ? 'https://www.instagram.com/' : 'https://www.tiktok.com/', '_blank', 'noopener,noreferrer');
  };
  const btn = { background: '#fff', borderRadius: '6px', padding: '7px 10px', cursor: 'pointer', fontSize: '12px', fontWeight: 700 };
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', margin: '20px 0 0' }}>
      <button type="button" onClick={() => share('instagram')} style={{ ...btn, border: '1px solid #c13584', color: '#c13584' }}>Share to Instagram</button>
      <button type="button" onClick={() => share('tiktok')} style={{ ...btn, border: '1px solid #222', color: '#222' }}>Share to TikTok</button>
    </div>
  );
};

export const PostComments = ({ item, authToken, userEmail }) => {
  const itemId = String(item._id || item.id || '');
  const { isBlocked, hidden } = useModeration();
  const [list, setList] = useState(Array.isArray(item.comments) ? item.comments : []);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const visible = list.filter(c => !isBlocked(c.author) && !hidden.includes(String(c._id || '')));

  const submit = async () => {
    const body = text.trim();
    if (!authToken || !body || submitting) return;
    const form = new FormData();
    form.append('text', body);
    setSubmitting(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/posts/${encodeURIComponent(itemId)}/comments`, { method: 'POST', headers: { Authorization: `Bearer ${authToken}` }, body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.comment) throw new Error(data.error || 'Failed to post comment.');
      setList(prev => [...prev, data.comment]);
      setText('');
    } catch (err) {
      window.alert(err.message || 'Failed to post comment.');
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (commentId) => {
    if (!commentId || !window.confirm('Delete this comment?')) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/posts/${encodeURIComponent(itemId)}/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${authToken}` } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to delete comment.');
      setList(prev => prev.filter(c => c._id !== commentId));
    } catch (err) {
      window.alert(err.message || 'Failed to delete comment.');
    }
  };

  return (
    <section id="comments" aria-labelledby="comments-heading" style={{ borderTop: '1px solid #eee', paddingTop: '16px', marginTop: '28px' }}>
      <h2 id="comments-heading" style={{ fontSize: '16px', margin: '0 0 12px' }}>Comments{visible.length ? ` (${visible.length})` : ''}</h2>
      {visible.map((c, i) => (
        <div key={c._id || i} style={{ background: '#f9f9f9', padding: '10px 12px', borderRadius: '8px', marginBottom: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
            <p style={{ fontSize: '12px', fontWeight: 600, margin: '0 0 4px' }}>{c.authorDisplayName || String(c.author || '').split('@')[0] || 'Member'}</p>
            <ContentActions variant="menu" contentId={String(c._id || '')} contentType="comment" authorEmail={c.author} authorName={c.authorDisplayName} authToken={authToken} userEmail={userEmail} onDelete={() => remove(c._id)} />
          </div>
          {c.text && <p style={{ fontSize: '14px', color: '#444', margin: '0 0 4px', whiteSpace: 'pre-wrap' }}>{c.text}</p>}
          {c.imageUrls?.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' }}>
              {c.imageUrls.map((url, j) => <img key={url + j} src={url} alt={`Comment attachment ${j + 1}`} loading="lazy" style={{ maxWidth: '180px', maxHeight: '180px', objectFit: 'cover', borderRadius: '6px' }} />)}
            </div>
          )}
        </div>
      ))}
      {authToken && userEmail ? (
        <div style={{ display: 'flex', gap: '8px' }}>
          <input type="text" aria-label="Comment text" placeholder="Add a comment..." value={text} disabled={submitting} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} style={{ flex: 1, minWidth: 0, padding: '9px', borderRadius: '6px', border: '1px solid #ddd', fontSize: '14px' }} />
          <button type="button" disabled={submitting || !text.trim()} onClick={submit} style={{ padding: '9px 16px', background: '#222', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, opacity: submitting || !text.trim() ? 0.6 : 1 }}>{submitting ? 'Posting…' : 'Post'}</button>
        </div>
      ) : (
        <p style={{ fontSize: '13px', color: '#666', margin: 0 }}>
          <Link to="/login" style={{ color: '#1f4f99', fontWeight: 600 }}>Log in</Link> or <Link to="/signup" style={{ color: '#1f4f99', fontWeight: 600 }}>register</Link> to comment.
        </p>
      )}
    </section>
  );
};

// Yes / No / Abstain for members, on the review page (the feed grid stays clean)
const voteCount = (votes, key) => {
  const v = votes || {};
  if (key === 'yes') return v.yes ?? v.yay ?? 0;
  if (key === 'no') return v.no ?? v.nay ?? 0;
  return v.abstain ?? 0;
};

export const PostVotes = ({ item, authToken, onAddPoints }) => {
  const itemId = String(item._id || item.id || '');
  const [votes, setVotes] = useState(item.votes || {});
  const [mine, setMine] = useState(null);
  if (!authToken) return null;
  const vote = async (type) => {
    if (mine) return;
    setMine(type);
    try {
      const res = await fetch(`${BACKEND_URL}/api/duma/${itemId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ vote: type }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok || res.status === 409) {
        if (data.votes) setVotes(data.votes);
        if (res.status === 409 && data.yourVote) setMine(data.yourVote);
        if (res.ok && type === 'yes' && onAddPoints) onAddPoints(10);
        return;
      }
      throw new Error('Vote request failed');
    } catch {
      setMine(null);
      window.alert('Your vote didn’t go through. Please try again.');
    }
  };
  const btn = (type, label, color) => (
    <button type="button" disabled={!!mine} aria-pressed={mine === type} onClick={() => vote(type)}
      style={{ padding: '7px 16px', borderRadius: '999px', border: `1px solid ${color}`, background: mine === type ? color : '#fff', color: mine === type ? '#fff' : color, fontWeight: 600, fontSize: '13px', cursor: mine ? 'default' : 'pointer' }}>{label}</button>
  );
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginTop: '24px' }}>
      <span style={{ fontSize: '13px', color: '#666', marginRight: '4px' }}>Vote:</span>
      {btn('yes', 'Yes', '#27ae60')}{btn('no', 'No', '#e74c3c')}{btn('abstain', 'Abstain', '#95a5a6')}
      {mine && <span style={{ fontSize: '12px', color: '#666' }}>Yes {voteCount(votes, 'yes')} · No {voteCount(votes, 'no')} · Abstain {voteCount(votes, 'abstain')}</span>}
    </div>
  );
};
