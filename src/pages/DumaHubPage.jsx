// src/pages/DumaHubPage.jsx
// Neighborhood, city and topic pages: /duma/deep-ellum, /duma/addison,
// /duma/country-bars-and-dance-halls … Built from the posts by dumaHubs() in
// perspectiveSeo.mjs, the same function api/render.js uses for the server HTML.
import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { StarRatingDisplay } from '../components/StarRating';
import { HubLinks, StoreCallout } from '../components/DumaSeoLinks';
import { clip, hubJsonLd, parseVenueLocation, perspectiveLinkText, perspectivePath, placeLabel } from '../utils/perspectiveSeo.mjs';

const SITE = 'https://community.themajorities.com';

export const DumaHubPage = ({ hub, hubs }) => {
  const canonical = `${SITE}${hub.path}`;
  const where = hub.kind === 'topic' ? hub.where.split(/,| &/)[0] : hub.kind === 'area' ? hub.name : hub.city;
  return (
    <div style={{ padding: '40px 20px', maxWidth: '860px', margin: '0 auto' }}>
      <Helmet>
        <title>{hub.title}</title>
        <meta name="description" content={hub.description} />
        {hub.indexable ? <link rel="canonical" href={canonical} /> : <meta name="robots" content="noindex" />}
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={hub.title} />
        <meta property="og:description" content={hub.description} />
        <meta name="twitter:title" content={hub.title} />
        <meta name="twitter:description" content={hub.description} />
        <script type="application/ld+json">{hubJsonLd(hub)}</script>
      </Helmet>
      <p style={{ fontSize: '13px', marginTop: 0 }}><Link to="/duma" style={{ color: '#1f4f99' }}>The Duma</Link> › {hub.where || hub.name}</p>
      <h1 style={{ fontSize: '28px', lineHeight: 1.3, margin: '14px 0 8px' }}>{hub.heading}</h1>
      <p style={{ color: '#555', fontSize: '16px', lineHeight: 1.6 }}>{hub.intro}</p>
      <section>
        {hub.items.map((item) => {
          const place = parseVenueLocation(item.location);
          const href = perspectivePath(item);
          const label = placeLabel(place);
          return (
            <article key={item._id || item.id} style={{ border: '1px solid #eee', borderRadius: '24px', padding: '24px', marginBottom: '18px' }}>
              <h3 style={{ margin: '0 0 6px' }}><Link to={href} style={{ color: '#222' }}>{place.venue}{label ? ` — ${label}` : ''}</Link></h3>
              <StarRatingDisplay rating={item.rating} style={{ margin: '0 0 8px' }} />
              {item.prompt && <p style={{ margin: '0 0 8px', color: '#555', fontStyle: 'italic', fontSize: '14px' }}>{item.prompt}</p>}
              <p style={{ margin: '0 0 8px', fontSize: '15px', lineHeight: 1.6 }}>{clip(item.response || item.reason || item.desc, 320)}</p>
              <Link to={href} style={{ fontSize: '13px', fontWeight: 600, color: '#1f4f99' }}>{perspectiveLinkText(item)}</Link>
            </article>
          );
        })}
      </section>
      <StoreCallout where={where} />
      <HubLinks hubs={hubs} exclude={hub.slug} style={{ marginTop: '28px', borderTop: '1px solid #eee', paddingTop: '18px' }} />
    </div>
  );
};
