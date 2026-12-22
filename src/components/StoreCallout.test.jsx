import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { StoreCallout } from './DumaSeoLinks';

jest.mock('react-router-dom', () => ({ Link: ({ to, children, ...rest }) => <a href={to} {...rest}>{children}</a> }), { virtual: true });

afterEach(() => { delete window.gtag; });

test('the store link has no utm tags and a click is sent to GA4 as duma_store_click', () => {
  window.gtag = jest.fn();
  render(<StoreCallout where="Bishop Arts" />);
  const link = screen.getByRole('link', { name: '3-Bottle Hair Routine Bundle' });
  expect(link.getAttribute('href')).toBe('https://themajorities.com/products/the-majorities-3-bottle-hair-routine-bundle-individual-bottles');
  link.addEventListener('click', (e) => e.preventDefault()); // jsdom can't navigate
  fireEvent.click(link);
  expect(window.gtag).toHaveBeenCalledWith('event', 'duma_store_click', expect.objectContaining({
    link_name: 'store_callout', duma_where: 'bishop-arts', transport_type: 'beacon',
  }));
});

test('no gtag on the page (blocked or not loaded): the click still works', () => {
  render(<StoreCallout where="Dallas" />);
  const link = screen.getByRole('link', { name: '3-Bottle Hair Routine Bundle' });
  link.addEventListener('click', (e) => e.preventDefault());
  expect(() => fireEvent.click(link)).not.toThrow();
});
