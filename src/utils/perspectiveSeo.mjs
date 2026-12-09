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
// Review-page titles end with the section name so they read as a local-search result
const SECTION = 'The Duma';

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

const bodyOf = (item) => item.response || item.reason || item.desc || '';
export const countWords = (text) => String(text || '').trim().split(/\s+/).filter(Boolean).length;

/** True for pages that should not be indexed yet: "General Post" entries or fewer than MIN_INDEX_WORDS words. */
export const isThinPerspective = (item) => {
  // "General Post" only counts as generic when there is no venue to title the page with
  // (a venue review whose prompt happens to be "General Post" is titled by its venue).
  const place = parseVenueLocation(item.location);
  const genericTitle = /^\s*general post\s*$/i.test(String(item.prompt || '')) && !(place && place.venue);
  return genericTitle || countWords(bodyOf(item)) < MIN_INDEX_WORDS;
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
      venue: clip(p.venue, 80),
      cityState: p.cityState || p.city || null,
      sameCity: Boolean(city && p.city && p.city.toLowerCase() === city.toLowerCase()),
      at: validDate(c.createdAt || c.updatedAt) ? validDate(c.createdAt || c.updatedAt).getTime() : 0,
    });
  });
  rows.sort((a, b) => (b.sameCity - a.sameCity) || (b.at - a.at));
  return rows.slice(0, limit).map(({ id: rid, venue, cityState }) => ({
    id: rid, venue, cityState, href: `/duma/${rid}`,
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

/**
 * Everything the /duma/:id page needs for search: <title>, description,
 * heading + subtitle and the JSON-LD block (already serialised and safe to put
 * inside a <script> tag).
 */
export function perspectiveSeo(item, id) {
  const prompt = item.prompt || 'A perspective from The Majorities';
  const text = item.response || item.reason || item.desc || '';
  const place = parseVenueLocation(item.location);
  const venue = place && place.venue ? clip(place.venue, 80) : null;
  const rating = normalizeRating(item.rating);
  const cityState = venue ? place.cityState : null;
  const url = `${SITE}/duma/${id}`;
  const published = validDate(item.createdAt) || validDate(item.updatedAt);
  const modified = validDate(item.updatedAt || item.editedAt) || published;
  const author = { '@type': 'Person', name: publicAuthorName(item) };
  const dates = {
    ...(published ? { datePublished: published.toISOString() } : {}),
    ...(modified ? { dateModified: modified.toISOString() } : {}),
  };

  // "[Venue] Review — [City] | The Duma" (city only: the location field has no neighborhood)
  const reviewName = venue ? `${venue} Review${place.city ? ` — ${place.city}` : ''}` : null;
  const title = venue
    ? `${reviewName} | ${SECTION}`
    : `${clip(prompt, 60)} | ${BRAND}`;
  const description = clip(text, 155)
    || (venue ? `Read a community review of ${venue}${cityState ? ` in ${cityState}` : ''} on ${BRAND}.` : '');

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
    heading: venue || prompt,
    subtitle: venue ? prompt : null,
    place: venue ? place : null,
    rating,
    thin: isThinPerspective(item),
    canonical: url,
    text,
    jsonLd: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
  };
}
