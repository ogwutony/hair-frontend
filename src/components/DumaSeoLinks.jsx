// src/components/DumaSeoLinks.jsx
// Internal links shared by the Duma pages: neighborhood / city / topic hub links and
// the small callout to the store. api/render.js prints the same links in the
// server HTML, so crawlers and visitors see one set of links.
import React from 'react';
import { Link } from 'react-router-dom';
import { STORE_CALLOUT } from '../utils/perspectiveSeo.mjs';

// Public Culture posts only — same rules as api/_lib/site.js
export const isPublicPerspective = (i) => /^[a-f0-9]{24}$/i.test(String(i._id || i.id || ''))
  && !(i.hidden || i.isHidden || i.removed || ['hidden', 'removed', 'rejected'].includes(String(i.status || '').toLowerCase()))
  && (i.section === 'Cultural' || i.category === 'Culture' || i.type === 'Culture' || i.type === 'Video');

const GROUPS = [['area', 'Browse by neighborhood'], ['city', 'Browse by city'], ['topic', 'Browse by vibe']];
const shortHeading = (hub) => (hub.kind === 'topic' ? hub.heading : hub.heading.replace(/ (Nightlife, )?Bars, Clubs & Restaurants| Nightlife, Bars & Restaurants/, ''));

export const HubLinks = ({ hubs, exclude, style }) => {
  const groups = GROUPS
    .map(([kind, label]) => [label, (hubs || []).filter(h => h.kind === kind && h.slug !== exclude)])
    .filter(([, list]) => list.length);
  if (!groups.length) return null;
  return (
    <div style={style}>
      {groups.map(([label, list]) => (
        <nav key={label} aria-label={label} style={{ marginBottom: '12px' }}>
          <h2 style={{ fontSize: '14px', margin: '0 0 6px', color: '#333' }}>{label}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {list.map(h => (
              <Link key={h.slug} to={h.path} style={{ fontSize: '13px', color: '#1f4f99', border: '1px solid #dbe4f3', borderRadius: '999px', padding: '4px 12px', textDecoration: 'none', background: '#fff' }}>
                {shortHeading(h)}
              </Link>
            ))}
          </div>
        </nav>
      ))}
    </div>
  );
};

export const StoreCallout = ({ where }) => (
  <aside style={{ margin: '28px 0', padding: '16px 20px', borderRadius: '16px', background: '#f4f8f6', border: '1px solid #dfeae4', fontSize: '15px', lineHeight: 1.6 }}>
    {STORE_CALLOUT.lead(where)}{' '}
    <a href={STORE_CALLOUT.href} style={{ fontWeight: 600, color: '#1f5a46' }}>{STORE_CALLOUT.linkText}</a>
    {STORE_CALLOUT.tail}
  </aside>
);
