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

function perspectiveCard(item, normalizeRating) {
  const stars = starsHtml(normalizeRating(item.rating), 13);
  const id = itemId(item);
  const d = itemDate(item);
  return `<article style="border:1px solid #eee;border-radius:24px;padding:24px;margin-bottom:20px">
<h3 style="margin:0 0 6px;color:#555"><a href="/duma/${esc(id)}" style="color:inherit">${esc(item.prompt || 'A perspective from The Majorities')}</a></h3>
<p style="margin:0 0 8px;font-size:13px;color:#888">By ${esc(authorName(item))}${d ? ` · <time datetime="${d.toISOString()}">${d.toISOString().slice(0, 10)}</time>` : ''}${item.location ? ` · ${esc(item.location)}` : ''}</p>
${stars ? `<p style="margin:0 0 8px">${stars}</p>` : ''}<p style="margin:0">${esc(clip(item.response || item.reason || item.desc, 600))}</p>
</article>`;
}

async function dumaPage({ perspectivesOnly }) {
  const items = await fetchDuma();
  const perspectives = publicPerspectives(items).slice(0, 60);
  const { normalizeRating, isThinPerspective } = await loadPerspectiveSeo();
  // Only pages that are indexable go into the ItemList
  const listed = perspectives.filter(p => !isThinPerspective(p));
  const itemList = listed.length ? { '@context': 'https://schema.org', '@type': 'ItemList', name: perspectivesOnly ? 'Perspectives' : 'The Duma', itemListElement: listed.slice(0, 30).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/duma/${itemId(p)}`, name: clip(p.prompt || 'A perspective from The Majorities', 100) })) } : null;
  // Economics (recommendations, partners, influencers, marketplace) is members-only, so only Culture is pre-rendered
  const recs = [];
  const heading = perspectivesOnly ? 'Perspectives' : "The Majorities' Duma";
  const intro = perspectivesOnly
    ? 'Perspectives on beauty, culture and identity from The Majorities community.'
    : 'Community recommendations, partnerships, and cultural contributions — vote to shape The Majorities.';
  let body = `<h1 style="font-size:1.5em;margin-bottom:6px">${heading}</h1><p style="color:#666">${intro}</p>`;
  body += perspectives.length
    ? `<section><h2 style="font-size:1.2em">Latest perspectives</h2>${perspectives.map(i => perspectiveCard(i, normalizeRating)).join('')}</section>`
    : '<p>Perspectives from our community are loading. <a href="/about">Learn about The Majorities</a>.</p>';
  if (recs.length) {
    body += `<section><h2 style="font-size:1.2em">Community product recommendations</h2><ul>${recs.map(r =>
      `<li><strong>${esc(r.name || r.product || 'Recommendation')}</strong>${r.company ? ` by ${esc(r.company)}` : ''}${r.reason ? ` — ${esc(clip(r.reason, 240))}` : ''}</li>`).join('')}</ul></section>`;
  }
  body += '<p><a href="/signup">Join The Majorities</a> to vote, share your perspective, and message members.</p>';
  return {
    title: perspectivesOnly ? 'Perspectives | The Majorities' : 'The Duma | The Majorities',
    description: perspectivesOnly
      ? 'Read perspectives on beauty, culture and identity shared by The Majorities community.'
      : 'The Majorities Duma — explore culture, recommendations, and perspectives from our community.',
    // /perspectives lists the same posts as /duma, so it names /duma as the original
    canonical: '/duma',
    html: wrap(body),
    extraHead: itemList ? `<script data-rh="true" type="application/ld+json">${JSON.stringify(itemList).replace(/</g, '\\u003c')}</script>` : undefined,
    ...(items ? { ttl: 300 } : { status: 503, noCache: true }),
  };
}

async function perspectivePage(id) {
  const items = await fetchDuma();
  // Backend unreachable (e.g. Render cold start): answer 503 + no-store so Google retries later
  // instead of indexing and caching a placeholder page.
  if (!items) return { status: 503, noCache: true, title: 'Perspective | The Majorities', description: DEFAULT_DESC, canonical: `/duma/${id}`, html: wrap('<p>Loading perspective…</p><p><a href="/duma">Browse the Duma</a></p>') };
  const item = publicPerspectives(items).find(i => itemId(i) === id);
  if (!item) return { status: 404, noindex: true, title: 'Perspective not found | The Majorities', description: DEFAULT_DESC, html: wrap('<h1>This perspective isn’t available</h1><p><a href="/duma">Browse the Duma</a></p>'), ttl: 60 };
  const { perspectiveSeo, relatedPerspectives } = await loadPerspectiveSeo();
  const seo = perspectiveSeo(item, id);
  const related = relatedPerspectives(publicPerspectives(items), item, id, 4);
  const relatedHtml = related.length
    ? `<section aria-labelledby="more-places" style="margin-top:36px;border-top:1px solid #eee;padding-top:20px"><h2 id="more-places" style="font-size:20px">More Places to Check Out</h2><ul style="padding-left:20px">${related.map(r => `<li style="margin-bottom:6px"><a href="${esc(r.href)}">${esc(r.label)}</a></li>`).join('')}</ul></section>`
    : '';
  const created = item.createdAt ? new Date(item.createdAt) : itemDate(item);
  const hasDate = created && !Number.isNaN(created.getTime());
  const subtitle = seo.subtitle ? `<h2 style="font-size:18px;line-height:1.4;color:#555;font-weight:500;margin:0 0 10px">${esc(seo.subtitle)}</h2>` : '';
  const body = `<p style="font-size:13px"><a href="/duma">← The Duma</a></p>
<article><h1 style="font-size:28px;line-height:1.3">${esc(seo.heading)}</h1>${subtitle}${seo.rating ? `<p style="margin:0 0 12px">${starsHtml(seo.rating, 18)}</p>` : ''}
<p style="color:#888;font-size:13px">By ${esc(authorName(item))}${hasDate ? ` · <time datetime="${created.toISOString()}">${created.toISOString().slice(0, 10)}</time>` : ''}${item.location ? ` · ${esc(item.location)}` : ''}</p>
<div style="font-size:17px;line-height:1.75;white-space:pre-wrap">${esc(seo.text)}</div></article>
<p><a href="/signup">Join The Majorities</a> to vote on perspectives and share your own.</p>${relatedHtml}`;
  return {
    // Thin pages stay reachable but are kept out of search (see MIN_INDEX_WORDS)
    ...(seo.thin ? { noindex: true } : {}),
    title: seo.title, description: seo.description || DEFAULT_DESC, canonical: `/duma/${id}`,
    ogType: 'article', html: wrap(body).replace('max-width:1100px', 'max-width:760px'),
    // data-rh lets react-helmet-async take this tag over on load instead of adding a duplicate
    extraHead: `<script data-rh="true" type="application/ld+json">${seo.jsonLd}</script>`, ttl: 300,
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

function applyHead(shell, page) {
  let html = shell;
  const setMeta = (attr, key, value) => {
    if (value == null) return;
    const re = new RegExp(`(<meta[^>]*${attr}="${key}"[^>]*content=")[^"]*(")`, 'i');
    html = re.test(html) ? html.replace(re, `$1${esc(value)}$2`) : html.replace('</head>', `<meta ${attr}="${key}" content="${esc(value)}" />\n</head>`);
  };
  if (page.title) html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(page.title)}</title>`);
  setMeta('name', 'description', page.description);
  setMeta('property', 'og:title', page.title);
  setMeta('property', 'og:description', page.description);
  setMeta('name', 'twitter:title', page.title);
  setMeta('name', 'twitter:description', page.description);
  if (page.ogType) setMeta('property', 'og:type', page.ogType);
  if (page.canonical) {
    // The home page keeps the store's canonical (see LandingPage); every other page canonicalizes to the app host
    const url = page.canonical === '/' ? `${STORE_SITE}/` : `${SITE}${page.canonical}`;
    html = html.replace(/<link\b(?=[^>]*\brel="canonical")[^>]*>/i, `<link data-rh="true" rel="canonical" href="${esc(url)}" />`);
    setMeta('property', 'og:url', url);
  }
  if (page.noindex) {
    html = html.replace(/<link\b(?=[^>]*\brel="canonical")[^>]*>\s*/i, '');
    html = html.replace('</head>', '<meta name="robots" content="noindex" />\n</head>');
  }
  if (page.extraHead) html = html.replace('</head>', `${page.extraHead}\n</head>`);
  if (page.html) html = html.replace(/<div id="root">\s*<\/div>/i, `<div id="root">${page.html}</div>`);
  return html;
}

module.exports = async (req, res) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  let route = '/';
  try {
    const q = new URL(req.url, 'http://x').searchParams.get('path');
    route = decodeURIComponent(q || '/');
  } catch { /* keep "/" */ }
  route = `/${route.replace(/^\/+/, '')}`.replace(/\/+$/, '') || '/';
  const key = route.toLowerCase();

  const shell = await readBuildFile('app-shell.html', host);
  if (!shell) { res.statusCode = 500; res.end('App shell missing'); return; }

  let page;
  try {
    if (NOINDEX.some(re => re.test(key))) page = { noindex: true, ttl: 3600 };
    else if (key === '/duma' || key === '/legislature') page = await dumaPage({ perspectivesOnly: false });
    else if (key === '/perspectives') page = await dumaPage({ perspectivesOnly: true });
    else if (/^\/duma\/[^/]+$/.test(key)) {
      const id = route.split('/')[2];
      page = isPublicId(id) ? await perspectivePage(id) : { status: 404, noindex: true, ttl: 300 };
    } else {
      page = await staticPage(key, host);
      if (page && !page.title) page.title = FALLBACK_TITLES[key];
      if (!page && FALLBACK_TITLES[key]) page = { title: FALLBACK_TITLES[key], description: DEFAULT_DESC, canonical: key === '/termsofservice' ? '/TermsofService' : key, ttl: 300 };
      if (!page) page = { status: 404, noindex: true, title: 'Page not found | The Majorities', ttl: 300 };
    }
  } catch (err) {
    console.error('[prerender] failed for', route, err);
    page = { ttl: 30 }; // plain shell — the React app still works
  }

  res.statusCode = page.status || 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', page.noCache ? 'no-store' : `public, max-age=0, s-maxage=${page.ttl || 300}, stale-while-revalidate=86400`);
  if (page.status === 503) res.setHeader('Retry-After', '120');
  if (page.noindex) res.setHeader('X-Robots-Tag', 'noindex');
  res.end(applyHead(shell, page));
};

module.exports.applyHead = applyHead; // for tests
