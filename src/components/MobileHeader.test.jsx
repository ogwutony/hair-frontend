import { render, screen, within, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MobileHeader } from './MobileHeader';

jest.mock('../utils/cart', () => ({
  useCart: () => ({ lines: [], count: 0, subtotal: 0, wishlist: [], cartOpen: false, setCartOpen: jest.fn() }),
  checkoutCart: jest.fn(),
}));

for (const signedIn of [false, true]) {
  test(`member-only navigation follows sign-in state (signed in: ${signedIn})`, () => {
    render(<MemoryRouter><MobileHeader isLoggedIn={signedIn} unreadMessages={0} onLogout={jest.fn()} /></MemoryRouter>);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const publicItems = ['Home', 'Hair Care', 'Skin Care', 'The Duma', 'Partner', 'Wholesale'];
    expect(within(nav).getAllByRole('button').map(button => button.textContent)).toEqual(signedIn ? [...publicItems, 'Recommend', 'Messages'] : publicItems);
    if (!signedIn) expect(screen.getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/login');
  });
}

test('Influencer item is unlocked after a creator application', () => {
  const { rerender } = render(<MemoryRouter><MobileHeader isLoggedIn unreadMessages={0} onLogout={jest.fn()} /></MemoryRouter>);
  const nav = () => screen.getByRole('navigation', { name: 'Main' });
  expect(within(nav()).queryByRole('button', { name: 'Influencer' })).not.toBeInTheDocument();
  rerender(<MemoryRouter><MobileHeader isLoggedIn influencerApplied unreadMessages={0} onLogout={jest.fn()} /></MemoryRouter>);
  expect(within(nav()).getAllByRole('button').map(b => b.textContent)).toEqual(['Home', 'Hair Care', 'Skin Care', 'The Duma', 'Partner', 'Influencer', 'Wholesale', 'Recommend', 'Messages']);
});

test('signed-in account icon opens profile and logout actions', () => {
  const onLogout = jest.fn();
  render(<MemoryRouter><MobileHeader isLoggedIn unreadMessages={2} onLogout={onLogout} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Account' }));
  expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
  fireEvent.click(screen.getAllByRole('button', { name: 'Log out' })[0]);
  expect(onLogout).toHaveBeenCalledTimes(1);
});

test('the logo links to the main store at themajorities.com', () => {
  render(<MemoryRouter><MobileHeader isLoggedIn={false} unreadMessages={0} onLogout={jest.fn()} /></MemoryRouter>);
  expect(screen.getByRole('link', { name: 'The Majorities' })).toHaveAttribute('href', 'https://themajorities.com/');
});

test('the promo bar matches the store: HOLIDAY15 through Dec 25, then the default message', () => {
  const { promoMessages } = require('./MobileHeader');
  expect(promoMessages(new Date('2026-12-25T23:59:00-06:00'))).toEqual(['15% off selected retail bundles with HOLIDAY15 · Ends Dec 25']);
  expect(promoMessages(new Date('2026-12-26T00:00:00-06:00'))).toEqual(['Premium hair & skin care in 100ml travel-ready bottles']);
});

test('signed in, the account icon is the member initial, like the store header', () => {
  render(<MemoryRouter><MobileHeader isLoggedIn userEmail="chris@example.com" unreadMessages={0} onLogout={jest.fn()} /></MemoryRouter>);
  expect(screen.getByRole('button', { name: 'Account' })).toHaveTextContent('C');
});
