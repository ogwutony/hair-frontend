import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EditDumaPostModal } from './EditDumaPostModal';

const PHOTO = 'https://res.cloudinary.com/demo/image/upload/v1/user_media/pitch.jpg';

afterEach(() => { jest.restoreAllMocks(); delete global.fetch; });

const savedBody = () => JSON.parse(global.fetch.mock.calls[0][1].body);

test('an author can set a photo focus point and it is saved with the photo', async () => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const onSaved = jest.fn();
  const item = { _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', type: 'Culture', prompt: 'Prompt', response: 'Text', mediaUrls: [PHOTO] };
  render(<EditDumaPostModal item={item} authToken="t" onClose={() => {}} onSaved={onSaved} />);

  fireEvent.click(screen.getByRole('button', { name: 'Set photo focus' }));
  const slider = screen.getByRole('slider', { name: 'Photo focus point' });
  ['ArrowUp', 'ArrowUp', 'ArrowRight'].forEach((key) => fireEvent.keyDown(slider, { key }));
  expect(slider).toHaveAttribute('aria-valuetext', '52% across, 46% down');
  fireEvent.click(screen.getByRole('button', { name: 'Save focus' }));
  // The picker closes and the edit dialog stays open
  expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  expect(screen.getByRole('dialog', { name: 'Edit post' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(savedBody().mediaUrls).toEqual([`${PHOTO}#focus=52,46`]);
});

test('a creator application only edits its photos', async () => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const item = { _id: 'bbbbbbbbbbbbbbbbbbbbbbbb', type: 'Partner', partnerCategory: 'Creator / Influencer Partners', mediaUrls: [`${PHOTO}#focus=50,10`] };
  render(<EditDumaPostModal item={item} authToken="t" onClose={() => {}} onSaved={() => {}} />);
  expect(screen.getByRole('dialog', { name: 'Edit photos' })).toBeInTheDocument();
  expect(screen.queryByLabelText('Your post')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Set photo focus' }));
  expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '50% across, 10% down');
  fireEvent.click(screen.getByRole('button', { name: 'Center' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save focus' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  expect(savedBody()).toEqual({ mediaUrls: [PHOTO] });
});

test('a post with a location can change or clear its star rating', async () => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const onSaved = jest.fn();
  const item = { _id: 'cccccccccccccccccccccccc', type: 'Culture', prompt: 'Prompt', response: 'Text', location: 'Bar W, 2926 Maple Ave, Dallas, TX 75201, USA', rating: 3 };
  const { unmount } = render(<EditDumaPostModal item={item} authToken="t" onClose={() => {}} onSaved={onSaved} />);
  expect(screen.getByRole('radio', { name: '3 stars' })).toHaveAttribute('aria-checked', 'true');
  fireEvent.click(screen.getByRole('radio', { name: '5 stars' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(savedBody().rating).toBe(5);
  unmount();

  global.fetch.mockClear();
  render(<EditDumaPostModal item={item} authToken="t" onClose={() => {}} onSaved={onSaved} />);
  fireEvent.click(screen.getByRole('button', { name: 'Clear rating' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  expect(savedBody().rating).toBeNull();
});

test('a post without a location has no star picker and sends no rating', async () => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const onSaved = jest.fn();
  const item = { _id: 'dddddddddddddddddddddddd', type: 'Culture', prompt: 'Prompt', response: 'Text' };
  render(<EditDumaPostModal item={item} authToken="t" onClose={() => {}} onSaved={onSaved} />);
  expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(savedBody()).not.toHaveProperty('rating');
});

test('an author can add the venue name to an address-only location tag', async () => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const onSaved = jest.fn();
  const item = { _id: 'eeeeeeeeeeeeeeeeeeeeeeee', type: 'Culture', prompt: 'Prompt', response: 'Text', location: '7300 Lone Star Dr C150, Plano, TX 75024, USA' };
  render(<EditDumaPostModal item={item} authToken="t" onClose={() => {}} onSaved={onSaved} />);
  const field = screen.getByLabelText('Location');
  expect(field).toHaveValue('7300 Lone Star Dr C150, Plano, TX 75024, USA');
  fireEvent.change(field, { target: { value: "Gigi's Bar & Lounge, 7300 Lone Star Dr C150, Plano, TX 75024, USA" } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(savedBody().location).toBe("Gigi's Bar & Lounge, 7300 Lone Star Dr C150, Plano, TX 75024, USA");
});

const pic = (name) => `https://res.cloudinary.com/demo/image/upload/v1/user_media/${name}.jpg`;

test('an author can pick a different thumbnail; it is saved first, even after changing its focus', async () => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const onSaved = jest.fn();
  const item = { _id: 'bbbbbbbbbbbbbbbbbbbbbbbb', type: 'Culture', prompt: 'P', response: 'R', mediaUrls: [pic('a'), pic('b'), pic('c')] };
  render(<EditDumaPostModal item={item} authToken="t" onClose={() => {}} onSaved={onSaved} />);

  // The first photo is the thumbnail until the author picks another
  expect(screen.getAllByText('✓ Thumbnail')).toHaveLength(1);
  const pickers = screen.getAllByRole('button', { name: 'Use this photo as the thumbnail' });
  expect(pickers).toHaveLength(2);
  fireEvent.click(pickers[1]); // photo c
  // Changing c's focus keeps it as the thumbnail
  fireEvent.click(screen.getAllByRole('button', { name: 'Set photo focus' })[2]);
  fireEvent.keyDown(screen.getByRole('slider', { name: 'Photo focus point' }), { key: 'ArrowUp' });
  fireEvent.click(screen.getByRole('button', { name: 'Save focus' }));

  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(savedBody().mediaUrls.map((u) => u.replace(/#.*$/, ''))).toEqual([pic('c'), pic('a'), pic('b')]);
});

test('a newly added photo can be the thumbnail', async () => {
  global.URL.createObjectURL = jest.fn(() => 'blob:new-photo');
  global.URL.revokeObjectURL = jest.fn();
  global.fetch = jest.fn(async (url) => (url.endsWith('/api/media/upload')
    ? { ok: true, status: 200, json: async () => ({ secure_url: pic('new') }) }
    : { ok: true, status: 200, json: async () => ({}) }));
  const onSaved = jest.fn();
  const item = { _id: 'cccccccccccccccccccccccc', type: 'Culture', prompt: 'P', response: 'R', mediaUrls: [pic('a')] };
  const { container } = render(<EditDumaPostModal item={item} authToken="t" onClose={() => {}} onSaved={onSaved} />);
  fireEvent.change(container.querySelector('input[type=file]'), { target: { files: [new File(['x'], 'new.jpg', { type: 'image/jpeg' })] } });
  fireEvent.click(screen.getByRole('button', { name: 'Use this photo as the thumbnail' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const put = global.fetch.mock.calls.find(([url]) => !url.endsWith('/api/media/upload'));
  expect(JSON.parse(put[1].body).mediaUrls.map((u) => u.replace(/#.*$/, ''))).toEqual([pic('new'), pic('a')]);
});

test('a single photo needs no thumbnail choice', () => {
  const item = { _id: 'dddddddddddddddddddddddd', type: 'Culture', prompt: 'P', response: 'R', mediaUrls: [pic('a')] };
  render(<EditDumaPostModal item={item} authToken="t" onClose={() => {}} onSaved={() => {}} />);
  expect(screen.queryByText('✓ Thumbnail')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /as the thumbnail/ })).not.toBeInTheDocument();
});

const venueItem = (extra = {}) => ({ _id: 'eeeeeeeeeeeeeeeeeeeeeeee', type: 'Culture', prompt: 'P', response: 'R', location: 'BLVD Social, 3015 Gulden Ln, Dallas, TX 75212', mediaUrls: [], ...extra });

test('a venue review can add "Before you go" facts; only changed facts are sent', async () => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const onSaved = jest.fn();
  render(<EditDumaPostModal item={venueItem({ practical: { cover: 'No cover' } })} authToken="t" onClose={() => {}} onSaved={onSaved} />);
  fireEvent.change(screen.getByLabelText('Dress code'), { target: { value: '  Dress to impress  ' } });
  fireEvent.change(screen.getByLabelText('Visited on'), { target: { value: '2026-12-19' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(savedBody().practical).toEqual({ cover: 'No cover', dressCode: 'Dress to impress', visitedAt: '2026-12-19' });
});

test('saving without touching the facts leaves them out of the request', async () => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const onSaved = jest.fn();
  render(<EditDumaPostModal item={venueItem({ practical: { cover: 'No cover' } })} authToken="t" onClose={() => {}} onSaved={onSaved} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(savedBody()).not.toHaveProperty('practical');
});

test('a post without a location has no "Before you go" fields', () => {
  render(<EditDumaPostModal item={venueItem({ location: '' })} authToken="t" onClose={() => {}} onSaved={() => {}} />);
  expect(screen.queryByText('Before you go')).not.toBeInTheDocument();
});
