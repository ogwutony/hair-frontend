// What Googlebot sees after JavaScript runs. A failed backend request once turned good reviews
// into "Page not found" + noindex; these keep that from coming back.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { PerspectiveDetailPage } from './PerspectiveDetailPage';
import { DumaPage } from './DumaPage';
import { keepServerHtml } from '../utils/serverHtml';

jest.mock('../utils/useIsMobile', () => ({ useIsMobile: () => false }));
jest.mock('../components/PostComments', () => ({ PostComments: () => null, PostVotes: () => null, ShareButtons: () => null }));

const ID = '6aca737c1cd145f4f6e6acb6';
const PATH = `/duma/hi-dallas-downtown-dallas-review-${ID}`;
const POST = {
  _id: ID, category: 'Culture', type: 'Culture', prompt: 'Best lounge?', rating: 5, submittedBy: 'a@example.com', createdAt: '2026-10-10T12:00:00.000Z',
  location: 'Hi Dallas, 2026 Commerce St, Dallas, TX 75201, USA', response: 'Live review text. '.repeat(80), comments: [],
};
const response = (data, status = 200) => ({ ok: status === 200, status, json: async () => data });
const serverSent = (path, html) => { const root = document.createElement('div'); root.innerHTML = html; keepServerHtml(root, path); };
const robots = () => document.querySelector('meta[name="robots"]');
const show = (path) => render(<HelmetProvider><MemoryRouter initialEntries={[path]}><Routes>
  <Route path="/duma" element={<DumaPage items={[]} />} />
  <Route path="/duma/:id" element={<PerspectiveDetailPage />} />
</Routes></MemoryRouter></HelmetProvider>);

beforeEach(() => { jest.useFakeTimers(); jest.spyOn(console, 'error').mockImplementation(() => {}); serverSent(PATH, '<h1>Hi Dallas Review</h1><p>Server text</p>'); });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); document.head.innerHTML = ''; });
const passRetries = async () => { for (let i = 0; i < 8; i += 1) await act(async () => { jest.advanceTimersByTime(2500); }); }; // eslint-disable-line no-await-in-loop

test('while the backend is slow, the server text stays on screen', () => {
  global.fetch = jest.fn(() => new Promise(() => {}));
  show(PATH);
  expect(screen.getByText('Server text')).toBeInTheDocument();
  expect(robots()).toBeNull();
});

test.each([
  ['429', async () => response({ error: 'Too many requests' }, 429)],
  ['503', async () => response({ error: 'waking up' }, 503)],
  ['a network error', async () => { throw new TypeError('Failed to fetch'); }],
  ['an empty feed', async () => response([])],
])('%s never blanks or noindexes the page, and "Try again" recovers', async (_, failure) => {
  global.fetch = jest.fn(failure);
  show(PATH);
  await passRetries();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByText('Server text')).toBeInTheDocument();
  expect(robots()).toBeNull();
  expect(document.title).not.toMatch(/not found/i);
  global.fetch = jest.fn(async () => response([POST]));
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/Live review text/)).toBeInTheDocument();
  expect(screen.queryByText('Server text')).not.toBeInTheDocument();
});

test('an address opened inside the app has no server text: it says so, still without noindex', async () => {
  global.fetch = jest.fn(async () => response({}, 503));
  show('/duma/bishop-arts');
  await passRetries();
  expect(screen.getByRole('alert')).toHaveTextContent('We couldn’t load this page.');
  expect(robots()).toBeNull();
});

test('a post the loaded feed does not have is noindexed', async () => {
  global.fetch = jest.fn(async () => response([POST]));
  show(`/duma/gone-${'b'.repeat(24)}`);
  expect(await screen.findByText('This page isn’t available')).toBeInTheDocument();
  await waitFor(() => { jest.advanceTimersByTime(100); expect(robots()).toHaveAttribute('content', 'noindex'); });
});

test('the feed page keeps the review links the server sent when the feed fails', async () => {
  serverSent('/duma', `<h1>Server heading</h1><div data-server-feed><a href="${PATH}">Hi Dallas</a></div>`);
  global.fetch = jest.fn(async () => response({}, 503));
  show('/duma');
  expect(screen.getByRole('link', { name: 'Hi Dallas' })).toHaveAttribute('href', PATH);
  await passRetries();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Hi Dallas' })).toBeInTheDocument();
  expect(screen.queryByText('Server heading')).not.toBeInTheDocument();
  expect(screen.queryByText('0 spots')).not.toBeInTheDocument();
});
