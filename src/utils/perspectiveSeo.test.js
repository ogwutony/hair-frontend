import {
  dumaHubs, hubsForPost, idFromParam, neighborhoodOf, normalizeRating, parseVenueLocation, perspectiveLinkText,
  perspectivePath, perspectiveSeo, placeLabel, practicalFacts, relatedPerspectives, reviewDescription, slugify,
  STORE_CALLOUT, hubGuide, isThinPerspective, practicalFaq, practicalRows, verdictSentence, withDumaUtm,
} from './perspectiveSeo.mjs';

describe('parseVenueLocation', () => {
  test.each([
    ['Las Flamas Mexican Kitchen, 13937 North Central Expressway, Dallas, Texas, United States', 'Las Flamas Mexican Kitchen', 'Dallas, TX', '13937 North Central Expressway', null],
    ['Sporting Club, 2516 Florence St Ste C, Dallas, TX 75204, USA', 'Sporting Club', 'Dallas, TX', '2516 Florence St Ste C', '75204'],
    ['Mavericks Dance Hall, 5866 Grandscape Blvd, The Colony, TX 75056', 'Mavericks Dance Hall', 'The Colony, TX', '5866 Grandscape Blvd', '75056'],
    ['Pangea Trinity Groves, 3011 Gulden Ln, Suite 110, Dallas, TX 75212', 'Pangea Trinity Groves', 'Dallas, TX', '3011 Gulden Ln, Suite 110', '75212'],
    // venue and street run together without a comma
    ['Avalon Lounge15107 Addison Rd, Addison, TX 75001', 'Avalon Lounge', 'Addison, TX', '15107 Addison Rd', '75001'],
    ['Cash Cow 402 N Good Latimer Expy, Dallas, TX 75204', 'Cash Cow', 'Dallas, TX', '402 N Good Latimer Expy', '75204'],
  ])('%s', (location, venue, cityState, streetAddress, postalCode) => {
    expect(parseVenueLocation(location)).toMatchObject({ venue, cityState, streetAddress, postalCode });
  });

  test('a street address alone has no venue', () => {
    expect(parseVenueLocation('105 W Exchange Ave, Fort Worth, TX 76164, USA')).toMatchObject({ venue: null, cityState: 'Fort Worth, TX' });
  });

  test('a city alone has no venue', () => {
    expect(parseVenueLocation('Dallas, TX, USA')).toMatchObject({ venue: null, cityState: 'Dallas, TX' });
    expect(parseVenueLocation('Dallas,Tx')).toMatchObject({ venue: null, cityState: 'Dallas, TX' });
    expect(parseVenueLocation('New York')).toBeNull();
    expect(parseVenueLocation('')).toBeNull();
  });

  test('outside the US keeps the venue without a city/state', () => {
    expect(parseVenueLocation('Café Kitsuné, 51 Galerie de Montpensier, Paris, France')).toMatchObject({ venue: 'Café Kitsuné', cityState: null });
  });
});

describe('perspectiveSeo', () => {
  const base = {
    _id: 'a'.repeat(24),
    prompt: "What's the best restaurant or local hidden gem you've eaten at recently?",
    response: '  Great tacos.\n\nAnd   a DJ.  ',
    submittedBy: 'someone@example.com',
    createdAt: '2026-11-01T12:00:00.000Z',
  };

  test('venue title, headings and Review JSON-LD when there is a location', () => {
    const seo = perspectiveSeo({ ...base, location: 'Las Flamas Mexican Kitchen, 13937 North Central Expressway, Dallas, Texas, United States' }, base._id);
    expect(seo.title).toBe('Las Flamas Mexican Kitchen (Dallas, TX) Review: Music, Food & Vibe');
    expect(seo.description).toBe('Great tacos. And a DJ.');
    expect(seo.heading).toBe('Las Flamas Mexican Kitchen (Dallas, TX) Review');
    expect(seo.path).toBe(`/duma/las-flamas-mexican-kitchen-dallas-review-${base._id}`);
    expect(seo.canonical).toBe(`https://community.themajorities.com${seo.path}`);
    expect(seo.subtitle).toBe(base.prompt);
    const ld = JSON.parse(seo.jsonLd);
    expect(ld['@type']).toBe('Review');
    expect(ld.itemReviewed).toEqual({
      '@type': 'LocalBusiness',
      name: 'Las Flamas Mexican Kitchen',
      address: { '@type': 'PostalAddress', streetAddress: '13937 North Central Expressway', addressLocality: 'Dallas', addressRegion: 'TX', addressCountry: 'US' },
    });
    expect(ld.author).toEqual({ '@type': 'Person', name: 'someone' }); // never the email
    expect(ld.datePublished).toBe(base.createdAt);
    expect(ld.reviewBody).toBe('Great tacos. And a DJ.');
  });

  test('venue without city/state', () => {
    const seo = perspectiveSeo({ ...base, location: 'Café Kitsuné, 51 Galerie de Montpensier, Paris, France' }, base._id);
    expect(seo.title).toBe('Café Kitsuné Review: Music, Food & Vibe | The Majorities');
  });

  test('falls back to the prompt when there is no venue', () => {
    for (const location of [undefined, 'Dallas, TX, USA']) {
      const seo = perspectiveSeo({ ...base, location }, base._id);
      expect(seo.title).toBe(`${base.prompt.slice(0, 59).trimEnd()}… | The Majorities`);
      expect(seo.heading).toBe(base.prompt);
      expect(seo.subtitle).toBeNull();
      expect(JSON.parse(seo.jsonLd)['@type']).toBe('Article');
    }
  });

  test('JSON-LD is safe inside a <script> tag', () => {
    const seo = perspectiveSeo({ ...base, response: '</script><script>alert(1)</script>', location: 'Bar W, 2926 Maple Ave, Dallas, TX 75201, USA' }, base._id);
    expect(seo.jsonLd).not.toContain('<');
  });
});

describe('star ratings', () => {
  const venuePost = {
    _id: 'b'.repeat(24),
    prompt: "Share your top bar or cocktail lounge recommendation. What's the go-to drink there?",
    response: 'Espresso martinis all night.',
    submittedBy: 'someone@example.com',
    createdAt: '2026-11-01T12:00:00.000Z',
    location: 'Bar W, 2926 Maple Ave, Dallas, TX 75201, USA',
  };

  test('normalizeRating keeps whole numbers 1–5 and drops everything else', () => {
    expect([1, 2, 3, 4, 5, '4'].map(normalizeRating)).toEqual([1, 2, 3, 4, 5, 4]);
    for (const v of [null, undefined, '', 0, 6, -1, 3.5, '3.5', 'five', NaN, true, {}]) expect(normalizeRating(v)).toBeNull();
  });

  test('a rated venue review includes reviewRating', () => {
    const seo = perspectiveSeo({ ...venuePost, rating: 4 }, venuePost._id);
    expect(seo.rating).toBe(4);
    expect(JSON.parse(seo.jsonLd).reviewRating).toEqual({ '@type': 'Rating', ratingValue: 4, bestRating: 5, worstRating: 1 });
  });

  test.each([null, undefined, 0, 7, 2.5, 'great'])('an unrated venue review (rating %p) omits reviewRating', (rating) => {
    const seo = perspectiveSeo({ ...venuePost, rating }, venuePost._id);
    const ld = JSON.parse(seo.jsonLd);
    expect(seo.rating).toBeNull();
    expect(ld['@type']).toBe('Review');
    expect(ld).not.toHaveProperty('reviewRating');
    expect(ld.itemReviewed.name).toBe('Bar W');
  });

  test('a rating on a post without a venue never adds reviewRating to the Article schema', () => {
    const ld = JSON.parse(perspectiveSeo({ ...venuePost, location: 'Dallas, TX, USA', rating: 5 }, venuePost._id).jsonLd);
    expect(ld['@type']).toBe('Article');
    expect(ld).not.toHaveProperty('reviewRating');
  });
});

describe('neighborhoods', () => {
  test.each([
    ['Cash Cow, 402 North Good-Latimer Expressway, Dallas, Texas, United States', 'Deep Ellum', 'Deep Ellum, Dallas'],
    ['Nowhere Deep Ellum, 2826 Elm St, Dallas, TX 75226, USA', 'Deep Ellum', 'Deep Ellum, Dallas'],
    ['Halcyon, 2900 Greenville Avenue, Dallas, Texas, United States', 'Lower Greenville', 'Lower Greenville, Dallas'],
    ['Marlowe Lounge, 2912 McKinney Ave, Dallas, TX 75204', 'Uptown', 'Uptown, Dallas'],
    ['Round Two, 821 W Davis St, Dallas, TX 75208, USA', 'Bishop Arts', 'Bishop Arts, Dallas'],
    ['Crafty Crab, 340 Singleton Blvd, Dallas, TX 75212, USA', 'Trinity Groves', 'Trinity Groves, Dallas'],
    ['Catbird, 1401 Elm St, Dallas, TX 75201, USA', 'Downtown Dallas', 'Downtown Dallas'],
    ["Bronc's Tack Room, 115 W Exchange Ave, Fort Worth, TX 76164, USA", 'Fort Worth Stockyards', 'Fort Worth Stockyards'],
    ['The Lucky Duck, 1300 E 6th St, Austin, TX 78702, USA', 'East Austin', 'East Austin'],
    ['Avalon Lounge15107 Addison Rd, Addison, TX 75001', null, 'Addison, TX'],
    ['Sporting Club, 2516 Florence St Ste C, Dallas, TX 75204, USA', null, 'Dallas, TX'],
  ])('%s', (location, hood, label) => {
    const place = parseVenueLocation(location);
    expect((neighborhoodOf(place) || {}).name || null).toBe(hood);
    expect(placeLabel(place)).toBe(label);
  });
});

describe('keyword URLs and link text', () => {
  const id = '6b15c3702bba8aa7be349902';
  const cashCow = { _id: id, prompt: "What's your go-to date night spot?", location: 'Cash Cow, 402 North Good-Latimer Expressway, Dallas, Texas, United States', response: 'x' };

  test('post path has venue, neighborhood, city and the id', () => {
    expect(perspectivePath(cashCow)).toBe(`/duma/cash-cow-deep-ellum-dallas-review-${id}`);
    // words already in the venue name are not repeated
    expect(perspectivePath({ ...cashCow, location: 'Nowhere Deep Ellum, 2826 Elm St, Dallas, TX 75226, USA' })).toBe(`/duma/nowhere-deep-ellum-dallas-review-${id}`);
    expect(perspectivePath({ ...cashCow, location: 'Mayfair Austin, 501 W 6th St Ste. 300, Austin, TX 78701, USA' })).toBe(`/duma/mayfair-austin-downtown-austin-review-${id}`);
    // no venue: the prompt; "General Post" adds nothing
    expect(perspectivePath({ ...cashCow, location: 'Dallas, TX, USA' })).toBe(`/duma/whats-your-go-to-date-night-spot-${id}`);
    expect(perspectivePath({ _id: id, prompt: 'General Post' })).toBe(`/duma/${id}`);
  });

  test('idFromParam reads the id off the end; hub slugs have none', () => {
    expect(idFromParam(`cash-cow-deep-ellum-dallas-review-${id}`)).toBe(id);
    expect(idFromParam(id)).toBe(id);
    expect(idFromParam('deep-ellum')).toBeNull();
    expect(idFromParam(`x${id}`)).toBeNull();
  });

  test('slugify', () => {
    expect(slugify("Kilmac’s & Soirée Café")).toBe('kilmacs-and-soiree-cafe');
    expect(slugify('one two three four', 12)).toBe('one-two');
  });

  test('anchor text names the venue and neighborhood', () => {
    expect(perspectiveLinkText(cashCow)).toBe('Read the Cash Cow Deep Ellum review →');
    expect(perspectiveLinkText({ ...cashCow, location: 'The Betty, 510 Rio Grande St, Austin, TX 78701, USA' })).toBe('Read The Betty Downtown Austin review →');
    expect(perspectiveLinkText({ ...cashCow, location: 'Dallas, TX, USA' })).toBe("Read the full answer: What's your go-to date night spot? →");
    expect(perspectiveLinkText({ prompt: 'General Post' })).toBe('Read the full post →');
  });

  test('titles name the neighborhood and what the review covers, within 70 characters', () => {
    const seo = perspectiveSeo({ ...cashCow, response: 'No cover before 10, the dress code is strict, and the DJ played Afrobeats.' }, id);
    expect(seo.title).toBe('Cash Cow (Deep Ellum, Dallas) Review: Cover, Dress Code & Vibe');
    expect(seo.title.length).toBeLessThanOrEqual(70);
    expect(perspectiveSeo({ ...cashCow, response: 'Nice place.' }, id).title).toBe('Cash Cow (Deep Ellum, Dallas) Review | The Majorities');
  });

  test('related links use the keyword URL', () => {
    const long = 'word '.repeat(160);
    const other = { _id: 'c'.repeat(24), location: 'Armoury D.E., 2714 Elm St, Dallas, TX 75226, USA', response: long };
    expect(relatedPerspectives([other], cashCow, id)).toEqual([
      { id: other._id, venue: 'Armoury D.E.', cityState: 'Deep Ellum, Dallas', href: `/duma/armoury-d-e-deep-ellum-dallas-review-${other._id}`, label: 'Armoury D.E. Review — Deep Ellum, Dallas' },
    ]);
  });
});

describe('dumaHubs', () => {
  const long = 'We went for the music and drinks. '.repeat(30);
  const post = (n, location, extra = {}) => ({ _id: String(n).repeat(24).slice(0, 24), prompt: "Share your top bar or cocktail lounge recommendation.", location, response: long, createdAt: `2026-11-0${n}T00:00:00Z`, ...extra });
  const posts = [
    post(1, 'Nowhere Deep Ellum, 2826 Elm St, Dallas, TX 75226, USA'),
    post(2, 'Armoury D.E., 2714 Elm St, Dallas, TX 75226, USA'),
    post(3, 'Avalon Lounge15107 Addison Rd, Addison, TX 75001', { prompt: "What's your go-to date night spot?" }),
    post(4, 'Mavericks Dance Hall, 5866 Grandscape Blvd, The Colony, TX 75056'),
    post(5, "Cowboys Dancehall Dallas, 10310 Technology Boulevard, Dallas, Texas, United States"),
    post(6, 'Dallas, TX, USA'), // no venue: never in a hub
  ];
  const hubs = dumaHubs(posts);
  const bySlug = Object.fromEntries(hubs.map(h => [h.slug, h]));

  test('builds neighborhood, city and topic hubs with at least two posts', () => {
    expect(Object.keys(bySlug).sort()).toEqual(['bars-and-lounges', 'country-bars-and-dance-halls', 'dallas', 'deep-ellum']);
    expect(bySlug['deep-ellum']).toMatchObject({ kind: 'area', path: '/duma/deep-ellum', heading: 'Deep Ellum Bars, Clubs & Restaurants (Dallas)', indexable: true });
    expect(bySlug['deep-ellum'].items.map(i => i._id[0])).toEqual(['2', '1']); // newest first
    expect(bySlug.dallas.heading).toBe('Dallas Nightlife, Bars & Restaurants');
    expect(bySlug['country-bars-and-dance-halls'].heading).toBe('Country Bars & Dance Halls in Dallas & The Colony');
    hubs.forEach(h => expect(h.title.length).toBeLessThanOrEqual(70));
  });

  test('hubs made only of short posts are not indexable', () => {
    const short = posts.map(p => ({ ...p, response: 'Short.' }));
    expect(dumaHubs(short).every(h => !h.indexable)).toBe(true);
  });

  test('hubsForPost lists the area first', () => {
    expect(hubsForPost(hubs, posts[0]._id).map(h => h.slug)).toEqual(['deep-ellum', 'dallas', 'bars-and-lounges']);
  });
});

describe('feed helpers', () => {
  const { isNightlifePost, cardImage, venueAggregateRating } = require('./perspectiveSeo.mjs');

  test('isNightlifePost keeps venue and street-address posts, drops city-only ones', () => {
    expect(isNightlifePost({ location: 'Cash Cow, 402 N Good Latimer Expy, Dallas, TX 75204' })).toBe(true);
    expect(isNightlifePost({ location: '2711 Elm St, Dallas, TX 75226, USA' })).toBe(true);
    expect(isNightlifePost({ location: 'Dallas, TX, USA' })).toBe(false);
    expect(isNightlifePost({ location: 'Dallas,Tx' })).toBe(false);
    expect(isNightlifePost({})).toBe(false);
  });

  test('cardImage resizes Cloudinary photos and uses a poster frame for videos', () => {
    expect(cardImage({ mediaUrls: ['https://res.cloudinary.com/x/image/upload/v1/a/b.jpg#focus=20,30'] }))
      .toEqual({ src: 'https://res.cloudinary.com/x/image/upload/c_limit,w_720,q_auto,f_auto/v1/a/b.jpg', position: '20% 30%', isVideo: false });
    expect(cardImage({ mediaUrls: ['https://res.cloudinary.com/x/video/upload/v1/clip.mp4'] }).src)
      .toBe('https://res.cloudinary.com/x/video/upload/c_limit,w_720,q_auto,f_auto/v1/clip.jpg');
    expect(cardImage({ mediaUrls: ['https://example.com/clip.mp4'] })).toBeNull();
    expect(cardImage({})).toBeNull();
  });

  test('AggregateRating only when two or more members rated the same venue', () => {
    const at = (rating, location = 'Cash Cow, 402 N Good Latimer Expy, Dallas, TX 75204') => ({ rating, location });
    expect(venueAggregateRating([at(5), at(null)], at(5))).toBeNull();
    expect(venueAggregateRating([at(5), at(4), at(3, 'Bar W, 2926 Maple Ave, Dallas, TX 75201')], at(5)))
      .toEqual({ '@type': 'AggregateRating', ratingValue: 4.5, ratingCount: 2, bestRating: 5, worstRating: 1 });
    const ld = JSON.parse(perspectiveSeo({ _id: 'a'.repeat(24), response: 'x', ...at(5) }, 'a'.repeat(24), [at(5), at(4)]).jsonLd);
    expect(ld.itemReviewed.aggregateRating.ratingValue).toBe(4.5);
  });
});

describe('review search descriptions', () => {
  const xsheesha = 'XSheesha Palace Hookah Lounge is a fantastic Afro-beats lounge. The atmosphere is energetic, with a live DJ and a neon photo wall—perfect for sparking a 4 AM romance. The venue is completely BYOB without any extra fees, with a straightforward $20 cover charge at the door. It is best for a mature crowd that still wants to dance late and keep the night going.';

  test('the verdict sentence plus the practical facts the review states', () => {
    expect(reviewDescription(xsheesha)).toBe('It is best for a mature crowd that still wants to dance late and keep the night going. $20 cover, BYOB.');
  });

  test('facts are only what the text says', () => {
    expect(practicalFacts('It costs $10 to get in. This is an 18 and up bar. Beers are $6 and shots are $7')).toEqual(['$10 cover', '18+', 'beers about $6']);
    expect(practicalFacts('There’s no strict dress code and valet is out front.')).toEqual(['no strict dress code', 'valet parking']);
    expect(practicalFacts('No cover before 10, then a $15 cover at the door.')).toEqual(['$15 cover']);
    expect(practicalFacts('Great music and a friendly crowd.')).toEqual([]);
  });

  test('a heading line, a negated "best" and a sentence ending in a colon are skipped', () => {
    expect(verdictSentence('Crafty Crab - 340 Singleton Blvd, Dallas\nI visited Crafty Crab in Trinity Groves on a Monday, and it was quite an experience!'))
      .toBe('I visited Crafty Crab in Trinity Groves on a Monday, and it was quite an experience!');
    expect(verdictSentence('Round Two is a super fun West Dallas bar arcade with pool tables. It is not the best spot for a solo drinker who wants quiet. Specials that make the cover worth it:'))
      .toBe('Round Two is a super fun West Dallas bar arcade with pool tables.');
  });

  test('always at most 155 characters, with the facts kept whole', () => {
    const long = `${'A very long opening sentence about the place that keeps going and going '.repeat(4)}. No cover and BYOB.`;
    const d = reviewDescription(long);
    expect(d.length).toBeLessThanOrEqual(155);
    expect(d.endsWith('No cover, BYOB.')).toBe(true);
  });
});

describe('Duma → store links', () => {
  test('carry utm tags naming the link and where it was clicked', () => {
    const u = new URL(withDumaUtm('https://themajorities.com/collections/hair-care', 'header'));
    expect(Object.fromEntries(u.searchParams)).toEqual({ utm_source: 'duma', utm_medium: 'referral', utm_campaign: 'header' });
    expect(new URL(STORE_CALLOUT.hrefFor('Bishop Arts')).searchParams.get('utm_content')).toBe('bishop-arts');
    expect(STORE_CALLOUT.hrefFor('Dallas')).toMatch(/^https:\/\/themajorities\.com\/products\/the-majorities-3-bottle-hair-routine-bundle/);
  });
});

describe('"Before you go" facts', () => {
  const item = {
    _id: 'b'.repeat(24), prompt: 'P', response: 'It is best for a mature crowd that still wants to dance late and keep the night going.',
    location: 'XSheesha Palace Hookah Lounge, 3712 Belt Line Rd, Addison, TX 75001',
    practical: { visitedAt: '2026-12-19', cover: '$20 at the door', age: '21+', parking: 'Free lot', junk: 'x' },
  };

  test('rows in display order, with the visit date formatted and unknown keys ignored', () => {
    expect(practicalRows(item)).toEqual([
      { key: 'visitedAt', label: 'Visited', value: 'Dec 19, 2026' },
      { key: 'cover', label: 'Cover', value: '$20 at the door' },
      { key: 'age', label: 'Age', value: '21+' },
      { key: 'parking', label: 'Parking', value: 'Free lot' },
    ]);
    expect(practicalRows({})).toEqual([]);
  });

  test('FAQ only asks what the facts answer', () => {
    expect(practicalFaq(item, 'XSheesha').map(f => f.q)).toEqual([
      'Is there a cover charge at XSheesha?', 'How old do you have to be to get into XSheesha?', 'Where do you park for XSheesha?',
    ]);
  });

  test('the search snippet uses the facts the author entered', () => {
    const seo = perspectiveSeo(item, item._id);
    expect(seo.description).toBe('It is best for a mature crowd that still wants to dance late and keep the night going. Cover: $20 at the door · 21+.');
    expect(seo.practical).toHaveLength(4);
    expect(seo.faq).toHaveLength(3);
  });

  test('facts count toward the words a review needs to be indexed', () => {
    const words = (n) => Array.from({ length: n }, () => 'word').join(' ');
    const base = { _id: 'c'.repeat(24), prompt: 'P', location: item.location, response: words(140) };
    expect(isThinPerspective(base)).toBe(true);
    expect(isThinPerspective({ ...base, practical: { cover: 'Twenty dollars at the door after ten', parking: 'Free lot behind the building' } })).toBe(false);
  });
});

describe('hub guide (plan step 4)', () => {
  const words = (n, lead) => `${lead} More ${Array.from({ length: n }, () => "word").join(" ")}.`;
  const post = (id, venue, extra = {}) => ({
    _id: id.repeat(24).slice(0, 24), type: 'Culture', prompt: 'P',
    location: `${venue}, 2700 Elm St, Dallas, TX 75226, USA`, createdAt: '2026-12-01T00:00:00Z', ...extra,
  });
  const posts = [
    post('a', 'Thin Bar', { response: 'Short one on a Wednesday.' }),
    post('b', 'Full Bar', { rating: 4, response: `${words(160, 'Full Bar is best for a crowd that wants to dance until close on a Thursday.')} No cover.` }),
    post('c', 'Top Bar', { rating: 5, response: words(160, 'Top Bar stands out as the best rooftop in Deep Ellum for a big group.'), practical: { bestNight: 'Fridays', cover: '$10 after 10 PM', dressCode: 'Smart casual' } }),
  ];
  const hubs = dumaHubs(posts);
  const deepEllum = hubs.find(h => h.slug === 'deep-ellum');

  test('full reviews come first, highest rated first; the thin one is not a pick', () => {
    expect(deepEllum.items.map(i => i._id[0])).toEqual(['c', 'b', 'a']);
    expect(hubGuide(deepEllum).picks.map(p => p.venue)).toEqual(['Top Bar', 'Full Bar']);
  });

  test('picks carry the verdict and facts from the review, never invented ones', () => {
    const [top, full] = hubGuide(deepEllum).picks;
    expect(top.verdict).toBe('Top Bar stands out as the best rooftop in Deep Ellum for a big group.');
    expect(top.facts).toEqual(['Best night: Fridays', 'Cover: $10 after 10 PM', 'Dress code: Smart casual']);
    expect(full.facts).toEqual(['Cover: none']);
  });

  test('the at-a-glance table needs two spots with facts', () => {
    expect(hubGuide(deepEllum).glance.map(p => p.glance)).toEqual([
      { bestNight: 'Fridays', cover: '$10 after 10 PM', dressCode: 'Smart casual' },
      { bestNight: '', cover: 'None', dressCode: '' },
    ]);
  });

  test('core hubs get the written opening, used in the description too', () => {
    expect(deepEllum.editorial).toMatch(/^Deep Ellum, just east of Downtown Dallas/);
    expect(deepEllum.description.startsWith('Deep Ellum, just east')).toBe(true);
  });

  test('a weeknights hub collects Monday–Thursday nights', () => {
    const week = hubs.find(h => h.slug === 'weeknights');
    expect(week.items.map(i => i._id[0]).sort()).toEqual(['a', 'b']);
  });
});
