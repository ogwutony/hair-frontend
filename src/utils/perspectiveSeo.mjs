// src/utils/perspectiveSeo.mjs — SEO for a single Duma perspective (/duma/:id).
//
// Shared by the server renderer (api/render.js, loaded with import()) and the
// React page (src/pages/PerspectiveDetailPage.jsx), so the title, meta
// description, headings and JSON-LD crawlers see in the first HTML response
// match what the app renders after it loads. Kept as plain ESM with no imports
// so Node can load it without a build step.

// App host (the store at themajorities.com redirects /duma here). The organization @id still
// lives on the store domain, where public/index.html defines it.
const SITE = 'https://community.themajorities.com';
const ORG_ID = 'https://themajorities.com/#organization';
const BRAND = 'The Majorities';
// Review-page titles end with the brand: "[Venue] ([Neighborhood], [City]) Review: … | The Majorities"
const TITLE_SUFFIX = ` | ${BRAND}`;
const TITLE_MAX = 70;

// Pages with less than this many words of body text (and generic "General Post"
// entries) are kept out of Google — noindex + left out of the sitemap — until
// they are expanded. Thin pages count against the quality of the whole site.
export const MIN_INDEX_WORDS = 150;

export const clip = (text, max) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

// Optional 1–5 star rating on a post. Returns the integer, or null when the
// post isn't rated or the value is anything else (0, 6, 3.5, "abc"…).
export const normalizeRating = (value) => {
  const n = typeof value === 'string' && /^\s*\d+\s*$/.test(value) ? Number(value) : value;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

const US_STATES = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO',
  connecticut: 'CT', delaware: 'DE', 'district of columbia': 'DC', florida: 'FL', georgia: 'GA',
  hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY',
  louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN',
  mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH',
  'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND',
  ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'puerto rico': 'PR', 'rhode island': 'RI',
  'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT',
  virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY',
};
const STATE_CODES = new Set(Object.values(US_STATES));
const US_COUNTRY = /^(usa|us|u\.s\.a?\.?|united states( of america)?)$/i;

// "TX", "TX 75201", "Texas", "Texas 75201-1234" → { region: 'TX', postalCode }
const parseRegion = (part) => {
  const m = /^(.*?)(?:\s+(\d{5}(?:-\d{4})?))?$/.exec(part.trim());
  const name = m[1].trim();
  const code = STATE_CODES.has(name.toUpperCase()) && name.length === 2 ? name.toUpperCase() : US_STATES[name.toLowerCase()];
  return code ? { region: code, postalCode: m[2] || null } : null;
};

const looksLikeStreet = (part) => /^\d+[A-Za-z]?\s+\S/.test(part);

// The place picker sometimes drops the comma between the venue and its street
// ("Avalon Lounge15107 Addison Rd"). Split off a trailing house number + street.
const splitGluedStreet = (part) => {
  const m = /^(.*?[^\d\s])\s*(\d{1,6}[A-Za-z]?\s+[A-Za-z].*)$/.exec(part);
  return m ? { venue: m[1].trim(), street: m[2].trim() } : { venue: part, street: null };
};

/**
 * Pull the venue name and city/state out of a free-text location.
 *   "Las Flamas Mexican Kitchen, 13937 North Central Expressway, Dallas, Texas, United States"
 *   → { venue: 'Las Flamas Mexican Kitchen', city: 'Dallas', region: 'TX', cityState: 'Dallas, TX', … }
 * Returns null when there's nothing usable. `venue` is null when the location
 * is only a city or street address (e.g. "Dallas, TX, USA").
 */
export function parseVenueLocation(location) {
  const parts = String(location || '').split(',').map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!parts.length) return null;

  let country = null;
  if (parts.length > 1 && US_COUNTRY.test(parts[parts.length - 1])) { parts.pop(); country = 'US'; }

  let city = null; let region = null; let postalCode = null; let rest = parts;
  const reg = parts.length > 1 ? parseRegion(parts[parts.length - 1]) : null;
  if (reg) {
    ({ region, postalCode } = reg);
    country = 'US';
    city = parts[parts.length - 2];
    rest = parts.slice(0, -2);
  } else if (parts.length === 1) {
    // A lone place name ("New York", "Brooklyn") isn't a venue
    return null;
  } else if (parts.length >= 3) {
    // Outside the US: "Venue, street, city, country" — keep the venue only
    rest = parts.slice(0, -2);
  } else {
    return null;
  }

  let venue = null; let streetAddress = null;
  if (rest.length) {
    const [first, ...streetParts] = rest;
    if (looksLikeStreet(first)) {
      streetAddress = rest.join(', ');
    } else if (!streetParts.length) {
      const split = splitGluedStreet(first);
      venue = split.venue;
      streetAddress = split.street;
    } else {
      venue = first;
      streetAddress = streetParts.join(', ');
    }
  }
  if (venue && city && venue.toLowerCase() === city.toLowerCase()) venue = null;

  const cityState = city && region ? `${city}, ${region}` : null;
  return { venue, streetAddress, city, region, postalCode, country, cityState };
}


// ---- Neighborhoods ------------------------------------------------------------
// The location field only has a street address, so the neighborhood is worked out
// from the street name and ZIP code. First match wins, so narrower areas come first.
// `slug` is also the hub page URL: /duma/<slug>.
const zipIn = (...zips) => (street, zip) => zips.includes(zip);
export const NEIGHBORHOODS = [
  { name: 'Deep Ellum', slug: 'deep-ellum', city: 'Dallas', test: (street, zip) => /good[- ]latimer/.test(street) || zip === '75226' },
  { name: 'Bishop Arts', slug: 'bishop-arts', city: 'Dallas', test: (street, zip) => zip === '75208' && /\bbishop\b|\bdavis\b|\bseventh\b|\b7th\b/.test(street) },
  { name: 'Oak Cliff', slug: 'oak-cliff', city: 'Dallas', test: zipIn('75203', '75208', '75211', '75224') },
  { name: 'Trinity Groves', slug: 'trinity-groves', city: 'Dallas', test: street => /\bsingleton\b|\bgulden\b/.test(street) },
  { name: 'Knox-Henderson', slug: 'knox-henderson', city: 'Dallas', test: street => /\bhenderson ave|\bknox st/.test(street) },
  { name: 'Lower Greenville', slug: 'lower-greenville', city: 'Dallas', test: street => /\bgreenville ave/.test(street) && (parseInt(street, 10) || 0) < 3600 },
  { name: 'Uptown', slug: 'uptown-dallas', city: 'Dallas', test: (street, zip) => ['75201', '75204', '75219'].includes(zip) && /\b(mckinney|maple|thomas|olive|cedar springs|routh|fairmount|carlisle|allen|cole)\b/.test(street) },
  { name: 'Design District', slug: 'design-district', city: 'Dallas', test: zipIn('75207') },
  { name: 'Downtown Dallas', slug: 'downtown-dallas', city: 'Dallas', test: zipIn('75201', '75202') },
  { name: 'Fort Worth Stockyards', slug: 'fort-worth-stockyards', city: 'Fort Worth', test: (street, zip) => zip === '76164' && /\bexchange\b|\bmain st|\bstockyards\b|\brodeo\b/.test(street) },
  { name: 'East Austin', slug: 'east-austin', city: 'Austin', test: zipIn('78702') },
  { name: 'Downtown Austin', slug: 'downtown-austin', city: 'Austin', test: zipIn('78701') },
];

/** The neighborhood entry for a parsed location, or null. */
export function neighborhoodOf(place) {
  if (!place || !place.city) return null;
  const street = String(place.streetAddress || '').toLowerCase();
  const zip = place.postalCode ? String(place.postalCode).slice(0, 5) : null;
  return NEIGHBORHOODS.find(n => n.city.toLowerCase() === place.city.toLowerCase() && n.test(street, zip)) || null;
}

/** "Deep Ellum, Dallas" · "East Austin" (the neighborhood already names the city) · "Addison, TX" */
export function placeLabel(place) {
  if (!place) return null;
  const hood = neighborhoodOf(place);
  if (hood) return hood.name.toLowerCase().includes(place.city.toLowerCase()) ? hood.name : `${hood.name}, ${place.city}`;
  return place.cityState || place.city || null;
}

// Short form for link text and card labels: "Deep Ellum", "East Austin", "Addison"
export const shortPlace = (place) => {
  if (!place) return null;
  const hood = neighborhoodOf(place);
  return hood ? hood.name : place.city || null;
};

// ---- URLs -----------------------------------------------------------------------
export const slugify = (text, max = 80) => {
  const full = String(text || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (full.length <= max) return full;
  const cut = full.slice(0, max);
  // Don't end on half a word
  return (full[max] === '-' ? cut : cut.replace(/-[^-]*$/, '')).replace(/-+$/, '');
};

const ID_AT_END = /(?:^|-)([a-f0-9]{24})$/i;
/** The 24-character post id at the end of a /duma/:slug param, or null (hub pages have none). */
export const idFromParam = (param) => {
  const m = ID_AT_END.exec(String(param || ''));
  return m ? m[1].toLowerCase() : null;
};

const itemKey = (item) => String((item && (item._id || item.id)) || '');

/**
 * Keyword URL for a post: /duma/cash-cow-deep-ellum-dallas-review-6b15c3702bba8aa7be349902.
 * The id stays at the end so the URL still resolves if the venue or text is edited;
 * any other slug in front of the id redirects here.
 */
export function perspectivePath(item, id = itemKey(item)) {
  const place = parseVenueLocation(item && item.location);
  let words;
  if (place && place.venue) {
    const venue = place.venue.toLowerCase();
    const parts = [place.venue];
    const hood = neighborhoodOf(place);
    if (hood && !venue.includes(hood.name.toLowerCase())) parts.push(hood.name);
    const lastPart = parts.join(' ').toLowerCase();
    if (place.city && !lastPart.includes(place.city.toLowerCase())) parts.push(place.city);
    parts.push('review');
    words = parts.join(' ');
  } else {
    words = /^\s*general post\s*$/i.test(String((item && item.prompt) || '')) ? '' : clip(item && item.prompt, 70);
  }
  const slug = slugify(words, 80);
  return `/duma/${slug ? `${slug}-` : ''}${id}`;
}

/** Descriptive anchor text for a link to a post (never a generic "Read more"). */
export function perspectiveLinkText(item) {
  const place = parseVenueLocation(item && item.location);
  if (place && place.venue) {
    const where = shortPlace(place);
    const venue = clip(place.venue, 60);
    return `${/^the\s/i.test(venue) ? 'Read' : 'Read the'} ${venue}${where && !venue.toLowerCase().includes(where.toLowerCase()) ? ` ${where}` : ''} review →`;
  }
  const prompt = String((item && item.prompt) || '');
  return prompt && !/^\s*general post\s*$/i.test(prompt) ? `Read the full answer: ${clip(prompt, 60)} →` : 'Read the full post →';
}

// What a review talks about, for titles and hub descriptions ("Cover, Music & Vibe")
const FEATURES = [
  ['Cover', /\bcover( charge)?\b|\bno cover\b|\bentry fee\b/i],
  ['Dress Code', /\bdress code\b|\bdress(ed)? up\b|\battire\b/i],
  ['Music', /\bmusic\b|\bdj\b|afrobeat|hip[- ]?hop|reggaeton|\br&b\b|live band|line[- ]danc/i],
  ['Drinks', /\bcocktails?\b|\bdrinks?\b|margarita|\bbeers?\b|\bwine\b/i],
  ['Food', /\bfood\b|\bmenu\b|\btacos?\b|\bbrunch\b|\bdish(es)?\b/i],
];
export const reviewFeatures = (text) => FEATURES.filter(([, re]) => re.test(String(text || ''))).map(([name]) => name);

const joinAnd = (list, and = '&') => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} ${and} ${list[list.length - 1]}`);
const firstThatFits = (candidates) => candidates.find(t => t.length <= TITLE_MAX) || candidates[candidates.length - 1];

/**
 * True for posts that belong in the nightlife / bars / restaurants feed: ones tied to a
 * place (a venue or a street address). City-only or no-location posts (a razor-bump tip,
 * a YouTube link) stay on their own pages and on /perspectives, but not in the /duma feed.
 */
export const isNightlifePost = (item) => {
  const place = parseVenueLocation(item && item.location);
  return Boolean(place && (place.venue || place.streetAddress));
};

/** Card photo for a post: the first image (or a Cloudinary video's poster frame), resized. */
export function cardImage(item, width = 720) {
  const media = Array.isArray(item && item.mediaUrls) && item.mediaUrls.length ? item.mediaUrls : [item && (item.mediaUrl || item.videoUrl)].filter(Boolean);
  const url = media.find(u => typeof u === 'string' && u);
  return url ? mediaStill(url, width) : null;
}

/**
 * A resized still for one photo or video URL: the photo itself at most `width` wide, or a
 * Cloudinary video's first frame as a .jpg poster. Photos hosted elsewhere come back as they
 * are; null for a video with no Cloudinary poster.
 */
export function mediaStill(url, width = 720) {
  if (typeof url !== 'string' || !url) return null;
  const focusMatch = /#focus=(\d{1,3}(?:\.\d+)?),(\d{1,3}(?:\.\d+)?)$/.exec(url);
  const clean = url.replace(/#focus=.*$/, '');
  const isVideo = /\.(mp4|mov|webm|m4v|hevc)(\?|$)/i.test(clean) || /\/video\/upload\//.test(clean);
  const m = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/(image|video)\/upload\/)(v\d+\/.*)$/.exec(clean);
  if (isVideo && !m) return null; // no poster frame for videos hosted elsewhere
  const src = m ? `${m[1]}c_limit,w_${width},q_auto,f_auto/${isVideo ? m[3].replace(/\.[a-z0-9]+$/i, '.jpg') : m[3]}` : clean;
  return { src, position: focusMatch ? `${focusMatch[1]}% ${focusMatch[2]}%` : '50% 50%', isVideo };
}

// Same venue = same name in the same city (case and punctuation ignored)
const venueKey = (place) => `${slugify(place.venue)}|${slugify(place.city || '')}`;

/**
 * AggregateRating for a venue, from every rated public post about it. Only returned when
 * at least two people rated it: one rating is a review, not an aggregate.
 */
export function venueAggregateRating(posts, item) {
  const place = parseVenueLocation(item && item.location);
  if (!place || !place.venue) return null;
  const key = venueKey(place);
  const ratings = (posts || []).map((p) => {
    const pp = parseVenueLocation(p.location);
    return pp && pp.venue && venueKey(pp) === key ? normalizeRating(p.rating) : null;
  }).filter(Boolean);
  if (ratings.length < 2) return null;
  const avg = Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10;
  return { '@type': 'AggregateRating', ratingValue: avg, ratingCount: ratings.length, bestRating: 5, worstRating: 1 };
}

const bodyOf = (item) => item.response || item.reason || item.desc || '';
// The review text plus its "Before you go" facts, for the word count that decides indexing
const indexableTextOf = (item) => [bodyOf(item), ...practicalRows(item).map(r => `${r.label} ${r.value}`)].join(' ');
export const countWords = (text) => String(text || '').trim().split(/\s+/).filter(Boolean).length;

/** True for pages that should not be indexed yet: "General Post" entries or fewer than MIN_INDEX_WORDS words. */
export const isThinPerspective = (item) => {
  // "General Post" only counts as generic when there is no venue to title the page with
  // (a venue review whose prompt happens to be "General Post" is titled by its venue).
  const place = parseVenueLocation(item.location);
  const genericTitle = /^\s*general post\s*$/i.test(String(item.prompt || '')) && !(place && place.venue);
  return genericTitle || countWords(indexableTextOf(item)) < MIN_INDEX_WORDS;
};

/**
 * 3–4 other indexable venue reviews for the "More Places to Check Out" block,
 * same city first, then the newest others. `candidates` must already be the
 * public perspectives (hidden/removed posts filtered out by the caller).
 */
export function relatedPerspectives(candidates, item, id, limit = 4) {
  const city = (parseVenueLocation(item.location) || {}).city;
  const rows = [];
  (candidates || []).forEach((c) => {
    const cid = String(c._id || c.id || '');
    if (!cid || cid === String(id) || isThinPerspective(c)) return;
    const p = parseVenueLocation(c.location);
    if (!p || !p.venue) return;
    rows.push({
      id: cid,
      href: perspectivePath(c, cid),
      venue: clip(p.venue, 80),
      cityState: placeLabel(p),
      sameCity: Boolean(city && p.city && p.city.toLowerCase() === city.toLowerCase()),
      at: validDate(c.createdAt || c.updatedAt) ? validDate(c.createdAt || c.updatedAt).getTime() : 0,
    });
  });
  rows.sort((a, b) => (b.sameCity - a.sameCity) || (b.at - a.at));
  return rows.slice(0, limit).map(({ id: rid, href, venue, cityState }) => ({
    id: rid, venue, cityState, href,
    label: `${venue} Review${cityState ? ` — ${cityState}` : ''}`,
  }));
}

// Public author label — never the email address itself
export const publicAuthorName = (item) => {
  if (item.submitterDisplayName) return item.submitterDisplayName;
  const e = String(item.submittedBy || '');
  return e.includes('@') ? e.split('@')[0] : (e || 'A community member');
};

const validDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) || d.getTime() === 0 ? null : d;
};


// ---- Hub pages: /duma/<neighborhood | city | topic> -----------------------------
// Built from the posts themselves, so a hub only exists once at least
// HUB_MIN_POSTS venue reviews belong to it.
export const HUB_MIN_POSTS = 2;

const countMatches = (re, text) => (String(text || '').match(new RegExp(re.source, 'gi')) || []).length;
// Topic hubs. `match` gets the post, its parsed place and its body text.
export const TOPICS = [
  { slug: 'bars-and-lounges', short: 'Cocktail Lounges', name: 'Bars & Cocktail Lounges', match: ({ prompt }) => /bar or cocktail lounge|local bar or lounge/i.test(prompt) },
  { slug: 'restaurants', short: 'Restaurants & Hidden Gems', name: 'Restaurants & Hidden Gems', match: ({ prompt }) => /restaurant|hidden gem/i.test(prompt) },
  { slug: 'things-to-do', short: 'Things to Do', name: 'Things to Do & Fun Local Spots', match: ({ prompt }) => /fun local spot|unique activity/i.test(prompt) },
  { slug: 'date-night', short: 'Date Night Spots', name: 'Date Night Spots', match: ({ prompt }) => /date night/i.test(prompt) },
  { slug: 'happy-hour', short: 'Happy Hour', name: 'Happy Hour Spots', match: ({ prompt }) => /happy hour/i.test(prompt) },
  { slug: 'brunch', short: 'Brunch', name: 'Brunch Spots', match: ({ prompt }) => /brunch/i.test(prompt) },
  { slug: 'dress-up-night-out', short: 'Dress-Up Nights', name: 'Places to Get Dressed Up For', match: ({ prompt }) => /dressed up/i.test(prompt) },
  {
    slug: 'country-bars-and-dance-halls', short: 'Country Bars', name: 'Country Bars & Dance Halls',
    match: ({ venue, text }) => /dance ?hall|saloon|tack room|honky|cowboys/i.test(venue) || countMatches(/line[- ]danc|two[- ]step|country music|honky[- ]tonk/, text) >= 2,
  },
  { slug: 'hookah-lounges', short: 'Hookah Lounges', name: 'Hookah Lounges', match: ({ venue, text }) => /hookah|sheesha|shisha/i.test(venue) || countMatches(/hookah|sheesha|shisha/, text) >= 2 },
  { slug: 'afrobeats', short: 'Afrobeats Nights', name: 'Afrobeats Nights', match: ({ text }) => /afrobeat/i.test(text) },
  { slug: 'latin-nights', short: 'Latin Nights', name: 'Latin Nights: Reggaeton, Salsa & Bachata', match: ({ text }) => countMatches(/reggaeton|bachata|salsa dancing|cumbia|latin music|latin night/, text) >= 1 },
  {
    slug: 'weeknights', short: 'Weeknight Spots', name: 'Weeknight Nights Out',
    match: ({ text, bestNight }) => WEEKNIGHT.test(bestNight) || WEEKNIGHT.test(text),
  },
];
// "on a Wednesday", "Tuesday night", "Thursdays", "weeknight" — Monday to Thursday only
const WEEKNIGHT = /\b(?:mondays?|tuesdays?|wednesdays?|thursdays?|weeknights?)\b/i;

const cityHubSlug = (city) => slugify(city, 40);

/**
 * Every hub with enough posts: [{ slug, kind: 'area'|'city'|'topic', name, heading, title,
 * description, intro, items, indexable }]. `posts` must already be the public perspectives.
 */
export function dumaHubs(posts) {
  const groups = new Map();
  const add = (slug, make, item) => {
    if (!groups.has(slug)) groups.set(slug, { slug, ...make(), items: [] });
    groups.get(slug).items.push(item);
  };
  (posts || []).forEach((item) => {
    const place = parseVenueLocation(item.location);
    if (!place || !place.venue || !place.city) return;
    const hood = neighborhoodOf(place);
    if (hood) add(hood.slug, () => ({ kind: 'area', name: hood.name, short: hood.name, city: hood.city, region: place.region, label: placeLabel(place) }), item);
    add(cityHubSlug(place.city), () => ({ kind: 'city', name: place.city, short: place.city, city: place.city, region: place.region, label: place.cityState || place.city }), item);
    const ctx = { prompt: String(item.prompt || ''), venue: place.venue, text: bodyOf(item), bestNight: String((item.practical && item.practical.bestNight) || '') };
    TOPICS.forEach((t) => { if (t.match(ctx)) add(t.slug, () => ({ kind: 'topic', name: t.name, short: t.short }), item); });
  });

  const hubs = [];
  groups.forEach((g) => {
    if (g.items.length < HUB_MIN_POSTS) return;
    // Full reviews first, then higher rated, then newest
    g.items.sort((a, b) => (isThinPerspective(a) - isThinPerspective(b))
      || ((normalizeRating(b.rating) || 0) - (normalizeRating(a.rating) || 0))
      || ((validDate(b.createdAt) || 0) - (validDate(a.createdAt) || 0)));
    const venues = g.items.map(i => parseVenueLocation(i.location).venue);
    const features = [...new Set(g.items.flatMap(i => reviewFeatures(bodyOf(i))))]
      .map(f => (f === 'Cover' ? 'cover charges' : f === 'Dress Code' ? 'dress codes' : f.toLowerCase()));
    const featureText = joinAnd([...features.slice(0, 3), 'the vibe'], 'and');
    const n = g.items.length;
    let where; let heading; let title;
    if (g.kind === 'topic') {
      // Cities the posts are in, most common first: "Dallas, Fort Worth & Austin"
      const counts = {};
      g.items.forEach((i) => { const c = parseVenueLocation(i.location).city; counts[c] = (counts[c] || 0) + 1; });
      const cities = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 3);
      where = joinAnd(cities);
      heading = `${g.name} in ${where}`;
      title = firstThatFits([`${heading}: Reviews${TITLE_SUFFIX}`, `${heading}${TITLE_SUFFIX}`, heading]);
    } else {
      where = g.label;
      const what = g.kind === 'city' && g.city === 'Dallas' ? 'Nightlife, Bars & Restaurants' : 'Bars, Clubs & Restaurants';
      // "Deep Ellum Bars, Clubs & Restaurants (Dallas)" · "Austin Bars, Clubs & Restaurants"
      const named = g.kind === 'city' ? g.city : g.name;
      const inCity = g.kind === 'area' && !g.name.toLowerCase().includes(g.city.toLowerCase()) ? ` (${g.city})` : '';
      heading = `${named} ${what}${inCity}`;
      title = firstThatFits([`${heading}: Reviews${TITLE_SUFFIX}`, `${heading}${TITLE_SUFFIX}`, `${named} Bars & Restaurants${inCity}${TITLE_SUFFIX}`, heading]);
    }
    const sample = joinAnd(venues.slice(0, 3), 'and').replace(/\.+$/, '');
    const intro = `${n} community review${n === 1 ? '' : 's'} of ${g.kind === 'topic' ? g.name.split(':')[0] : 'spots'} in ${where}, written by people who actually went — ${featureText}. Including ${sample}.`;
    const editorial = HUB_EDITORIAL[g.slug] || '';
    hubs.push({
      ...g, where, heading, title, intro, editorial,
      description: clip(editorial ? `${editorial} ${intro}` : intro, 155),
      path: `/duma/${g.slug}`,
      // A hub of nothing but short posts adds little on its own
      indexable: g.items.some(i => !isThinPerspective(i)),
    });
  });
  const order = { area: 0, city: 1, topic: 2 };
  return hubs.sort((a, b) => (order[a.kind] - order[b.kind]) || (b.items.length - a.items.length) || a.name.localeCompare(b.name));
}

// ---- Old and shortened Duma addresses ---------------------------------------------
// Posts removed as duplicates → the id of the post that replaced them.
export const REPLACED_POSTS = {
  '6b16d0cdbb5ae3a7bde3c8f8': '6b15c3702bba8aa7be349902', // second Cash Cow review
  '6b16f2b79b0f8c3e63ecbd0e': '6ad2a3e9ef2e8ceda3d3f5ab', // second Round Two review (its only location is 821 W Davis St)
};

// Other names a hub answers to: "bishop-arts-dallas", "uptown", "dallas-tx", "weeknights-in-dallas"
const hubAliases = (hub) => {
  if (hub.kind === 'city') return [`${hub.slug}-tx`, `${hub.slug}-texas`];
  if (hub.kind === 'area') {
    const city = cityHubSlug(hub.city);
    return [`${hub.slug}-${city}`, `${hub.slug}-in-${city}`, slugify(hub.name), hub.slug.replace(new RegExp(`-${city}$`), '')];
  }
  const cities = [...new Set(hub.items.map(i => cityHubSlug(parseVenueLocation(i.location).city)))];
  return cities.flatMap(c => [`${hub.slug}-in-${c}`, `${hub.slug}-${c}`]);
};

/**
 * The live path for a /duma address that isn't a page itself, or null when nothing matches
 * (api/render.js answers 301 or 404). Always the final URL, so a redirect is a single hop:
 *   a removed duplicate            → the review that replaced it
 *   /duma/neighborhood/<hub>       → /duma/<hub>
 *   /duma/<hub>-<city>             → /duma/<hub>
 *   /duma/<review slug, no id>     → the review
 */
export function dumaRedirect(path, posts) {
  const parts = String(path || '').toLowerCase().split('/').filter(Boolean);
  if (parts[0] !== 'duma' || parts.length < 2 || parts.length > 3) return null;
  if (parts.length === 3 && !/^(neighborhoods?|areas?|city|cities|topics?|vibes?|hubs?)$/.test(parts[1])) return null;
  const slug = parts[parts.length - 1];

  const id = idFromParam(slug);
  if (id) {
    const post = (posts || []).find(p => itemKey(p) === (REPLACED_POSTS[id] || id));
    return post ? perspectivePath(post) : null;
  }

  const hubs = dumaHubs(posts);
  const exact = hubs.find(h => h.slug === slug);
  if (exact) return exact.path;
  const named = hubs.filter(h => hubAliases(h).includes(slug));
  if (named.length) return named.length === 1 ? named[0].path : null; // "downtown" could be Dallas or Austin

  const matches = (posts || []).filter((p) => {
    const words = perspectivePath(p).slice('/duma/'.length, -25); // without "-<id>"
    return words && (words === slug || words === `${slug}-review`);
  });
  // Several reviews of one venue: the full one first, then the newest
  matches.sort((a, b) => (isThinPerspective(a) - isThinPerspective(b)) || ((validDate(b.createdAt) || 0) - (validDate(a.createdAt) || 0)));
  return matches.length ? perspectivePath(matches[0]) : null;
}

// Hand-written openings for the core hubs (plan step 4). General, checkable facts about the
// place or scene only — anything about a specific venue comes from the reviews themselves.
export const HUB_EDITORIAL = {
  'deep-ellum': 'Deep Ellum, just east of Downtown Dallas, is the city’s long-running live-music and nightlife district: blocks of bars, clubs, music venues and murals along Elm, Main and Commerce Streets, close enough together that a night out usually means walking between spots.',
  'bishop-arts': 'The Bishop Arts District in North Oak Cliff is a walkable pocket of independent restaurants, bars, boutiques and galleries southwest of Downtown Dallas, where an evening often starts with dinner and moves on to drinks and dancing nearby.',
  afrobeats: 'Where to hear Afrobeats, amapiano and Afro-house in Texas: lounges, hookah spots and club nights reviewed by members who went, with the night, the crowd and the cost they found.',
  'latin-nights': 'Reggaeton, salsa, bachata and cumbia nights in Texas, from weeknight dance lessons to late club floors, reviewed by members who went.',
  weeknights: 'Not every good night out happens on a Saturday. These are the spots members went to on Monday-to-Thursday nights: dance lessons, industry nights, specials and easier crowds.',
};

/**
 * The guide part of a hub page: up to `limit` "top picks" (full reviews first) with the
 * review's own verdict sentence and practical facts, plus an "at a glance" table when at
 * least two picks have a best night, cover or dress code. Nothing here is invented: an empty
 * field stays empty.
 */
export function hubGuide(hub, limit = 8) {
  const full = hub.items.filter(i => !isThinPerspective(i));
  const pool = full.length >= 2 ? full : hub.items;
  const picks = pool.slice(0, limit).map((item) => {
    const place = parseVenueLocation(item.location) || {};
    const text = bodyOf(item);
    const fields = Object.fromEntries(practicalRows(item).map(r => [r.key, r.value]));
    const pulled = practicalFacts(text);
    // A pulled fact is "no cover" or "$20 cover"; shown as "Cover: none" / "Cover: $20"
    const pulledCover = (pulled.find(f => /cover/.test(f)) || '').replace(/^no cover$/, 'none').replace(/ cover$/, '');
    const cover = fields.cover || pulledCover;
    const dressCode = fields.dressCode || (pulled.find(f => /dress code/.test(f)) || '');
    const facts = [
      fields.bestNight && `Best night: ${fields.bestNight}`,
      cover && `Cover: ${cover}`,
      fields.age || pulled.find(f => /^\d\d\+$/.test(f)),
      dressCode && (fields.dressCode ? `Dress code: ${dressCode}` : dressCode.replace(/^./, c => c.toUpperCase())),
      fields.music && `Music: ${fields.music}`,
    ].filter(Boolean).slice(0, 4);
    return {
      id: itemKey(item),
      href: perspectivePath(item),
      venue: place.venue || clip(item.prompt, 60),
      where: shortPlace(place),
      rating: normalizeRating(item.rating),
      verdict: clip(verdictSentence(text), 240),
      facts,
      glance: { bestNight: fields.bestNight || '', cover: cover ? cover.replace(/^./, c => c.toUpperCase()) : '', dressCode: dressCode ? dressCode.replace(/^./, c => c.toUpperCase()) : '' },
    };
  });
  const withGlance = picks.filter(p => p.glance.bestNight || p.glance.cover || p.glance.dressCode);
  return { picks, glance: withGlance.length >= 2 ? withGlance : [] };
}

/** The hubs a post belongs to, area first ("Deep Ellum", then "Dallas", then topics). */
export const hubsForPost = (hubs, id) => (hubs || []).filter(h => h.items.some(i => itemKey(i) === String(id)));

/** CollectionPage + ItemList + BreadcrumbList JSON-LD for a hub, safe inside <script>. */
export function hubJsonLd(hub) {
  const url = `${SITE}${hub.path}`;
  return JSON.stringify([
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: hub.heading,
      description: hub.description,
      url,
      isPartOf: { '@type': 'WebSite', name: BRAND, url: SITE },
      publisher: { '@id': ORG_ID },
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: hub.items.slice(0, 30).map((i, idx) => ({
          '@type': 'ListItem', position: idx + 1, url: `${SITE}${perspectivePath(i)}`, name: parseVenueLocation(i.location).venue,
        })),
      },
    },
    breadcrumbs([{ name: 'The Duma', path: '/duma' }, { name: hub.where || hub.name, path: hub.path }]),
  ]).replace(/</g, '\\u003c');
}

const breadcrumbs = (trail) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map((t, idx) => ({ '@type': 'ListItem', position: idx + 1, name: t.name, item: `${SITE}${t.path}` })),
});

/** BreadcrumbList for a post page: The Duma › [Deep Ellum] › [Venue]. `hub` may be null. */
export const postBreadcrumbJsonLd = (seo, hub) => JSON.stringify(breadcrumbs([
  { name: 'The Duma', path: '/duma' },
  ...(hub ? [{ name: hub.where || hub.name, path: hub.path }] : []),
  { name: clip(seo.heading, 80), path: seo.path },
])).replace(/</g, '\\u003c');

// ---- Store link ---------------------------------------------------------------------
// Duma → store links are NOT utm-tagged: this site and themajorities.com share one GA4
// property with cross-domain measurement, and a utm tag on a link between them starts a new
// session credited to "duma / referral", taking the credit away from the real source (e.g.
// Google organic). Clicks are counted with the duma_store_click event instead (utils/pixels.js).

/** "Bishop Arts" → "bishop-arts", for the duma_where parameter of duma_store_click. */
export const dumaWhereTag = (where) => (where ? slugify(String(where), 60) : '');

// Small callout from going-out pages to the travel-size bundle on the store.
export const STORE_CALLOUT = {
  href: 'https://themajorities.com/products/the-majorities-3-bottle-hair-routine-bundle-individual-bottles',
  linkText: '3-Bottle Hair Routine Bundle',
  lead: (where) => `Heading out${where ? ` in ${where}` : ''}? Keep your look fresh with our`,
  tail: ' — shampoo, conditioner and hair oil in 100 ml travel sizes that fit in a clutch or carry-on.',
};

// ---- "Before you go" ------------------------------------------------------------------
// Practical facts the author adds in Edit post (stored as item.practical; see the backend's
// lib/practical.js). Shown as a box on the review page, an FAQ, and in the search snippet.
export const PRACTICAL_FIELDS = [
  ['visitedAt', 'Visited'],
  ['bestNight', 'Best night'],
  ['cover', 'Cover'],
  ['dressCode', 'Dress code'],
  ['age', 'Age'],
  ['parking', 'Parking'],
  ['reservations', 'Reservations & line'],
  ['music', 'Music'],
  ['food', 'Food'],
  ['goodFor', 'Good for'],
];

/** "2026-12-19" → "Dec 19, 2026" (UTC, so it never shifts a day); '' when not a date. */
export function formatVisitDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** The filled-in facts, in display order: [{ key, label, value }]. */
export function practicalRows(item) {
  const p = item && item.practical && typeof item.practical === 'object' ? item.practical : {};
  return PRACTICAL_FIELDS
    .map(([key, label]) => {
      const raw = typeof p[key] === 'string' ? p[key].replace(/\s+/g, ' ').trim() : '';
      const value = key === 'visitedAt' ? formatVisitDate(raw) : raw;
      return value ? { key, label, value } : null;
    })
    .filter(Boolean);
}

/** Plain-text questions the facts answer ("Is there a cover at X?"). Only for facts that are filled in. */
export function practicalFaq(item, venue) {
  const name = venue || 'this spot';
  const f = Object.fromEntries(practicalRows(item).map(r => [r.key, r.value]));
  return [
    f.cover && { q: `Is there a cover charge at ${name}?`, a: f.cover },
    f.dressCode && { q: `What's the dress code at ${name}?`, a: f.dressCode },
    f.bestNight && { q: `What's the best night to go to ${name}?`, a: f.bestNight },
    f.age && { q: `How old do you have to be to get into ${name}?`, a: f.age },
    f.parking && { q: `Where do you park for ${name}?`, a: f.parking },
    f.reservations && { q: `Do you need a reservation at ${name}?`, a: f.reservations },
  ].filter(Boolean);
}

// Snippet facts from the author's fields ("Cover: $20 at the door"), kept short
function practicalSnippetFacts(item) {
  const f = Object.fromEntries(practicalRows(item).map(r => [r.key, r.value]));
  const short = (v) => clip(v, 40);
  return [
    f.cover && `Cover: ${short(f.cover)}`,
    f.age && short(f.age),
    f.dressCode && `Dress code: ${short(f.dressCode)}`,
    f.bestNight && `Best night: ${short(f.bestNight)}`,
  ].filter(Boolean);
}

// Practical facts a searcher wants in the snippet, pulled only from what the review says
// ("$20 cover", "18+", "BYOB"). Nothing is guessed: a fact the text doesn't state is left out.
const PRACTICAL_FACTS = [
  [/\bno cover\b|\bfree (?:entry|to get in)\b/i, () => 'no cover'],
  [/\$\s?(\d{1,3})\s*(?:cover\b|to get in\b|at the door\b|entry\b)|\bcover(?: charge)?[^.$]{0,40}\$\s?(\d{1,3})\b|\bcosts \$\s?(\d{1,3}) to get in\b/i, (m) => `$${m[1] || m[2] || m[3]} cover`],
  [/\b(18|21)\s*(?:and up|&\s*up|\+)/i, (m) => `${m[1]}+`],
  [/\bno (?:strict |real )?dress code\b/i, () => 'no strict dress code'],
  [/\bBYOB\b/, () => 'BYOB'],
  [/\bvalet\b/i, () => 'valet parking'],
  [/\bfree parking\b/i, () => 'free parking'],
  [/\bbeers? (?:are|is|was|were|for|at|running around|around) \$\s?(\d{1,2})\b|\$\s?(\d{1,2}) beers?\b|\ba beer for \$\s?(\d{1,2})\b/i, (m) => `beers about $${m[1] || m[2] || m[3]}`],
];
export const practicalFacts = (text) => {
  const t = String(text || '');
  const facts = [...new Set(PRACTICAL_FACTS.map(([re, label]) => { const m = re.exec(t); return m ? label(m) : null; }).filter(Boolean))];
  // A stated price wins over a "no cover" mention elsewhere (e.g. "no cover before 10, $20 after")
  return facts.some(f => /^\$\d+ cover$/.test(f)) ? facts.filter(f => f !== 'no cover') : facts;
};

// The sentence that says who a place is for ("It is best for…", "…stands out as…"), else the
// opening. Strongest wording first, so "best for a mature crowd" beats "perfect for a 4 AM romance".
const VERDICTS = [
  /\b(?:best for|works best for|ideal for)\b/i,
  /\b(?:stands out|must[- ]visit|best[- ]kept|go-to)\b/i,
  /(?<!\bnot )\bthe best\b|\bone of the (?:best|top)\b/i,
  /\b(?:perfect|ideal) (?:spot|place)\b|\bworth (?:it|checking|a visit|the trip)\b/i,
];
const sentencesOf = (text) => String(text || '')
  .split(/\n+/)
  .map(line => line.replace(/\s+/g, ' ').trim())
  // A heading line such as "Crafty Crab - 340 Singleton Blvd, Dallas" isn't a sentence
  .filter((line, i, lines) => line && !(lines.length > 1 && line.length < 90 && !/[.!?…)]$/.test(line) && /\d/.test(line)))
  .flatMap(line => line.split(/(?<=[.!?)])\s+(?=[A-Z0-9“"(])/))
  .filter(Boolean);
export function verdictSentence(text) {
  const sentences = sentencesOf(text);
  if (!sentences.length) return '';
  for (const re of VERDICTS) {
    const hit = sentences.find(x => re.test(x) && x.length >= 45 && !/:$/.test(x));
    if (hit) return hit;
  }
  // A very short opening ("Dominican Restaurant & Lounge.") says little on its own
  return sentences[0].length < 45 && sentences[1] ? `${sentences[0]} ${sentences[1]}` : sentences[0];
}

/**
 * Search snippet for a review: the verdict sentence plus the practical facts it states
 * ("…the perfect late-night destination. $20 cover, BYOB."), at most 155 characters.
 * The facts always fit; the sentence is shortened to make room.
 */
export function reviewDescription(text, max = 155, item = null) {
  const verdict = verdictSentence(text);
  const fromFields = item ? practicalSnippetFacts(item) : [];
  const facts = fromFields.length ? fromFields : practicalFacts(text);
  if (!facts.length) return clip(verdict || text, max);
  const tail = `${facts.join(fromFields.length ? ' · ' : ', ').replace(/^./, c => c.toUpperCase())}.`.replace(/\.\.$/, '.');
  if (!verdict) return clip(tail, max);
  return `${clip(verdict, max - tail.length - 1)} ${tail}`;
}

/**
 * Everything the /duma/:id page needs for search: <title>, description,
 * heading + subtitle and the JSON-LD block (already serialised and safe to put
 * inside a <script> tag).
 */
export function perspectiveSeo(item, id, posts = null) {
  const prompt = item.prompt || 'A perspective from The Majorities';
  const text = item.response || item.reason || item.desc || '';
  const place = parseVenueLocation(item.location);
  const venue = place && place.venue ? clip(place.venue, 80) : null;
  const rating = normalizeRating(item.rating);
  const where = venue ? placeLabel(place) : null;
  const path = perspectivePath(item, id);
  const url = `${SITE}${path}`;
  const published = validDate(item.createdAt) || validDate(item.updatedAt);
  const modified = validDate(item.updatedAt || item.editedAt) || published;
  const author = { '@type': 'Person', name: publicAuthorName(item) };
  const dates = {
    ...(published ? { datePublished: published.toISOString() } : {}),
    ...(modified ? { dateModified: modified.toISOString() } : {}),
  };

  // "[Venue] ([Neighborhood], [City]) Review: Cover, Music & Vibe | The Majorities", shortened to fit
  const reviewName = venue ? `${venue}${where ? ` (${where})` : ''} Review` : null;
  const features = reviewFeatures(text);
  const title = venue
    ? firstThatFits([
      // The topic words beat the brand suffix (Google shows the site name on its own anyway)
      ...(features.length ? [
        `${reviewName}: ${joinAnd([...features.slice(0, 2), 'Vibe'])}${TITLE_SUFFIX}`,
        `${reviewName}: ${joinAnd([...features.slice(0, 2), 'Vibe'])}`,
        `${reviewName}: ${joinAnd([features[0], 'Vibe'])}${TITLE_SUFFIX}`,
        `${reviewName}: ${joinAnd([features[0], 'Vibe'])}`,
      ] : []),
      `${reviewName}${TITLE_SUFFIX}`,
      reviewName,
    ])
    : `${clip(prompt, 60)}${TITLE_SUFFIX}`;
  const description = (venue ? reviewDescription(text, 155, item) : clip(text, 155))
    || (venue ? `Read a community review of ${venue}${where ? ` in ${where}` : ''} on ${BRAND}.` : '');

  let jsonLd;
  if (venue) {
    const address = {
      '@type': 'PostalAddress',
      ...(place.streetAddress ? { streetAddress: place.streetAddress } : {}),
      ...(place.city ? { addressLocality: place.city } : {}),
      ...(place.region ? { addressRegion: place.region } : {}),
      ...(place.postalCode ? { postalCode: place.postalCode } : {}),
      ...(place.country ? { addressCountry: place.country } : {}),
    };
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Review',
      name: reviewName,
      itemReviewed: {
        '@type': 'LocalBusiness',
        name: venue,
        ...(Object.keys(address).length > 1 ? { address } : {}),
        // Only when 2+ members rated this venue (see venueAggregateRating)
        ...(posts && venueAggregateRating(posts, item) ? { aggregateRating: venueAggregateRating(posts, item) } : {}),
      },
      // Only rated posts carry reviewRating; unrated reviews stay valid without it
      ...(rating ? { reviewRating: { '@type': 'Rating', ratingValue: rating, bestRating: 5, worstRating: 1 } } : {}),
      author,
      reviewBody: clip(text, 5000),
      url,
      mainEntityOfPage: url,
      publisher: { '@id': ORG_ID },
      ...dates,
    };
  } else {
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: clip(prompt, 110),
      articleBody: clip(text, 5000),
      author,
      publisher: { '@id': ORG_ID },
      mainEntityOfPage: url,
      ...dates,
    };
  }

  return {
    title,
    description,
    heading: reviewName || prompt,
    subtitle: venue ? prompt : null,
    path,
    place: venue ? place : null,
    rating,
    thin: isThinPerspective(item),
    practical: venue ? practicalRows(item) : [],
    faq: venue ? practicalFaq(item, venue) : [],
    canonical: url,
    text,
    jsonLd: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
  };
}
