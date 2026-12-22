// src/pages/DumaHubPage.jsx
// Neighborhood, city and topic pages: /duma/deep-ellum, /duma/addison,
// /duma/country-bars-and-dance-halls … Built from the posts by dumaHubs() in
// perspectiveSeo.mjs, the same function api/render.js uses for the server HTML.
import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { DumaDirectory, HubGuide, ReviewCard, StoreCallout } from '../components/DumaSeoLinks';
import { hubGuide, hubJsonLd } from '../utils/perspectiveSeo.mjs';

const SITE = 'https://community.themajorities.com';

export const DumaHubPage = ({ hub, hubs }) => {
  const canonical = `${SITE}${hub.path}`;
  const where = hub.kind === 'topic' ? hub.where.split(/,| &/)[0] : hub.kind === 'area' ? hub.name : hub.city;
  const guide = hubGuide(hub);
  return (
    <div style={{ padding: '48px 20px', maxWidth: '1100px', margin: '0 auto' }}>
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
      <h1 style={{ fontSize: '36px', lineHeight: 1.15, fontWeight: 600, letterSpacing: '-0.02em', margin: '14px 0 10px' }}>{hub.heading}</h1>
      {hub.editorial && <p style={{ color: '#222', fontSize: '18px', lineHeight: 1.6, maxWidth: '720px', margin: '0 0 8px' }}>{hub.editorial}</p>}
      <p style={{ color: '#555', fontSize: '16px', lineHeight: 1.6, maxWidth: '720px' }}>{hub.intro}</p>
      <HubGuide guide={guide} place={hub.kind === 'topic' ? '' : where} />
      <h2 style={{ fontSize: '20px', margin: '40px 0 0' }}>All {hub.items.length} reviews</h2>
      <div className="duma-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '36px 24px', marginTop: '20px' }}>
        {hub.items.map(item => <ReviewCard key={item._id || item.id} item={item} excerpt={160} />)}
      </div>
      <StoreCallout where={where} />
      <DumaDirectory hubs={hubs} exclude={hub.slug} />
    </div>
  );
};
