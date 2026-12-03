import { render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import App from './App';

jest.mock('@stripe/stripe-js', () => ({
  loadStripe: jest.fn(() => Promise.resolve(null)),
}));

beforeEach(() => {
  window.history.pushState({}, '', '/');
  window.localStorage.clear();
  window.sessionStorage.clear();
  global.fetch = jest.fn((url) =>
    Promise.resolve({
      ok: true,
      json: async () => (String(url).includes('/api/auth/me') ? {} : []),
    })
  );
});

afterEach(() => {
  jest.resetAllMocks();
});

test('renders The Majorities app without crashing', () => {
  render(<App />, { wrapper: HelmetProvider });
  expect(screen.getAllByText(/The Majorities/i).length).toBeGreaterThan(0);
});

test('renders navigation with Home link', () => {
  render(<App />, { wrapper: HelmetProvider });
  expect(screen.getAllByRole('button', { name: /^Home$/i })[0]).toBeInTheDocument();
});

test('home page shows the product catalog', () => {
  render(<App />, { wrapper: HelmetProvider });
  expect(screen.getAllByText(/Moisturizing Lotion/i).length).toBeGreaterThan(0);
});

test('does not show ad monetization on the home page', () => {
  render(<App />, { wrapper: HelmetProvider });
  expect(screen.queryByText(/Sponsored Discovery/i)).not.toBeInTheDocument();
});


