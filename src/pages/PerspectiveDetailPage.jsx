// src/pages/PerspectiveDetailPage.jsx
// One Duma perspective on its own public URL (/duma/<venue-slug>-<id>) so it can be
// read, shared and indexed. Voting, posting and messaging stay members-only.
// /duma/<slug> without an id is a neighborhood / city / topic hub (DumaHubPage).
import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { CredentialHeader } from '../components/CredentialHeader';
import { GuestSubmissionPrompt } from '../components/GuestSubmissionPrompt';
import { AddressLink } from '../components/AddressLink';
import { StarRatingDisplay } from '../components/StarRating';
import { getRankTitle, normalizeMediaVideoUrl } from '../utils/helpers';
import { fetchDumaFeed } from '../utils/dumaApi';
import { isVideoMediaUrl, stripFocus } from '../utils/mediaFocus';
import { serverHtmlFor } from '../utils/serverHtml';
import { clip, dumaHubs, hubsForPost, idFromParam, mediaStill, perspectiveSeo, postBreadcrumbJsonLd, relatedPerspectives } from '../utils/perspectiveSeo.mjs';
import { BeforeYouGo, DumaDirectory, PracticalFaq, StoreCallout, isPublicPerspective } from '../components/DumaSeoLinks';
import { PostComments, PostVotes, ShareButtons } from '../components/PostComments';
import { DumaHubPage } from './DumaHubPage';

export const PerspectiveDetailPage = ({ authToken, userEmail, onAddPoints }) => {
  const { id: param } = useParams();
  const id = idFromParam(param);
  const hubSlug = id ? null : String(param || '').toLowerCase();
  const [item, setItem] = useState(null);
  const [others, setOthers] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | missing | error
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    fetchDumaFeed('/api/duma', { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return;
        // An empty feed is a backend problem, not proof that this post was deleted
        if (!data.length) throw new Error('The feed came back empty.');
        const publicPosts = data.filter(isPublicPerspective);
        const found = id ? data.find(d => String(d._id || d.id) === String(id)) : null;
        setItem(found || null);
        setOthers(publicPosts);
        setStatus(found || (hubSlug && dumaHubs(publicPosts).some(h => h.slug === hubSlug)) ? 'ready' : 'missing');
      })
      .catch(() => { if (!controller.signal.aborted) setStatus('error'); });
    return () => controller.abort();
  }, [id, hubSlug, attempt]);

  const wrap = { padding: '40px 20px', maxWidth: '760px', margin: '0 auto' };

  // The server already sent this page's text: keep it on screen while the live copy loads, and if
  // it can't load. Never noindex here — only 'missing' (the feed loaded without this page) may.
  if (status === 'loading' || status === 'error') {
    const serverHtml = serverHtmlFor(`/duma/${param}`);
    const retry = status === 'error' && (
      <p role="alert" style={{ ...wrap, padding: '20px', fontSize: '14px', color: '#555' }}>
        {serverHtml ? 'Votes, comments and videos couldn’t load.' : 'We couldn’t load this page.'}{' '}
        <button type="button" onClick={() => setAttempt(n => n + 1)}>Try again</button>
      </p>
    );
    if (serverHtml) return <>{retry}<div dangerouslySetInnerHTML={{ __html: serverHtml }} /></>;
    return retry || <div style={wrap}><p style={{ color: '#888' }}>Loading…</p></div>;
  }
  const hubs = status === 'ready' ? dumaHubs(others) : [];
  if (status === 'ready' && hubSlug) return <DumaHubPage hub={hubs.find(h => h.slug === hubSlug)} hubs={hubs} />;
  if (status !== 'ready') {
    return (
      <div style={wrap}>
        <Helmet><title>Page not found | The Majorities</title><meta name="robots" content="noindex" /></Helmet>
        <h1 style={{ fontSize: '24px' }}>This page isn’t available</h1>
        <p><Link to="/duma">Browse the Duma</Link></p>
      </div>
    );
  }

  // Same title / description / headings / JSON-LD as the server render (api/render.js)
  const seo = perspectiveSeo(item, id, others);
  // Old /duma/<id> links and outdated slugs move to the one keyword URL (the server sends a 301)
  if (`/duma/${String(param).toLowerCase()}` !== seo.path) return <Navigate to={seo.path} replace />;
  const { title, description, canonical } = seo;
  const postHubs = hubsForPost(hubs, id);
  const mainHub = postHubs.find(h => h.kind === 'area') || postHubs.find(h => h.kind === 'city') || null;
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
        <script type="application/ld+json">{postBreadcrumbJsonLd(seo, mainHub)}</script>
      </Helmet>
      <p style={{ fontSize: '13px', marginTop: 0 }}>
        <Link to="/duma" style={{ color: '#1f4f99' }}>The Duma</Link>
        {mainHub && <> › <Link to={mainHub.path} style={{ color: '#1f4f99' }}>{mainHub.where || mainHub.name}</Link></>}
      </p>
      <h1 style={{ fontSize: '28px', lineHeight: 1.3, margin: '14px 0 10px' }}>{seo.heading}</h1>
      {seo.subtitle && (
        <p style={{ fontSize: '16px', lineHeight: 1.4, color: '#555', margin: '0 0 10px' }}>{seo.subtitle}</p>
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
      <BeforeYouGo rows={seo.practical} />
      <div style={{ fontSize: '17px', lineHeight: 1.75, color: '#222', whiteSpace: 'pre-wrap' }}>{body}</div>
      {media.length > 0 && (
        <div style={{ display: 'grid', gap: '10px', margin: '24px 0' }}>
          {media.map((url, idx) => {
            const isVideo = isVideoMediaUrl(url) || /\.hevc$/i.test(stripFocus(url));
            // Nothing downloads until it's needed: videos wait for a tap (a still frame shows
            // meanwhile, in a box sized up front so the page doesn't jump), photos are resized
            // and, below the first, loaded as they scroll into view.
            const still = mediaStill(url, 1080);
            return isVideo
              ? <video key={idx} src={normalizeMediaVideoUrl(url)} poster={still ? still.src : undefined} controls playsInline preload="none" style={{ width: '100%', aspectRatio: '4 / 5', maxHeight: '80vh', objectFit: 'contain', borderRadius: '12px', background: '#000' }} />
              : <img key={idx} src={still ? still.src : stripFocus(url)} alt={`${clip(seo.heading, 60)} — attachment ${idx + 1}`} loading={idx === 0 ? 'eager' : 'lazy'} decoding="async" style={{ width: '100%', borderRadius: '12px' }} />;
          })}
        </div>
      )}
      <PracticalFaq faq={seo.faq} />
      {postHubs.length > 0 && (
        <p style={{ margin: '24px 0 0', fontSize: '15px' }}>
          <strong>More like this:</strong>{' '}
          {postHubs.map(h => <Link key={h.slug} to={h.path} style={{ marginRight: '12px', color: '#1f4f99' }}>{h.heading}</Link>)}
        </p>
      )}
      {seo.place && <StoreCallout where={mainHub && mainHub.kind === 'area' ? mainHub.name : seo.place.city} />}
      <ShareButtons item={item} />
      <PostVotes item={item} authToken={authToken} onAddPoints={onAddPoints} />
      {!authToken && (
        <div style={{ marginTop: '24px' }}>
          <GuestSubmissionPrompt message="Log in or register to vote on reviews, follow this member, and share your own." />
        </div>
      )}
      <PostComments item={item} authToken={authToken} userEmail={userEmail} />
      {related.length > 0 && (
        <section aria-labelledby="more-places" style={{ marginTop: '36px', borderTop: '1px solid #eee', paddingTop: '20px' }}>
          <h2 id="more-places" style={{ fontSize: '20px' }}>More Places to Check Out</h2>
          <ul style={{ paddingLeft: '20px' }}>
            {related.map(r => <li key={r.id} style={{ marginBottom: '6px' }}><Link to={r.href}>{r.label}</Link></li>)}
          </ul>
        </section>
      )}
      <DumaDirectory hubs={hubs} />
    </article>
  );
};
