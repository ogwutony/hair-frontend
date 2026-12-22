// api/render.js: Duma pages describe the Duma, and only the production host is indexable
const { applyHead, isProductionHost } = require('../../api/render');

const shell = `<html><head><title>x</title><meta name="description" content="Shop multicultural hair care" />
<script type="application/ld+json">{"@graph":[{"@type":"OnlineStore","description":"Shop multicultural hair care and skincare"}]}</script>
</head><body><div id="root"></div></body></html>`;

test('a Duma page swaps the store JSON-LD for the Duma site graph', () => {
  const html = applyHead(shell, { duma: true, title: 'ZOVA Review', description: 'Best night.', canonical: '/duma/zova' });
  expect(html).not.toMatch(/hair care/i);
  expect(html).toContain('"name":"The Duma"');
  expect(html).toContain('<meta name="description" content="Best night." />');
});

test('other pages keep the store JSON-LD', () => {
  expect(applyHead(shell, { title: 'About', canonical: '/about' })).toContain('"OnlineStore"');
});

test('only community.themajorities.com is the production host', () => {
  expect(isProductionHost('community.themajorities.com')).toBe(true);
  expect(isProductionHost('COMMUNITY.themajorities.com:443')).toBe(true);
  expect(isProductionHost('hair-backend-orpin.vercel.app')).toBe(false);
  expect(isProductionHost('majority-hair-frontend-git-x.vercel.app')).toBe(false);
  expect(isProductionHost(undefined)).toBe(false);
});

test('dollar amounts in titles, descriptions and page text are kept as written', () => {
  const html = applyHead(shell, {
    title: "Round Two Review: $7 cover, $&$' deals", description: 'Best late night. $20 cover, BYOB.',
    canonical: '/duma/x', html: '<p>2-for-$12 shots, $1 off</p>', extraHead: '<meta name="x" content="$2" />',
  });
  expect(html).toContain('<meta name="description" content="Best late night. $20 cover, BYOB." />');
  expect(html).toContain("<title>Round Two Review: $7 cover, $&amp;$&#39; deals</title>");
  expect(html).toContain('<div id="root"><p>2-for-$12 shots, $1 off</p></div>');
  expect(html).toContain('<meta name="x" content="$2" />');
});
