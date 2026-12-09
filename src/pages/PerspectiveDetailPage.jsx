// src/pages/PerspectiveDetailPage.jsx
// One Duma perspective on its own public URL (/duma/:id) so it can be read,
// shared and indexed. Voting, posting and messaging stay members-only.
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { CredentialHeader } from '../components/CredentialHeader';
import { GuestSubmissionPrompt } from '../components/GuestSubmissionPrompt';
import { AddressLink } from '../components/AddressLink';
import { StarRatingDisplay } from '../components/StarRating';
import { BACKEND_URL } from '../utils/constants';
import { getRankTitle, normalizeMediaVideoUrl } from '../utils/helpers';
import { isVideoMediaUrl, stripFocus } from '../utils/mediaFocus';
import { clip, perspectiveSeo, relatedPerspectives } from '../utils/perspectiveSeo.mjs';

// Public Culture posts only — same rules as api/_lib/site.js
const isPublicPerspective = (i) => /^[a-f0-9]{24}$/i.test(String(i._id || i.id || ''))
  && !(i.hidden || i.isHidden || i.removed || ['hidden', 'removed', 'rejected'].includes(String(i.status || '').toLowerCase()))
  && (i.section === 'Cultural' || i.category === 'Culture' || i.type === 'Culture' || i.type === 'Video');

export const PerspectiveDetailPage = ({ authToken }) => {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [others, setOthers] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    fetch(`${BACKEND_URL}/api/duma`)
      .then(r => r.json())
      .then(data => {
        if (cancelled) return;
        const found = Array.isArray(data) ? data.find(d => String(d._id || d.id) === String(id)) : null;
        setItem(found || null);
        setOthers(Array.isArray(data) ? data.filter(isPublicPerspective) : []);
        setStatus(found ? 'ready' : 'missing');
      })
      .catch(() => { if (!cancelled) setStatus('error'); });
    return () => { cancelled = true; };
  }, [id]);

  const wrap = { padding: '40px 20px', maxWidth: '760px', margin: '0 auto' };

  if (status === 'loading') return <div style={wrap}><p style={{ color: '#888' }}>Loading perspective…</p></div>;
  if (status !== 'ready') {
    return (
      <div style={wrap}>
        <Helmet><title>Perspective not found | The Majorities</title><meta name="robots" content="noindex" /></Helmet>
        <h1 style={{ fontSize: '24px' }}>{status === 'missing' ? 'This perspective isn’t available' : 'We couldn’t load this perspective'}</h1>
        <p><Link to="/duma">Browse the Duma</Link></p>
      </div>
    );
  }

  // Same title / description / headings / JSON-LD as the server render (api/render.js)
  const seo = perspectiveSeo(item, id);
  const { title, description, canonical } = seo;
  const body = seo.text;
  const media = Array.isArray(item.mediaUrls) && item.mediaUrls.length > 0
    ? item.mediaUrls
    : item.mediaUrl ? [item.mediaUrl] : item.videoUrl ? [item.videoUrl] : [];
  const posted = item.createdAt ? new Date(item.createdAt) : null;
  const related = relatedPerspectives(others, item, id, 4);

  return (
    <article style={wrap}>
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        {seo.thin ? <meta name="robots" content="noindex" /> : <link rel="canonical" href={canonical} />}
        <meta property="og:type" content="article" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <script type="application/ld+json">{seo.jsonLd}</script>
      </Helmet>
      <p style={{ fontSize: '13px', marginTop: 0 }}><Link to="/duma" style={{ color: '#1f4f99' }}>← The Duma</Link></p>
      <h1 style={{ fontSize: '28px', lineHeight: 1.3, margin: '14px 0 10px' }}>{seo.heading}</h1>
      {seo.subtitle && (
        <h2 style={{ fontSize: '18px', lineHeight: 1.4, color: '#555', fontWeight: 500, margin: '0 0 10px' }}>{seo.subtitle}</h2>
      )}
      {seo.rating && <StarRatingDisplay rating={seo.rating} size={18} style={{ margin: '0 0 12px' }} />}
      {posted && !Number.isNaN(posted.getTime()) && (
        <p style={{ color: '#888', fontSize: '13px', margin: '0 0 12px' }}>
          <time dateTime={posted.toISOString()}>{posted.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</time>
          {item.location ? <> · <AddressLink address={item.location} style={{ textDecoration: 'underline' }} /></> : null}
        </p>
      )}
      {item.submittedBy && (
        <CredentialHeader
          email={item.submittedBy}
          displayName={item.submitterDisplayName || null}
          rankTitle={item.rankScore ? getRankTitle(item.rankScore) : (item.submitterRank || 'Comrade')}
          rankScore={null}
          avatarUrl={item.submitterAvatar || null}
          socialLinks={item.submitterSocialLinks || null}
        />
      )}
      <div style={{ fontSize: '17px', lineHeight: 1.75, color: '#222', whiteSpace: 'pre-wrap' }}>{body}</div>
      {media.length > 0 && (
        <div style={{ display: 'grid', gap: '10px', margin: '24px 0' }}>
          {media.map((url, idx) => {
            const isVideo = isVideoMediaUrl(url) || /\.hevc$/i.test(stripFocus(url));
            return isVideo
              ? <video key={idx} src={normalizeMediaVideoUrl(url)} controls playsInline preload="metadata" style={{ width: '100%', borderRadius: '12px', background: '#000' }} />
              : <img key={idx} src={stripFocus(url)} alt={`${clip(seo.heading, 60)} — attachment ${idx + 1}`} style={{ width: '100%', borderRadius: '12px' }} />;
          })}
        </div>
      )}
      <div style={{ marginTop: '32px' }}>
        {authToken
          ? <Link to="/duma" style={{ fontWeight: 600, color: '#1f4f99' }}>Vote and discuss on the Duma →</Link>
          : <GuestSubmissionPrompt message="Log in or register to vote on perspectives, follow this member, and share your own." />}
      </div>
      {related.length > 0 && (
        <section aria-labelledby="more-places" style={{ marginTop: '36px', borderTop: '1px solid #eee', paddingTop: '20px' }}>
          <h2 id="more-places" style={{ fontSize: '20px' }}>More Places to Check Out</h2>
          <ul style={{ paddingLeft: '20px' }}>
            {related.map(r => <li key={r.id} style={{ marginBottom: '6px' }}><Link to={r.href}>{r.label}</Link></li>)}
          </ul>
        </section>
      )}
    </article>
  );
};
