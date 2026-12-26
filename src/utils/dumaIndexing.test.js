// Runs the real sitemap and page functions (api/sitemap.js, api/render.js) against a small feed
// and checks what Google depends on: every sitemap URL is a 200, its own canonical and
// indexable; every old address is one 301 away from it; only production can be indexed.
import { dumaRedirect } from './perspectiveSeo.mjs';

const PROD = 'community.themajorities.com';
const STAGING = 'hair-backend-orpin.vercel.app';
const SITE = `https://${PROD}`;
const long = (text) => `${text} ${'We stayed late and talked to everyone at the bar. '.repeat(20)}`;
const post = (_id, location, response, extra = {}) => ({
  _id, location, response, category: 'Culture', type: 'Culture', rating: 5, submittedBy: 'a@example.com',
  prompt: "What's the best bar or cocktail lounge you've been to?", createdAt: '2026-10-10T12:00:00.000Z', ...extra,
});
const FEED = [
  post('6aca737c1cd145f4f6e6acb6', 'Hi Dallas, 2026 Commerce St, Dallas, TX 75201, USA', long('Hookah and Afrobeats on a Thursday. The hookah is good.'), { editedAt: '2026-12-22T09:00:00.000Z' }),
  post('6ac2b4929693161492ed79a1', 'Catbird, 1401 Elm St, Dallas, TX 75202, USA', long('Rooftop cocktails, hookah, more hookah.')),
  post('6b15c3702bba8aa7be349902', 'Cash Cow, 402 North Good-Latimer Expy, Dallas, TX 75204, USA', long('Country music.')),
  post('6ad2a3e9ef2e8ceda3d3f5ab', 'Round Two, 821 W Davis St, Dallas, TX 75208, USA', long('Bar arcade.')),
  post('6ac3ca759693161492ed8587', 'Nowhere, 2826 Elm St, Dallas, TX 75226, USA', long('House music.')),
  post('6b2e9d90cf1d2fe6f510a710', 'Tipsy Elf, 200 N Bishop Ave Ste 113, Dallas, TX 75208', long('Christmas pop-up.')),
  post('6ac00337aa1c0ef6a4c78fc1', 'Casablanca, 200 N Bishop Ave, Dallas, TX 75208, USA', long('Patio night.')),
  post('6ae75ed54987d08dac76388c', 'NAYA, 506 West Ave, Austin, TX 78701, USA', long('Reggaeton.')),
  post('6aeb482d4987d08dac764977', 'The Betty, 510 Rio Grande St, Austin, TX 78701, USA', long('Speakeasy.')),
  post('6a7dc3cc9e2312b12c5af399', 'LadyLove, 310 W Seventh St, Dallas, TX 75208, USA', 'Go for the DJs.'), // thin
];
const SHELL = '<html><head><title>x</title><meta name="description" content="Shop hair care" /><link data-rh="true" rel="canonical" href="https://themajorities.com/" /></head><body><div id="root"></div></body></html>';

let feed;
const run = async (handler, url, host) => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(body) { this.body = body || ''; } };
  await handler({ url, headers: { host } }, res);
  return { status: res.statusCode, headers: res.headers, body: res.body };
};
const get = (path, host = PROD) => {
  const [pathname, search] = path.split('?');
  return run(require('../../api/render'), `/api/render?path=${pathname}${search ? `&${search}` : ''}`, host);
};
const canonicalOf = (html) => (/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/.exec(html) || [])[1];

beforeEach(() => {
  jest.resetModules(); // api/_lib/site.js caches the feed
  feed = FEED;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  if (!AbortSignal.timeout) AbortSignal.timeout = () => undefined; // jsdom
  global.fetch = jest.fn(async (url) => {
    if (String(url).endsWith('/api/duma')) {
      if (!feed) throw new Error('backend asleep');
      return { ok: true, json: async () => feed };
    }
    if (String(url).endsWith('/app-shell.html')) return { ok: true, text: async () => SHELL };
    return { ok: false, status: 404 };
  });
});
afterEach(() => jest.restoreAllMocks());

const sitemapUrls = async () => {
  const { body } = await run(require('../../api/sitemap'), '/api/sitemap', PROD);
  return [...body.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]);
};

test('every sitemap URL is a 200, its own canonical, and indexable', async () => {
  const urls = await sitemapUrls();
  expect(urls.filter(u => /-[a-f0-9]{24}$/.test(u))).toHaveLength(9); // every full review, not the thin one
  expect(urls).toContain(`${SITE}/duma/bishop-arts`);
  for (const url of urls) {
    const page = await get(url.slice(SITE.length));
    expect([url, page.status, canonicalOf(page.body)]).toEqual([url, 200, url]);
    expect(page.body).toMatch(new RegExp(`<meta property="og:url" content="${url}" ?/>`)); // the built shell is minified
    expect(page.headers['x-robots-tag']).toBeUndefined();
    expect(page.body).not.toMatch(/name="robots"/);
  }
});

test('the feed links to the same URLs as the sitemap', async () => {
  const urls = await sitemapUrls();
  const { body } = await get('/duma');
  urls.filter(u => u.startsWith(`${SITE}/duma/`)).forEach(u => expect(body).toContain(`href="${u.slice(SITE.length)}"`));
});

test('lastmod is the last edit, or the date posted', async () => {
  const { body } = await run(require('../../api/sitemap'), '/api/sitemap', PROD);
  expect(body).toMatch(/hi-dallas[^<]*<\/loc><lastmod>2026-12-22</);
  expect(body).toMatch(/catbird[^<]*<\/loc><lastmod>2026-10-10</);
});

const HI = '/duma/hi-dallas-downtown-dallas-review-6aca737c1cd145f4f6e6acb6';
test.each([
  ['id only', '/duma/6aca737c1cd145f4f6e6acb6', HI],
  ['outdated slug', '/duma/old-name-6aca737c1cd145f4f6e6acb6', HI],
  ['slug without the id', '/duma/hi-dallas-downtown-dallas', HI],
  ['slug without the id, capitals and a trailing slash', '/duma/Hi-Dallas-Downtown-Dallas/', HI],
  ['review URL with capitals and a trailing slash', `/duma/HI-DALLAS${HI.slice(15)}/`, HI],
  ['removed duplicate', '/duma/cash-cow-fort-worth-review-6b16d0cdbb5ae3a7bde3c8f8', '/duma/cash-cow-deep-ellum-dallas-review-6b15c3702bba8aa7be349902'],
  ['removed duplicate, wrong city', '/duma/round-two-fort-worth-review-6b16f2b79b0f8c3e63ecbd0e', '/duma/round-two-bishop-arts-dallas-review-6ad2a3e9ef2e8ceda3d3f5ab'],
  ['hub under /neighborhood/', '/duma/neighborhood/bishop-arts-dallas', '/duma/bishop-arts'],
  ['hub with its city', '/duma/bishop-arts-dallas', '/duma/bishop-arts'],
  ['topic with a city', '/duma/hookah-lounges-in-dallas', '/duma/hookah-lounges'],
  ['hub with a trailing slash', '/duma/dallas/', '/duma/dallas'],
  ['hub with capitals', '/duma/Dallas', '/duma/dallas'],
  ['the feed with a trailing slash', '/duma/', '/duma'],
  ['old feed name', '/legislature', '/duma'],
  ['static page with a trailing slash', '/about/', '/about'],
  ['tracking tags are dropped, working ones kept', '/duma/?view=Affiliates&utm_source=ig&fbclid=x', '/duma?view=Affiliates'],
])('%s: one 301 to the live page', async (_, from, to) => {
  const hop = await get(from);
  expect([hop.status, hop.headers.location]).toEqual([301, to]);
  expect((await get(to)).status).toBe(200);
});

test('filters and tracking tags on the feed point to /duma as the canonical', async () => {
  const page = await get('/duma?view=Affiliates&sort=rating&page=2&utm_source=ig');
  expect([page.status, canonicalOf(page.body)]).toEqual([200, `${SITE}/duma`]);
});

// "downtown" could be Downtown Dallas or Downtown Austin, so it isn't guessed
test.each(['/duma/nope', '/duma/nope-6b16d0cdbb5ae3a7bde3c800', '/duma/neighborhood/nope', '/duma/x/bishop-arts', '/duma/downtown'])('%s is a real 404', async (path) => {
  const page = await get(path);
  expect([page.status, page.headers['x-robots-tag']]).toEqual([404, 'noindex']);
});

test('thin reviews stay reachable but out of search on purpose', async () => {
  const page = await get('/duma/ladylove-bishop-arts-dallas-review-6a7dc3cc9e2312b12c5af399');
  expect([page.status, page.headers['x-robots-tag']]).toEqual([200, 'noindex']);
});

test('staging and previews are never indexable; production is', async () => {
  for (const path of ['/duma', HI, '/duma/bishop-arts', '/about']) {
    expect((await get(path, STAGING)).headers['x-robots-tag']).toBe('noindex, nofollow');
    expect((await get(path, PROD)).headers['x-robots-tag']).toBeUndefined();
  }
  // Files Vercel serves without the render function get the header from vercel.json
  const rule = require('../../vercel.json').headers.find(h => (h.missing || []).some(m => m.type === 'host' && m.value === PROD));
  expect(rule).toMatchObject({ source: '/(.*)', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] });
});

test('backend down or returning an empty feed: 503 everywhere, never a 404, noindex or empty sitemap', async () => {
  for (const down of [null, []]) {
    jest.resetModules();
    feed = down;
    for (const path of [HI, '/duma', '/duma/bishop-arts', '/duma/neighborhood/bishop-arts']) {
      const page = await get(path);
      expect([path, page.status, page.headers['cache-control'], page.headers['x-robots-tag']]).toEqual([path, 503, 'no-store', undefined]);
    }
    expect((await run(require('../../api/sitemap'), '/api/sitemap', PROD)).status).toBe(503);
  }
});

test('dumaRedirect prefers the full, then the newest, of several reviews of one venue', () => {
  const twice = [...FEED, post('f'.repeat(24), FEED[0].location, long('Second visit.'), { createdAt: '2026-12-01T00:00:00.000Z' }), post('e'.repeat(24), FEED[0].location, 'Short.', { createdAt: '2026-12-20T00:00:00.000Z' })];
  expect(dumaRedirect('/duma/hi-dallas-downtown-dallas-review', twice)).toBe(`/duma/hi-dallas-downtown-dallas-review-${'f'.repeat(24)}`);
});
