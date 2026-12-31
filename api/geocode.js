// api/geocode.js — served at /api/geocode. Location lookups for the "Location (Optional)"
// field when Google Places is unavailable (no key, key rejected, API not enabled).
//
//   GET /api/geocode?q=dallas            -> place suggestions (autocomplete)
//   GET /api/geocode?lat=32.7&lon=-96.8  -> places around those coordinates (reverse geocode), best guess first
//
// Responds with { results: [{ id, main, secondary, label }] }. Reverse results also carry
// kind: 'place' (a named venue), 'street' or 'area' (the city). They never include the house
// number of an unnamed address: someone posting from home shouldn't publish where they live.
//
// Requests go server-side so the browser never calls OpenStreetMap services directly:
// that avoids CORS issues and lets us send the identifying User-Agent their usage
// policies require. Suggestions come from Photon (built for search-as-you-type);
// reverse lookups use Photon, then Nominatim as a fallback. Responses are cached at
// the edge to keep traffic to these free services low.

const USER_AGENT = 'TheMajoritiesLocationLookup/1.0 (+https://themajorities.com/contact)';
const PHOTON = 'https://photon.komoot.io';
const NOMINATIM = 'https://nominatim.openstreetmap.org';
const TIMEOUT_MS = 6000;
const MAX_RESULTS = 5;

// Reverse lookups
const NEARBY_METERS = 250;      // how far away a named place can be and still be offered
const NEARBY_FEATURES = 40;     // map features to read; most are unnamed addresses
const NEARBY_PLACES = 4;        // named places offered
const AT_PLACE_METERS = 60;     // a named place this close is the best guess; otherwise the street is
// Named map features nobody would tag as the place they're at
const NOT_A_VENUE_KEYS = new Set(['highway', 'place', 'boundary', 'railway', 'public_transport', 'barrier', 'power', 'man_made', 'route', 'waterway', 'landuse']);
const NOT_A_VENUE_VALUES = new Set(['parking', 'parking_entrance', 'parking_space', 'bicycle_parking', 'bicycle_rental', 'charging_station', 'atm', 'bench', 'toilets', 'vending_machine', 'waste_basket', 'recycling', 'post_box', 'telephone', 'drinking_water', 'information']);

const fetchJson = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', 'Accept-Language': 'en' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};

const unique = (parts) => {
  const seen = new Set();
  return parts
    .map((p) => (p == null ? '' : String(p).trim()))
    .filter((p) => p && !seen.has(p.toLowerCase()) && seen.add(p.toLowerCase()));
};

// Some streets list every name they've had: "Reunion Boulevard;Reunion Boulevard East"
const firstName = (name) => (name ? String(name).split(';')[0].trim() : '');

// Photon feature -> { main: "Klyde Warren Park", secondary: "2012 Woodall Rodgers Fwy, Dallas, TX, United States" }
const fromPhoton = (feature) => {
  const p = feature?.properties || {};
  const street = [p.housenumber, firstName(p.street)].filter(Boolean).join(' ');
  const main = p.name || street || p.city || p.county || p.state || p.country || '';
  const secondary = unique([p.name ? street : '', p.district, p.city, p.state, p.country])
    .filter((part) => part.toLowerCase() !== main.toLowerCase())
    .join(', ');
  if (!main) return null;
  return {
    id: `${p.osm_type || ''}${p.osm_id || ''}` || `${main}|${secondary}`,
    main,
    secondary,
    label: secondary ? `${main}, ${secondary}` : main,
  };
};

const fromNominatim = (place) => {
  if (!place || !place.display_name) return null;
  const a = place.address || {};
  const main = place.name || a.road || a.city || a.town || a.village || a.state || '';
  const secondary = unique([a.city || a.town || a.village, a.state, a.country])
    .filter((part) => part.toLowerCase() !== main.toLowerCase())
    .join(', ');
  return {
    id: `${place.osm_type || ''}${place.osm_id || ''}`,
    main: main || place.display_name,
    secondary,
    label: main && secondary ? `${main}, ${secondary}` : place.display_name,
  };
};

const dedupe = (list) => {
  const seen = new Set();
  return list.filter((r) => r && !seen.has(r.label.toLowerCase()) && seen.add(r.label.toLowerCase()));
};

const search = async (q) => {
  const data = await fetchJson(`${PHOTON}/api/?q=${encodeURIComponent(q)}&limit=${MAX_RESULTS + 3}&lang=en`);
  return dedupe((data.features || []).map(fromPhoton)).slice(0, MAX_RESULTS);
};

// Meters between two nearby points (flat-earth approximation, fine at this scale)
const metersBetween = (lat1, lon1, lat2, lon2) => {
  const perDegree = 111320;
  return Math.hypot((lat2 - lat1) * perDegree, (lon2 - lon1) * perDegree * Math.cos((lat1 * Math.PI) / 180));
};

const isVenue = ({ properties: p = {} }) => Boolean(p.name)
  && !NOT_A_VENUE_KEYS.has(p.osm_key) && !NOT_A_VENUE_VALUES.has(p.osm_value);

// Photon features around a point -> the named places there, then the street, then the city
const nearbyPlaces = (features, lat, lon) => {
  const near = features
    .filter((f) => Array.isArray(f?.geometry?.coordinates))
    .map((f) => ({ ...f, meters: metersBetween(lat, lon, f.geometry.coordinates[1], f.geometry.coordinates[0]) }))
    .sort((a, b) => a.meters - b.meters);
  const make = (kind, properties) => {
    const place = fromPhoton({ properties });
    return place && { ...place, kind };
  };

  const venues = near.filter((f) => f.meters <= NEARBY_METERS && isVenue(f));
  const places = dedupe(venues.map((f) => make('place', f.properties))).slice(0, NEARBY_PLACES);

  const onStreet = near.map((f) => f.properties).find((p) => p.street || (p.osm_key === 'highway' && p.type === 'street'));
  const street = onStreet && make('street', {
    name: firstName(onStreet.street || onStreet.name), city: onStreet.city, state: onStreet.state, country: onStreet.country,
  });
  const inCity = near.map((f) => f.properties).find((p) => p.city);
  const area = inCity && make('area', { city: inCity.city, state: inCity.state, country: inCity.country });

  const atPlace = venues.length > 0 && venues[0].meters <= AT_PLACE_METERS;
  return dedupe(atPlace ? [...places, street, area] : [street, ...places, area]);
};

const reverse = async (lat, lon) => {
  try {
    const data = await fetchJson(`${PHOTON}/reverse?lat=${lat}&lon=${lon}&limit=${NEARBY_FEATURES}&lang=en`);
    const results = nearbyPlaces(data.features || [], Number(lat), Number(lon));
    if (results.length) return results;
  } catch (err) {
    console.warn('Photon reverse lookup failed, trying Nominatim:', err.message);
  }
  const place = await fetchJson(`${NOMINATIM}/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`);
  return dedupe([fromNominatim(place)]);
};

const send = (res, status, body, cacheSeconds) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheSeconds
    ? `public, max-age=300, s-maxage=${cacheSeconds}, stale-while-revalidate=86400`
    : 'no-store');
  res.end(JSON.stringify(body));
};

module.exports = async (req, res) => {
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
  const params = new URL(req.url, 'http://localhost').searchParams;
  const q = (params.get('q') || '').trim().slice(0, 200);
  const lat = Number(params.get('lat'));
  const lon = Number(params.get('lon'));
  const hasCoords = params.has('lat') && params.has('lon')
    && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

  try {
    if (hasCoords) {
      // Round to ~10 m: enough to tell neighboring venues apart, and still cacheable
      const results = await reverse(lat.toFixed(4), lon.toFixed(4));
      return send(res, 200, { results }, 86400);
    }
    if (q.length < 2) return send(res, 400, { error: 'Pass q (at least 2 characters) or lat and lon.' });
    return send(res, 200, { results: await search(q) }, 86400);
  } catch (err) {
    console.error('Location lookup failed:', err.message);
    return send(res, 502, { error: 'Location lookup is unavailable right now.', results: [] });
  }
};
