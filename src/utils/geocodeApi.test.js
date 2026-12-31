// api/geocode.js: which places "Use my current location" gets back
const handler = require('../../api/geocode');

const feature = (north, properties) => ({ // `north` = meters north of the user
  geometry: { coordinates: [-96.8, 32.78 + north / 111320] },
  properties: { osm_type: 'N', osm_id: Math.round(north * 1000) + (properties.name || '').length, city: 'Dallas', state: 'Texas', country: 'United States', ...properties },
});
const home = (north) => feature(north, { osm_key: 'building', osm_value: 'house', type: 'house', housenumber: '436', street: 'Melba Street' });
const cafe = (north, name = 'Oddfellows') => feature(north, { osm_key: 'amenity', osm_value: 'cafe', type: 'house', name, housenumber: '316', street: 'West 7th Street' });

const call = async (query) => {
  let body;
  const headers = {};
  const res = { setHeader: (k, v) => { headers[k] = v; }, end: (text) => { body = JSON.parse(text); } };
  await handler({ method: 'GET', url: `/api/geocode?${query}` }, res);
  return { status: res.statusCode, headers, results: body.results, body };
};
const photonReturns = (features) => { global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ features }) }); };
const locate = async (features) => { photonReturns(features); return (await call('lat=32.78&lon=-96.8')).results; };

beforeEach(() => { jest.spyOn(console, 'warn').mockImplementation(() => {}); jest.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { jest.restoreAllMocks(); delete global.fetch; });

test('at a venue: the venue first, then others nearby, the street and the city', async () => {
  const results = await locate([home(12), cafe(20), cafe(90, 'Lockhart Smokehouse')]);
  expect(results.map((r) => [r.kind, r.label])).toEqual([
    ['place', 'Oddfellows, 316 West 7th Street, Dallas, Texas, United States'],
    ['place', 'Lockhart Smokehouse, 316 West 7th Street, Dallas, Texas, United States'],
    ['street', 'Melba Street, Dallas, Texas, United States'],
    ['area', 'Dallas, Texas, United States'],
  ]);
});

test('at a home: the street without its house number, not a business down the road', async () => {
  const results = await locate([home(5), cafe(150)]);
  expect(results[0]).toMatchObject({ kind: 'street', label: 'Melba Street, Dallas, Texas, United States' });
  expect(JSON.stringify(results)).not.toContain('436');
});

test('leaves out venues too far away to be where the user is', async () => {
  const results = await locate([home(5), cafe(200), cafe(600, 'Far Away Cafe')]);
  expect(results.map((r) => r.main)).toEqual(['Melba Street', 'Oddfellows', 'Dallas']);
});

test('skips things nobody is "at", like parking and bus stops', async () => {
  const results = await locate([
    feature(3, { osm_key: 'amenity', osm_value: 'parking', name: 'Lot 7' }),
    feature(4, { osm_key: 'highway', osm_value: 'bus_stop', type: 'house', name: 'Zang @ Davis' }),
    cafe(30),
  ]);
  expect(results.map((r) => r.main)).toEqual(['Oddfellows', 'West 7th Street', 'Dallas']);
});

test('uses one name for streets that list several', async () => {
  const results = await locate([feature(10, { osm_key: 'amenity', name: "Monduel's", housenumber: '300', street: 'Reunion Boulevard;Reunion Boulevard East' })]);
  expect(results[0].secondary).toBe('300 Reunion Boulevard, Dallas, Texas, United States');
});

test('asks for the position to about 10 m', async () => {
  photonReturns([cafe(5)]);
  await call('lat=32.776251234&lon=-96.796951234');
  expect(global.fetch.mock.calls[0][0]).toContain('lat=32.7763&lon=-96.7970');
});

test('falls back to Nominatim, also without the house number', async () => {
  global.fetch = jest.fn()
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ osm_type: 'way', osm_id: 1, name: '', display_name: '436, Melba Street, Dallas', address: { house_number: '436', road: 'Melba Street', city: 'Dallas', state: 'Texas', country: 'United States' } }) });
  const { results } = await call('lat=32.78&lon=-96.8');
  expect(results.map((r) => r.label)).toEqual(['Melba Street, Dallas, Texas, United States']);
});

test('typed addresses keep their house number', async () => {
  photonReturns([home(0)]);
  expect((await call('q=436 Melba')).results[0].label).toBe('436 Melba Street, Dallas, Texas, United States');
});
