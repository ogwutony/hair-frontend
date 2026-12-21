import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NEW_CULTURE_PROMPTS } from './culturePrompts';
import { perspectiveSeo } from './perspectiveSeo.mjs';
import { CultureLabPage } from '../pages/CultureLabPage';

afterEach(() => { delete global.fetch; });

test('there are 10 new questions with unique ids that do not reuse the original culture-1…15', () => {
  expect(NEW_CULTURE_PROMPTS).toHaveLength(10);
  const ids = NEW_CULTURE_PROMPTS.map((p) => p.id);
  expect(new Set(ids).size).toBe(10);
  ids.forEach((id) => expect(Number(id.replace('culture-', ''))).toBeGreaterThan(15));
});

test('/culture lists the new questions first, numbered 1–10, and keeps the original 15 after them', async () => {
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => [] }));
  render(<MemoryRouter><CultureLabPage /></MemoryRouter>);
  const rows = screen.getAllByText(/^\d+\. /).map((el) => el.textContent);
  expect(rows).toHaveLength(25);
  expect(rows.slice(0, 10)).toEqual(NEW_CULTURE_PROMPTS.map((p, i) => `${i + 1}. ${p.text}`));
  expect(rows[10]).toBe("11. What's the best restaurant or local hidden gem you've eaten at recently? What should we order?");
  expect(rows[24]).toBe('25. Post Anything! Share whatever is on your mind today.');
});

test.each(NEW_CULTURE_PROMPTS)('"$text" works with a venue, a rating and the /duma/:id SEO', ({ text }) => {
  const post = { _id: 'e'.repeat(24), prompt: text, response: 'Great spot.', createdAt: '2026-11-01T00:00:00Z', location: 'Topgolf, 8787 Park Ln, Dallas, TX 75231, USA', rating: 5 };
  const seo = perspectiveSeo(post, post._id);
  expect(seo.title).toBe('Topgolf (Dallas, TX) Review | The Majorities');
  expect(seo.heading).toBe('Topgolf (Dallas, TX) Review');
  expect(seo.subtitle).toBe(text);
  expect(JSON.parse(seo.jsonLd).reviewRating.ratingValue).toBe(5);
  // Without a venue the question is still a usable title
  const noVenue = perspectiveSeo({ ...post, location: '' }, post._id);
  expect(noVenue.heading).toBe(text);
  expect(noVenue.title.endsWith(' | The Majorities')).toBe(true);
  expect(noVenue.title.length).toBeLessThanOrEqual(60 + ' | The Majorities'.length);
});
