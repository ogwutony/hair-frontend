import { parseVenueLocation, perspectiveSeo } from './perspectiveSeo.mjs';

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
    expect(seo.title).toBe('Las Flamas Mexican Kitchen (Dallas, TX) Review | The Majorities');
    expect(seo.description).toBe('Great tacos. And a DJ.');
    expect(seo.heading).toBe('Las Flamas Mexican Kitchen');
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
    expect(seo.title).toBe('Café Kitsuné Review | The Majorities');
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
