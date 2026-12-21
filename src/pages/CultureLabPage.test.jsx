import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CultureLabPage } from './CultureLabPage';
import { submitCulturePost } from '../utils/dumaApi';

jest.mock('../utils/useIsMobile', () => ({ useIsMobile: () => true }));
jest.mock('../components/LocationAutocomplete', () => ({ LocationAutocomplete: () => null }));
jest.mock('../utils/dumaApi', () => ({ submitCulturePost: jest.fn(async (token, post) => ({ _id: 'x1', ...post })) }));

const photo = name => new File(['x'], name, { type: 'image/jpeg' });

beforeEach(() => {
  let n = 0;
  global.URL.createObjectURL = jest.fn(() => `blob:preview-${++n}`);
  global.URL.revokeObjectURL = jest.fn();
  global.fetch = jest.fn(async (url, options) => {
    if (url.endsWith('/api/media/upload')) {
      const name = options.body.get('file').name;
      return { ok: true, status: 200, json: async () => ({ secure_url: `https://res.cloudinary.com/demo/image/upload/v1/${name}` }) };
    }
    return { ok: true, status: 200, json: async () => [] };
  });
});

test('the photo picked as the thumbnail is uploaded first, so the Duma shows it', async () => {
  const { container } = render(<MemoryRouter><CultureLabPage authToken="t" /></MemoryRouter>);
  fireEvent.change(container.querySelector('input[type=file][multiple]'), { target: { files: [photo('a.jpg'), photo('b.jpg'), photo('c.jpg')] } });

  // The first photo is the thumbnail until the author picks another
  expect(screen.getByText('✓ Thumbnail')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Use photo 1 as the thumbnail' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Use photo 3 as the thumbnail' }));
  expect(screen.queryByRole('button', { name: 'Use photo 3 as the thumbnail' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Use photo 1 as the thumbnail' })).toBeInTheDocument();

  fireEvent.change(screen.getByPlaceholderText('Type your response here...'), { target: { value: 'Great night.' } });
  fireEvent.click(screen.getByRole('button', { name: /Submit to the Duma/ }));
  await waitFor(() => expect(submitCulturePost).toHaveBeenCalled());
  expect(submitCulturePost.mock.calls[0][1].mediaUrls.map(u => u.split('/').pop().replace(/#.*$/, ''))).toEqual(['c.jpg', 'a.jpg', 'b.jpg']);
});

test('a single photo needs no thumbnail choice', () => {
  const { container } = render(<MemoryRouter><CultureLabPage authToken="t" /></MemoryRouter>);
  fireEvent.change(container.querySelector('input[type=file][multiple]'), { target: { files: [photo('a.jpg')] } });
  expect(screen.queryByText('✓ Thumbnail')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /as the thumbnail/ })).not.toBeInTheDocument();
});
