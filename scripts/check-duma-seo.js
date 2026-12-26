#!/usr/bin/env node
// scripts/check-duma-seo.js — crawls the live site and checks what Google needs to index the Duma.
//
//   node scripts/check-duma-seo.js                              production
//   node scripts/check-duma-seo.js --staging https://x.vercel.app   also check a host that must not be indexed
//   node scripts/check-duma-seo.js http://localhost:3000        another server with the same pages
//
// 1. Every sitemap URL is a 200, its own canonical, indexable, with its metadata in the HTML.
// 2. Old and shortened addresses are one 301 to the live page.
// 3. Every internal /duma link is a direct 200, and the ones missing from the sitemap are
//    deliberately noindexed (short reviews).
// Read-only. Exits 1 if anything fails.
const SITE = 'https://community.themajorities.com';
const args = process.argv.slice(2);
const stagingAt = args.indexOf('--staging');
const staging = stagingAt >= 0 ? args.splice(stagingAt, 2)[1] : null;
const BASE = (args[0] || SITE).replace(/\/+$/, '');

const decode = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const tag = (html, re) => { const m = re.exec(html); return m ? decode(m[1]) : null; };
async function get(url) {
  const r = await fetch(url.replace(SITE, BASE), { redirect: 'manual', signal: AbortSignal.timeout(20000) });
  const html = await r.text();
  const location = r.headers.get('location');
  return {
    url, status: r.status, html,
    location: location && new URL(location, SITE).href.replace(BASE, SITE),
    canonical: tag(html, /<link[^>]*rel="canonical"[^>]*href="([^"]*)"/),
    robots: [r.headers.get('x-robots-tag'), tag(html, /<meta name="robots" content="([^"]*)"/)].filter(Boolean).join(' + '),
  };
}
async function pool(list, fn, size = 8) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < list.length) { const i = next++; out[i] = await fn(list[i]).catch(err => ({ url: list[i], status: err.message, html: '', robots: '' })); }
  }));
  return out;
}
let failed = 0;
function report(name, total, problems) {
  failed += problems.length;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}: ${total - problems.length}/${total}`);
  problems.slice(0, 15).forEach(p => console.log(`       ${p}`));
  if (problems.length > 15) console.log(`       … and ${problems.length - 15} more`);
}

(async () => {
  console.log(`Checking ${BASE}\n`);
  const sitemap = await get(`${SITE}/sitemap.xml`);
  const urls = [...sitemap.html.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => decode(m[1]));
  if (sitemap.status !== 200 || !urls.length) { console.log(`FAIL sitemap.xml: ${sitemap.status}, ${urls.length} URLs`); process.exit(1); }

  const pages = await pool(urls, get);
  report('sitemap URLs are 200, self-canonical and indexable', pages.length, pages.map((p) => {
    const why = [p.status !== 200 && p.status, p.canonical !== p.url && `canonical ${p.canonical}`, p.robots && `robots ${p.robots}`].filter(Boolean);
    return why.length ? `${p.url}  ${why.join(', ')}` : null;
  }).filter(Boolean));
  report('title, description, og:url and JSON-LD are in the HTML', pages.length, pages.filter(p => !/<title>[^<]+</.test(p.html)
    || !/name="description"[^>]*content="[^"]+"/.test(p.html) || tag(p.html, /property="og:url"[^>]*content="([^"]*)"/) !== p.canonical || !p.html.includes('application/ld+json')).map(p => p.url));

  const reviews = urls.filter(u => /-[a-f0-9]{24}$/.test(u));
  const hubs = urls.filter(u => u.startsWith(`${SITE}/duma/`) && !reviews.includes(u));
  const removed = [ // deleted duplicates → the review that replaced them
    ['cash-cow-fort-worth-review-6b16d0cdbb5ae3a7bde3c8f8', '6b15c3702bba8aa7be349902'],
    ['round-two-fort-worth-review-6b16f2b79b0f8c3e63ecbd0e', '6ad2a3e9ef2e8ceda3d3f5ab'],
  ].map(([from, id]) => [`${SITE}/duma/${from}`, reviews.find(u => u.endsWith(id))]).filter(([, to]) => to);
  const variants = [
    ...reviews.flatMap(u => [
      [`${SITE}/duma/${u.slice(-24)}`, u],
      [u.slice(0, -25).replace(/-review$/, ''), u],
      [`${SITE}${u.slice(SITE.length).replace(/^\/duma\/./, m => m.toUpperCase().replace('/DUMA', '/duma'))}/`, u],
    ]),
    ...hubs.flatMap(u => [[`${u}/`, u], [u.replace('/duma/', '/duma/neighborhood/'), u]]),
    [`${SITE}/duma/`, `${SITE}/duma`],
    [`${SITE}/duma/neighborhood/bishop-arts-dallas`, `${SITE}/duma/bishop-arts`],
    ...removed,
  ];
  const hops = await pool(variants, ([from]) => get(from));
  report('old and shortened addresses are one 301 to the live page', variants.length, variants.map(([from, to], i) => (hops[i].status === 301 && hops[i].location === to
    ? null : `${from.replace(SITE, '')}  ${hops[i].status}${hops[i].location ? ` → ${hops[i].location.replace(SITE, '')}` : ''}`)).filter(Boolean));

  const linked = [...new Set(pages.flatMap(p => [...p.html.matchAll(/href="(\/duma[^"#]*)"/g)].map(m => SITE + decode(m[1]))))];
  const known = new Map(pages.map(p => [p.url, p]));
  const extra = await pool(linked.filter(u => !known.has(u)), get);
  extra.forEach(p => known.set(p.url, p));
  report('internal /duma links are direct 200s', linked.length, linked.filter(u => known.get(u).status !== 200).map(u => `${u}  ${known.get(u).status}`));
  report('linked pages left out of the sitemap are noindexed', extra.length, extra.filter(p => !/noindex/.test(p.robots)).map(p => p.url));
  report('no page links to a *.vercel.app host', pages.length, pages.filter(p => /href="[^"]*\.vercel\.app/.test(p.html)).map(p => p.url));

  if (staging) {
    const paths = ['/duma', reviews[0].slice(SITE.length), '/robots.txt'];
    const found = await pool(paths, async (p) => { const r = await fetch(staging.replace(/\/+$/, '') + p, { redirect: 'manual' }); return { p, status: r.status, robots: r.headers.get('x-robots-tag') || '' }; });
    report(`${staging} can't be indexed`, paths.length, found.filter(f => !/noindex/.test(f.robots) && f.status !== 401 && f.status !== 403).map(f => `${f.p}  ${f.status}, no X-Robots-Tag`));
  }

  const linkedReviews = linked.filter(u => /-[a-f0-9]{24}$/.test(u)).length;
  console.log(`\nSitemap: ${urls.length} URLs (${reviews.length} reviews, ${hubs.length} hubs, ${urls.length - reviews.length - hubs.length} other). Reviews on the site: ${linkedReviews} = ${reviews.length} indexed + ${linkedReviews - reviews.length} noindexed as too short.`);
  process.exit(failed ? 1 : 0);
})();
