// src/components/DumaSeoLinks.jsx
// Pieces shared by the Duma pages: the neighborhood / city / vibe directory (plain links,
// so search engines crawl the hub pages), the review card used in the feed grid, and the
// small callout to the store. api/render.js prints the same directory in the server HTML.
import React from 'react';
import { Link } from 'react-router-dom';
import { trackDumaStoreClick } from '../utils/pixels';
import { STORE_CALLOUT, cardImage, clip, dumaWhereTag, parseVenueLocation, perspectivePath, shortPlace } from '../utils/perspectiveSeo.mjs';

// "Before you go" box and FAQ on a review page (same markup as api/render.js)
export function BeforeYouGo({ rows }) {
  if (!rows || rows.length === 0) return null;
  return (
    <section aria-labelledby="before-you-go" style={{ margin: '0 0 24px', padding: '18px 20px', border: '1px solid #e5e5e5', borderRadius: '12px', background: '#fafafa' }}>
      <h2 id="before-you-go" style={{ fontSize: '18px', margin: '0 0 12px' }}>Before you go</h2>
      <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, max-content) 1fr', gap: '8px 16px', margin: 0, fontSize: '15px', lineHeight: 1.5 }}>
        {rows.map(r => (
          <div key={r.key} style={{ display: 'contents' }}>
            <dt style={{ fontWeight: 600, color: '#555' }}>{r.label}</dt>
            <dd style={{ margin: 0, color: '#111' }}>{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// Hub page guide: ranked "Top picks" with each review's verdict and facts, then an
// "At a glance" table (same markup as hubGuideHtml in api/render.js)
export function HubGuide({ guide, place }) {
  if (!guide || guide.picks.length === 0) return null;
  return (
    <>
      <section aria-labelledby="top-picks" style={{ marginTop: '32px', maxWidth: '760px' }}>
        <h2 id="top-picks" style={{ fontSize: '24px', margin: '0 0 16px' }}>Top picks{place ? ` in ${place}` : ''}</h2>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {guide.picks.map((p, idx) => (
            <li key={p.id} style={{ padding: '16px 0', borderTop: idx ? '1px solid #eee' : 'none' }}>
              <h3 style={{ fontSize: '18px', margin: '0 0 4px' }}>
                <Link to={p.href} style={{ color: '#000', textDecoration: 'none' }}>{idx + 1}. {p.venue}</Link>
              </h3>
              {(p.where || p.rating) && (
                <p style={{ margin: '0 0 6px', fontSize: '13px', color: '#666' }}>
                  {[p.where, p.rating ? `★ ${p.rating.toFixed(1)}` : ''].filter(Boolean).join(' · ')}
                </p>
              )}
              {p.verdict && <p style={{ margin: '0 0 6px', fontSize: '16px', lineHeight: 1.6, color: '#222' }}>{p.verdict}</p>}
              {p.facts.length > 0 && <p style={{ margin: '0 0 6px', fontSize: '14px', color: '#444' }}>{p.facts.join(' · ')}</p>}
              <Link to={p.href} aria-label={`Read the full review of ${p.venue}`} style={{ fontSize: '14px', color: '#1f4f99' }}>Read the full review</Link>
            </li>
          ))}
        </ol>
      </section>
      {guide.glance.length > 0 && (
        <section aria-labelledby="at-a-glance" style={{ marginTop: '24px', maxWidth: '760px', overflowX: 'auto' }}>
          <h2 id="at-a-glance" style={{ fontSize: '20px', margin: '0 0 12px' }}>At a glance</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
            <thead>
              <tr>{['Spot', 'Best night', 'Cover', 'Dress code'].map(h => <th key={h} scope="col" style={{ textAlign: 'left', padding: '8px', borderBottom: '2px solid #ddd' }}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {guide.glance.map(p => (
                <tr key={p.id}>
                  <th scope="row" style={{ textAlign: 'left', padding: '8px', borderBottom: '1px solid #eee', fontWeight: 600 }}><Link to={p.href} style={{ color: '#000' }}>{p.venue}</Link></th>
                  {['bestNight', 'cover', 'dressCode'].map(k => <td key={k} style={{ padding: '8px', borderBottom: '1px solid #eee', color: '#333' }}>{p.glance[k] || '—'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

export function PracticalFaq({ faq }) {
  if (!faq || faq.length === 0) return null;
  return (
    <section aria-labelledby="faq" style={{ margin: '32px 0 0' }}>
      <h2 id="faq" style={{ fontSize: '20px', margin: '0 0 12px' }}>Questions people ask</h2>
      {faq.map(f => (
        <div key={f.q} style={{ margin: '0 0 14px' }}>
          <h3 style={{ fontSize: '16px', margin: '0 0 4px' }}>{f.q}</h3>
          <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.6, color: '#333' }}>{f.a}</p>
        </div>
      ))}
    </section>
  );
}

// Public Culture posts only — same rules as api/_lib/site.js
export const isPublicPerspective = (i) => /^[a-f0-9]{24}$/i.test(String(i._id || i.id || ''))
  && !(i.hidden || i.isHidden || i.removed || ['hidden', 'removed', 'rejected'].includes(String(i.status || '').toLowerCase()))
  && (i.section === 'Cultural' || i.category === 'Culture' || i.type === 'Culture' || i.type === 'Video');

export const DIRECTORY_COLUMNS = [['area', 'Neighborhoods'], ['city', 'Cities'], ['topic', 'Vibes']];

/** Quiet 3-column text directory of hub pages, shown above the footer. */
export const DumaDirectory = ({ hubs, exclude, style }) => {
  const columns = DIRECTORY_COLUMNS
    .map(([kind, label]) => [label, (hubs || []).filter(h => h.kind === kind && h.slug !== exclude)])
    .filter(([, list]) => list.length);
  if (!columns.length) return null;
  return (
    <nav aria-label="Browse the Duma" className="duma-directory" style={{ borderTop: '1px solid #eee', paddingTop: '32px', marginTop: '56px', ...style }}>
      <style>{`.duma-directory-cols { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:24px; }
@media(max-width:640px) { .duma-directory-cols { grid-template-columns:1fr 1fr; } }
.duma-directory a { color:#666; text-decoration:none; font-size:14px; line-height:2.1; }
.duma-directory a:hover { color:#222; text-decoration:underline; }`}</style>
      <div className="duma-directory-cols">
        {columns.map(([label, list]) => (
          <div key={label}>
            <h2 style={{ fontSize: '14px', color: '#000', margin: '0 0 10px', fontWeight: 600 }}>{label}</h2>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {list.map(h => <li key={h.slug}><Link to={h.path}>{h.short || h.name}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
};

/**
 * Feed card in the storefront style: borderless photo, the venue name as an <h3> link to its
 * review, then "Neighborhood · ★ 5.0". `corner` adds member-only controls over the photo.
 */
export const ReviewCard = ({ item, corner, excerpt = 0 }) => {
  const place = parseVenueLocation(item.location);
  const href = perspectivePath(item);
  const image = cardImage(item, 720);
  const heading = (place && place.venue) || clip(item.prompt, 60) || 'A perspective from The Majorities';
  const where = shortPlace(place);
  const rating = Number(item.rating);
  const hasRating = Number.isInteger(rating) && rating >= 1 && rating <= 5;
  return (
    <article className="duma-card" style={{ position: 'relative', minWidth: 0 }}>
      <Link to={href} tabIndex={-1} aria-hidden="true" style={{ display: 'block', aspectRatio: '4 / 5', borderRadius: '8px', overflow: 'hidden', background: '#f5f5f5' }}>
        {image && (
          <img src={image.src} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: image.position, display: 'block' }} />
        )}
      </Link>
      {corner && <div style={{ position: 'absolute', top: '8px', right: '8px', background: 'rgba(255,255,255,0.92)', borderRadius: '999px' }}>{corner}</div>}
      <h3 style={{ margin: '12px 0 2px', fontSize: '15px', fontWeight: 500, lineHeight: 1.35, letterSpacing: '-0.01em' }}>
        <Link to={href} style={{ color: '#000', textDecoration: 'none' }}>{heading}</Link>
      </h3>
      {(where || hasRating) && (
        <p style={{ margin: 0, fontSize: '13px', color: '#666' }}>
          {where}{where && hasRating ? ' · ' : ''}{hasRating && <span aria-label={`Rated ${rating} out of 5`}><span aria-hidden="true">★ {rating.toFixed(1)}</span></span>}
        </p>
      )}
      {excerpt > 0 && <p style={{ margin: '6px 0 0', fontSize: '13px', lineHeight: 1.5, color: '#555' }}>{clip(item.response || item.reason || item.desc, excerpt)}</p>}
    </article>
  );
};

export const StoreCallout = ({ where }) => (
  <aside style={{ margin: '48px 0 0', padding: '18px 22px', borderRadius: '8px', background: '#f5f5f5', fontSize: '14px', lineHeight: 1.6, color: '#333' }}>
    {STORE_CALLOUT.lead(where)}{' '}
    <a
      href={STORE_CALLOUT.href}
      onClick={() => trackDumaStoreClick({ link: 'store_callout', where: dumaWhereTag(where), url: STORE_CALLOUT.href })}
      style={{ fontWeight: 600, color: '#000' }}
    >
      {STORE_CALLOUT.linkText}
    </a>
    {STORE_CALLOUT.tail}
  </aside>
);
