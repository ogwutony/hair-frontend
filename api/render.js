// api/render.js — returns the React app shell with real page text, title and
// meta tags already in the HTML, so search engines and ad crawlers see content
// without running JavaScript. React replaces the #root contents on load.
//
// vercel.json rewrites every non-file path here as /api/render?path=/<path>.
const {
  SITE, STORE_SITE, escapeHtml: esc, clip, readBuildFile, fetchDuma, itemId, isPublicId,
  publicPerspectives, authorName, itemDate,
} = require('./_lib/site');

// Title / description / headings / JSON-LD for /duma/:id, shared with the React
// page so the server HTML matches what the app renders. It's an ES module, so
// it's loaded with import() (the literal path lets Vercel bundle it).
let perspectiveSeoModule;
const loadPerspectiveSeo = () => (perspectiveSeoModule ||= import('../src/utils/perspectiveSeo.mjs'));

const DEFAULT_DESC = 'Shop multicultural hair care and skincare from The Majorities. Discover shampoos, conditioners, hair oil, facial care, and travel-size routine bundles.';

// Duma pages describe the Duma, not the store: the shell's site-wide JSON-LD (an OnlineStore
// selling hair care) is swapped for this graph, and fallbacks use DUMA_DESC.
const DUMA_DESC = 'Nightlife, bar, restaurant, and activity reviews across Dallas, Austin, Fort Worth, and Addison — cover charges, dress codes, music, and local vibes.';
const DUMA_SITE_JSONLD = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://themajorities.com/#organization',
      name: 'The Majorities',
      url: 'https://themajorities.com',
      logo: 'https://themajorities.com/logo512.png',
      sameAs: ['https://www.instagram.com/themajorities123/', 'https://www.tiktok.com/@themajoritiesofficial'],
      description: 'The Majorities publishes The Duma, first-hand community reviews of nightlife, bars, restaurants and activities in Dallas, Austin and Fort Worth.',
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE}/duma#website`,
      name: 'The Duma',
      url: `${SITE}/duma`,
      description: DUMA_DESC,
      inLanguage: 'en-US',
      publisher: { '@id': 'https://themajorities.com/#organization' },
    },
  ],
}).replace(/</g, '\\u003c');

// Only the production host may be indexed. Staging and preview deployments of this app
// (e.g. *.vercel.app) answer with X-Robots-Tag: noindex, nofollow, so they can't compete with it
// in search. robots.txt must keep allowing them to be crawled, or Google never sees the header.
const PRODUCTION_HOST = new URL(SITE).host;
const isProductionHost = (host) => String(host || '').split(':')[0].toLowerCase() === PRODUCTION_HOST;

// Members-only or utility screens: served normally, but kept out of search
const NOINDEX = [/^\/login$/, /^\/signup$/, /^\/forgot-password$/, /^\/reset-password\//, /^\/profile$/, /^\/messages$/, /^\/culture$/,
  /^\/orders$/, /^\/admin(\/|$)/, /^\/auth\//, /^\/oauth\//, /^\/model$/, /^\/wholesale$/];

// Visible star rating (1–5) for a rated post; '' when unrated
const starsHtml = (rating, size = 14) => (rating
  ? `<span style="display:inline-flex;align-items:center;gap:6px"><span role="img" aria-label="Rated ${rating} out of 5" style="font-size:${size}px;letter-spacing:1px">${
    [1, 2, 3, 4, 5].map(n => `<span aria-hidden="true" style="color:${n <= rating ? '#f5a623' : '#d0d0d0'}">★</span>`).join('')
  }</span><span aria-hidden="true" style="font-size:${Math.max(11, size - 2)}px;font-weight:600;color:#555">${rating}/5</span></span>`
  : '');

const wrap = (inner) => `<div style="max-width:1100px;margin:0 auto;padding:40px 20px;font-family:Inter,-apple-system,sans-serif;color:#222;line-height:1.6">${inner}</div>`;

// One post in the grid, like the React ReviewCard: photo, the venue name as an <h3> link to
// the review, then "Neighborhood · ★ 5.0" (and a short excerpt on hub pages).
function gridCardHtml(item, seoLib, { excerpt = 0 } = {}) {
  const { normalizeRating, perspectivePath, parseVenueLocation, shortPlace, cardImage } = seoLib;
  const href = perspectivePath(item);
  const place = parseVenueLocation(item.location);
  const heading = place && place.venue ? place.venue : clip(item.prompt || 'A perspective from The Majorities', 60);
  const where = shortPlace(place);
  const rating = normalizeRating(item.rating);
  const img = cardImage(item, 720);
  const meta = [where ? esc(where) : '', rating ? `<span aria-label="Rated ${rating} out of 5">★ ${rating.toFixed(1)}</span>` : ''].filter(Boolean).join(' · ');
  return `<article style="min-width:0">
<a href="${esc(href)}" tabindex="-1" aria-hidden="true" style="display:block;aspect-ratio:4/5;border-radius:8px;overflow:hidden;background:#f5f5f5">${img ? `<img src="${esc(img.src)}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;object-position:${esc(img.position)};display:block">` : ''}</a>
<h3 style="margin:12px 0 2px;font-size:15px;font-weight:500"><a href="${esc(href)}" style="color:#000;text-decoration:none">${esc(heading)}</a></h3>
${meta ? `<p style="margin:0;font-size:13px;color:#666">${meta}</p>` : ''}${excerpt ? `<p style="margin:6px 0 0;font-size:13px;line-height:1.5;color:#555">${esc(clip(item.response || item.reason || item.desc, excerpt))}</p>` : ''}
</article>`;
}
const gridHtml = (cards) => `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:40px 24px">${cards.join('')}</div>`;

// Quiet 3-column directory of the hub pages (Neighborhoods · Cities · Vibes), above the footer
function directoryHtml(hubs, { exclude } = {}) {
  const cols = [['area', 'Neighborhoods'], ['city', 'Cities'], ['topic', 'Vibes']]
    .map(([kind, label]) => [label, hubs.filter(h => h.kind === kind && h.slug !== exclude)])
    .filter(([, list]) => list.length);
  if (!cols.length) return '';
  return `<nav aria-label="Browse the Duma" style="border-top:1px solid #eee;padding-top:32px;margin-top:56px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px">${cols.map(([label, list]) =>
    `<div><h2 style="font-size:14px;margin:0 0 10px">${label}</h2><ul style="list-style:none;margin:0;padding:0">${list.map(h => `<li><a href="${esc(h.path)}" style="color:#666;text-decoration:none;font-size:14px;line-height:2.1">${esc(h.short || h.name)}</a></li>`).join('')}</ul></div>`).join('')}</nav>`;
}

// Hub page guide, like the React HubGuide: ranked "Top picks" and an "At a glance" table
function hubGuideHtml(guide, place) {
  if (!guide.picks.length) return '';
  const picks = guide.picks.map((p, idx) => `<li style="padding:16px 0;${idx ? 'border-top:1px solid #eee' : ''}">
<h3 style="font-size:18px;margin:0 0 4px"><a href="${esc(p.href)}" style="color:#000;text-decoration:none">${idx + 1}. ${esc(p.venue)}</a></h3>
${p.where || p.rating ? `<p style="margin:0 0 6px;font-size:13px;color:#666">${esc([p.where, p.rating ? `★ ${p.rating.toFixed(1)}` : ''].filter(Boolean).join(' · '))}</p>` : ''}${p.verdict ? `<p style="margin:0 0 6px;font-size:16px;line-height:1.6">${esc(p.verdict)}</p>` : ''}${p.facts.length ? `<p style="margin:0 0 6px;font-size:14px;color:#444">${esc(p.facts.join(' · '))}</p>` : ''}
<a href="${esc(p.href)}" aria-label="Read the full review of ${esc(p.venue)}" style="font-size:14px">Read the full review</a></li>`).join('');
  const cell = 'padding:8px;border-bottom:1px solid #eee';
  const glance = guide.glance.length
    ? `<section aria-labelledby="at-a-glance" style="margin-top:24px;max-width:760px;overflow-x:auto"><h2 id="at-a-glance" style="font-size:20px;margin:0 0 12px">At a glance</h2><table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr>${['Spot', 'Best night', 'Cover', 'Dress code'].map(h => `<th scope="col" style="text-align:left;padding:8px;border-bottom:2px solid #ddd">${h}</th>`).join('')}</tr></thead><tbody>${guide.glance.map(p => `<tr><th scope="row" style="text-align:left;${cell};font-weight:600"><a href="${esc(p.href)}" style="color:#000">${esc(p.venue)}</a></th>${['bestNight', 'cover', 'dressCode'].map(k => `<td style="${cell}">${esc(p.glance[k] || '—')}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`
    : '';
  return `<section aria-labelledby="top-picks" style="margin-top:32px;max-width:760px"><h2 id="top-picks" style="font-size:24px;margin:0 0 16px">Top picks${place ? ` in ${esc(place)}` : ''}</h2><ol style="list-style:none;margin:0;padding:0">${picks}</ol></section>${glance}`;
}

function storeCalloutHtml(seoLib, where) {
  const c = seoLib.STORE_CALLOUT;
  return `<aside style="margin:48px 0 0;padding:18px 22px;border-radius:8px;background:#f5f5f5;font-size:14px;color:#333"><p style="margin:0">${esc(c.lead(where))} <a href="${esc(c.href)}" style="font-weight:600;color:#000">${esc(c.linkText)}</a>${esc(c.tail)}</p></aside>`;
}

async function dumaPage({ perspectivesOnly }) {
  const items = await fetchDuma();
  const seoLib = await loadPerspectiveSeo();
  const { isThinPerspective, perspectivePath, dumaHubs, isNightlifePost, cardImage, normalizeRating } = seoLib;
  const all = publicPerspectives(items);
  // /duma is nightlife, bars and restaurants only; /perspectives still lists every post
  const feed = perspectivesOnly ? all : all.filter(isNightlifePost);
  const perspectives = feed.slice(0, 60);
  const hubs = dumaHubs(all);
  // Only pages that are indexable go into the ItemList
  const listed = perspectives.filter(p => !isThinPerspective(p));
  const itemList = listed.length ? { '@context': 'https://schema.org', '@type': 'ItemList', name: perspectivesOnly ? 'Perspectives' : 'Dallas Nightlife, Bars, Restaurants & Activities', itemListElement: listed.slice(0, 30).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${perspectivePath(p)}`, name: clip(p.prompt || 'A perspective from The Majorities', 100) })) } : null;
  let body = `<section style="margin:0 0 56px">
<div><p style="margin:0 0 14px;font-size:12px;text-transform:uppercase;letter-spacing:.2em;color:#333">${perspectivesOnly ? 'Perspectives' : 'The Duma'}</p>
<h1 style="margin:0 0 28px;font-size:44px;line-height:1.08;font-weight:700;letter-spacing:-.02em;color:#000">${perspectivesOnly ? 'Perspectives from the community.' : 'Nightlife, Bar, Restaurant, and Activities'}</h1>
<a href="/login" style="display:inline-block;background:#000;color:#fff;border-radius:999px;padding:14px 28px;font-weight:600;text-decoration:none">Create a review</a></div>
</section>`;
  body += perspectives.length
    // data-server-feed: DumaPage.jsx keeps this grid on screen until the live feed loads
    ? `<section><h2 style="font-size:22px;font-weight:600;letter-spacing:-.02em;margin:0 0 20px">Explore the spots</h2><div data-server-feed>${gridHtml(perspectives.map(i => gridCardHtml(i, seoLib)))}</div></section>`
    : '<p>Reviews from our community are loading. <a href="/about">Learn about The Majorities</a>.</p>';
  if (!perspectivesOnly) body += storeCalloutHtml(seoLib, 'Dallas');
  body += directoryHtml(hubs);
  return {
    title: perspectivesOnly ? 'Perspectives | The Majorities' : 'The Duma | Dallas Nightlife, Bars, Restaurants & Activities',
    description: perspectivesOnly
      ? 'Read perspectives on beauty, culture and identity shared by The Majorities community.'
      : 'Nightlife, bar, restaurant, and activity reviews across Dallas, Austin, Fort Worth, and Addison — cover charges, dress codes, music, and local vibes.',
    // /perspectives lists the same posts as /duma, so it names /duma as the original
    canonical: '/duma',
    duma: true,
    html: wrap(body).replace('max-width:1100px;margin:0 auto;padding:40px 20px', 'max-width:1100px;margin:0 auto;padding:48px 20px'),
    extraHead: itemList ? `<script data-rh="true" type="application/ld+json">${JSON.stringify(itemList).replace(/</g, '\\u003c')}</script>` : undefined,
    ...(items ? { ttl: 300 } : { status: 503, noCache: true }),
  };
}

// /duma/deep-ellum, /duma/addison, /duma/country-bars-and-dance-halls …
async function hubPage(slug) {
  const items = await fetchDuma();
  if (!items) return { status: 503, noCache: true, duma: true, title: 'The Duma | The Majorities', description: DUMA_DESC, canonical: `/duma/${slug}`, html: wrap('<p>Loading reviews…</p><p><a href="/duma">Browse the Duma</a></p>') };
  const seoLib = await loadPerspectiveSeo();
  const hubs = seoLib.dumaHubs(publicPerspectives(items));
  const hub = hubs.find(h => h.slug === slug);
  if (!hub) return null;
  const where = hub.kind === 'topic' ? hub.where.split(/,| &/)[0] : hub.kind === 'area' ? hub.name : hub.city;
  const body = `<p style="font-size:13px"><a href="/duma">The Duma</a> › ${esc(hub.where || hub.name)}</p>
<h1 style="font-size:28px;line-height:1.3;margin-bottom:6px">${esc(hub.heading)}</h1>${hub.editorial ? `<p style="font-size:18px;max-width:720px;margin:0 0 8px">${esc(hub.editorial)}</p>` : ''}<p style="color:#555;max-width:720px">${esc(hub.intro)}</p>
${hubGuideHtml(seoLib.hubGuide(hub), hub.kind === 'topic' ? '' : where)}
<h2 style="font-size:20px;margin:40px 0 0">All ${hub.items.length} reviews</h2>
<section style="margin-top:20px">${gridHtml(hub.items.map(i => gridCardHtml(i, seoLib, { excerpt: 160 })))}</section>
${storeCalloutHtml(seoLib, where)}
${directoryHtml(hubs, { exclude: hub.slug })}`;
  return {
    ...(hub.indexable ? {} : { noindex: true }),
    title: hub.title, description: hub.description, canonical: hub.path, duma: true,
    html: wrap(body),
    extraHead: `<script data-rh="true" type="application/ld+json">${seoLib.hubJsonLd(hub)}</script>`, ttl: 300,
  };
}

// Old or shortened /duma addresses (dumaRedirect in perspectiveSeo.mjs) → one 301, or null
async function aliasPage(path) {
  const items = await fetchDuma();
  if (!items) return { status: 503, noCache: true, duma: true, title: 'The Duma | The Majorities', description: DUMA_DESC, html: wrap('<p>Loading reviews…</p><p><a href="/duma">Browse the Duma</a></p>') };
  const { dumaRedirect } = await loadPerspectiveSeo();
  const to = dumaRedirect(path, publicPerspectives(items));
  return to ? { redirect: to } : null;
}

async function perspectivePage(id, requestedPath) {
  const items = await fetchDuma();
  // Backend unreachable (e.g. Render cold start): answer 503 + no-store so Google retries later
  // instead of indexing and caching a placeholder page.
  if (!items) return { status: 503, noCache: true, duma: true, title: 'Perspective | The Majorities', description: DUMA_DESC, canonical: `/duma/${id}`, html: wrap('<p>Loading perspective…</p><p><a href="/duma">Browse the Duma</a></p>') };
  const item = publicPerspectives(items).find(i => itemId(i) === id);
  if (!item) {
    const replacement = await aliasPage(requestedPath);
    if (replacement) return replacement;
  }
  if (!item) return { status: 404, noindex: true, title: 'Perspective not found | The Majorities', description: DEFAULT_DESC, html: wrap('<h1>This perspective isn’t available</h1><p><a href="/duma">Browse the Duma</a></p>'), ttl: 60 };
  const seoLib = await loadPerspectiveSeo();
  const { perspectiveSeo, relatedPerspectives, dumaHubs, hubsForPost, postBreadcrumbJsonLd } = seoLib;
  const seo = perspectiveSeo(item, id, publicPerspectives(items));
  // Old /duma/<id> links and outdated slugs → one permanent URL
  if (requestedPath !== seo.path) return { redirect: seo.path };
  const related = relatedPerspectives(publicPerspectives(items), item, id, 4);
  const postHubs = hubsForPost(dumaHubs(publicPerspectives(items)), id);
  const mainHub = postHubs.find(h => h.kind === 'area') || postHubs.find(h => h.kind === 'city') || null;
  const hubLinks = postHubs.length
    ? `<p style="margin:24px 0 0;font-size:15px"><strong>More like this:</strong> ${postHubs.map(h => `<a href="${esc(h.path)}" style="margin-right:12px">${esc(h.heading)}</a>`).join('')}</p>`
    : '';
  const relatedHtml = related.length
    ? `<section aria-labelledby="more-places" style="margin-top:36px;border-top:1px solid #eee;padding-top:20px"><h2 id="more-places" style="font-size:20px">More Places to Check Out</h2><ul style="padding-left:20px">${related.map(r => `<li style="margin-bottom:6px"><a href="${esc(r.href)}">${esc(r.label)}</a></li>`).join('')}</ul></section>`
    : '';
  const created = item.createdAt ? new Date(item.createdAt) : itemDate(item);
  const hasDate = created && !Number.isNaN(created.getTime());
  // The community prompt is context, not a heading; the page's H2s are "Before you go" and the FAQ
  const subtitle = seo.subtitle ? `<p style="font-size:16px;line-height:1.4;color:#555;margin:0 0 10px">${esc(seo.subtitle)}</p>` : '';
  const beforeYouGo = seo.practical.length
    ? `<section aria-labelledby="before-you-go" style="margin:0 0 24px;padding:18px 20px;border:1px solid #e5e5e5;border-radius:12px;background:#fafafa"><h2 id="before-you-go" style="font-size:18px;margin:0 0 12px">Before you go</h2><dl style="display:grid;grid-template-columns:minmax(110px,max-content) 1fr;gap:8px 16px;margin:0;font-size:15px;line-height:1.5">${seo.practical.map(r => `<div style="display:contents"><dt style="font-weight:600;color:#555">${esc(r.label)}</dt><dd style="margin:0;color:#111">${esc(r.value)}</dd></div>`).join('')}</dl></section>`
    : '';
  const faqHtml = seo.faq.length
    ? `<section aria-labelledby="faq" style="margin:32px 0 0"><h2 id="faq" style="font-size:20px;margin:0 0 12px">Questions people ask</h2>${seo.faq.map(f => `<div style="margin:0 0 14px"><h3 style="font-size:16px;margin:0 0 4px">${esc(f.q)}</h3><p style="margin:0;font-size:15px;line-height:1.6;color:#333">${esc(f.a)}</p></div>`).join('')}</section>`
    : '';
  const crumbs = `<p style="font-size:13px"><a href="/duma">The Duma</a>${mainHub ? ` › <a href="${esc(mainHub.path)}">${esc(mainHub.where || mainHub.name)}</a>` : ''}</p>`;
  const body = `${crumbs}
<article><h1 style="font-size:28px;line-height:1.3">${esc(seo.heading)}</h1>${subtitle}${seo.rating ? `<p style="margin:0 0 12px">${starsHtml(seo.rating, 18)}</p>` : ''}
<p style="color:#888;font-size:13px">By ${esc(authorName(item))}${hasDate ? ` · <time datetime="${created.toISOString()}">${created.toISOString().slice(0, 10)}</time>` : ''}${item.location ? ` · ${esc(item.location)}` : ''}</p>
${beforeYouGo}<div style="font-size:17px;line-height:1.75;white-space:pre-wrap">${esc(seo.text)}</div>${faqHtml}</article>
${hubLinks}${seo.place ? storeCalloutHtml(seoLib, mainHub && mainHub.kind === 'area' ? mainHub.name : seo.place.city) : ''}
<p><a href="/signup">Join The Majorities</a> to vote on reviews and share your own.</p>${relatedHtml}${directoryHtml(dumaHubs(publicPerspectives(items)))}`;
  return {
    // Thin pages stay reachable but are kept out of search (see MIN_INDEX_WORDS)
    ...(seo.thin ? { noindex: true } : {}),
    title: seo.title, description: seo.description || DUMA_DESC, canonical: seo.path, duma: true,
    ogType: 'article', html: wrap(body).replace('max-width:1100px', 'max-width:760px'),
    // data-rh lets react-helmet-async take this tag over on load instead of adding a duplicate
    extraHead: `<script data-rh="true" type="application/ld+json">${seo.jsonLd}</script>\n<script data-rh="true" type="application/ld+json">${postBreadcrumbJsonLd(seo, mainHub)}</script>`, ttl: 300,
  };
}

async function staticPage(route, host) {
  const manifest = JSON.parse((await readBuildFile('_prerender/manifest.json', host)) || '{}');
  const file = manifest[route];
  if (!file) return null;
  const raw = await readBuildFile(`_prerender/${file}.json`, host);
  if (!raw) return null;
  const page = JSON.parse(raw);
  const canonical = route === '/termsofservice' ? '/TermsofService' : route;
  return { title: page.title, description: page.description, canonical, html: page.html, ttl: 3600 };
}

const FALLBACK_TITLES = {
  '/': 'The Majorities | Multicultural Hair Care & Skincare',
  '/about': 'About | The Majorities', '/contact': 'Contact Us | The Majorities', '/privacy': 'Privacy Policy | The Majorities', '/guidelines': 'Community Guidelines | The Majorities',
  '/termsofservice': 'Terms of Service | The Majorities', '/returns': 'Return Policy | The Majorities',
  '/recommend': 'Recommend a Product | The Majorities', '/partner': 'Partner With Us | The Majorities',
};

const DUMA_NOT_FOUND = { status: 404, noindex: true, title: 'Page not found | The Majorities', html: wrap('<h1>This page isn’t available</h1><p><a href="/duma">Browse the Duma</a></p>'), ttl: 300 };

function applyHead(shell, page) {
  let html = shell;
  const setMeta = (attr, key, value) => {
    if (value == null) return;
    const re = new RegExp(`(<meta[^>]*${attr}="${key}"[^>]*content=")[^"]*(")`, 'i');
    // Replacements are functions so "$20 cover" in the text isn't read as a $2 back-reference
    html = re.test(html) ? html.replace(re, (_, open, close) => `${open}${esc(value)}${close}`) : html.replace('</head>', () => `<meta ${attr}="${key}" content="${esc(value)}" />\n</head>`);
  };
  if (page.title) html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${esc(page.title)}</title>`);
  setMeta('name', 'description', page.description);
  setMeta('property', 'og:title', page.title);
  setMeta('property', 'og:description', page.description);
  setMeta('name', 'twitter:title', page.title);
  setMeta('name', 'twitter:description', page.description);
  if (page.ogType) setMeta('property', 'og:type', page.ogType);
  if (page.canonical) {
    // The home page keeps the store's canonical (see LandingPage); every other page canonicalizes to the app host
    const url = page.canonical === '/' ? `${STORE_SITE}/` : `${SITE}${page.canonical}`;
    html = html.replace(/<link\b(?=[^>]*\brel="canonical")[^>]*>/i, () => `<link data-rh="true" rel="canonical" href="${esc(url)}" />`);
    setMeta('property', 'og:url', url);
  }
  if (page.noindex) {
    html = html.replace(/<link\b(?=[^>]*\brel="canonical")[^>]*>\s*/i, '');
    html = html.replace('</head>', '<meta name="robots" content="noindex" />\n</head>');
  }
  if (page.duma) {
    html = html.replace(/<script type="application\/ld\+json">(?:(?!<\/script>)[\s\S])*?"OnlineStore"[\s\S]*?<\/script>/i,
      () => `<script type="application/ld+json">${DUMA_SITE_JSONLD}</script>`);
  }
  if (page.extraHead) html = html.replace('</head>', () => `${page.extraHead}\n</head>`);
  if (page.html) html = html.replace(/<div id="root">\s*<\/div>/i, () => `<div id="root">${page.html}</div>`);
  return html;
}

// Query parameters carried over a redirect: working ones (?view=Affiliates), never tracking tags
const TRACKING_PARAM = /^(utm_\w+|gclid|gbraid|wbraid|dclid|fbclid|ttclid|msclkid|igshid|igsh|srsltid|_gl|_ga)$/i;
const keptQuery = (params) => {
  const kept = [...params].filter(([k]) => k !== 'path' && !TRACKING_PARAM.test(k));
  return kept.length ? `?${new URLSearchParams(kept)}` : '';
};

module.exports = async (req, res) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  let requested = '/';
  let query = '';
  try {
    const params = new URL(req.url, 'http://x').searchParams;
    requested = decodeURIComponent(params.get('path') || '/');
    query = keptQuery(params);
  } catch { /* keep "/" */ }
  requested = `/${requested.replace(/^\/+/, '')}`; // as typed: may have capitals or a trailing slash
  const route = requested.replace(/\/+$/, '') || '/';
  const key = route.toLowerCase();

  const shell = await readBuildFile('app-shell.html', host);
  if (!shell) { res.statusCode = 500; res.end('App shell missing'); return; }

  let page;
  try {
    if (NOINDEX.some(re => re.test(key))) page = { noindex: true, ttl: 3600 };
    else if (key === '/duma' || key === '/legislature') page = await dumaPage({ perspectivesOnly: false });
    else if (key === '/perspectives') page = await dumaPage({ perspectivesOnly: true });
    else if (/^\/duma\/[^/]+$/.test(key)) {
      // /duma/<slug>-<id> is a post (a bare /duma/<id> redirects to its slug); anything else is a hub
      const { idFromParam } = await loadPerspectiveSeo();
      const id = idFromParam(key.split('/')[2]);
      if (id && isPublicId(id)) page = await perspectivePage(id, requested);
      else page = (await hubPage(key.split('/')[2])) || (await aliasPage(key)) || DUMA_NOT_FOUND;
    } else if (key.startsWith('/duma/')) {
      page = (await aliasPage(key)) || DUMA_NOT_FOUND;
    } else {
      page = await staticPage(key, host);
      if (page && !page.title) page.title = FALLBACK_TITLES[key];
      if (!page && FALLBACK_TITLES[key]) page = { title: FALLBACK_TITLES[key], description: DEFAULT_DESC, canonical: key === '/termsofservice' ? '/TermsofService' : key, ttl: 300 };
      if (!page) page = { status: 404, noindex: true, title: 'Page not found | The Majorities', ttl: 300 };
    }
    // One URL per page: capitals, a trailing slash or an old name (/legislature) → 301 to the
    // canonical path. /perspectives is a page of its own that names /duma as the original.
    if (page.canonical && !page.status && key !== '/perspectives' && requested !== page.canonical) page = { redirect: page.canonical };
  } catch (err) {
    console.error('[prerender] failed for', route, err);
    page = { ttl: 30 }; // plain shell — the React app still works
  }

  if (page.redirect) {
    res.statusCode = 301;
    res.setHeader('Location', page.redirect + query);
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    res.end();
    return;
  }

  res.statusCode = page.status || 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', page.noCache ? 'no-store' : `public, max-age=0, s-maxage=${page.ttl || 300}, stale-while-revalidate=86400`);
  if (page.status === 503) res.setHeader('Retry-After', '120');
  if (!isProductionHost(host)) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  else if (page.noindex) res.setHeader('X-Robots-Tag', 'noindex');
  res.end(applyHead(shell, page));
};

module.exports.applyHead = applyHead; // for tests
module.exports.isProductionHost = isProductionHost;
