import React, { useState } from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { LocationAutocomplete as Component, __resetLocationAutocompleteForTests } from './LocationAutocomplete';

const KEY = 'test-key';

const Harness = ({ LocationAutocomplete, onValue }) => {
  const [v, setV] = useState('');
  return <LocationAutocomplete value={v} onChange={(x) => { setV(x); onValue && onValue(x); }} placeholder="Tag a location..." />;
};

const makePrediction = (main, secondary, details) => ({
  placeId: main,
  mainText: { toString: () => main },
  secondaryText: { toString: () => secondary },
  text: { toString: () => `${main}, ${secondary}` },
  toPlace: () => ({
    fetchFields: jest.fn().mockResolvedValue(undefined),
    ...details,
  }),
});

const setup = (places) => {
  window.google = { maps: { importLibrary: jest.fn().mockResolvedValue(places) } };
  __resetLocationAutocompleteForTests();
  return Component;
};

const typeAndWait = async (input, text) => {
  fireEvent.change(input, { target: { value: text } });
  await act(async () => { jest.advanceTimersByTime(300); });
};

beforeEach(() => {
  jest.useFakeTimers();
  process.env.REACT_APP_GOOGLE_MAPS_API_KEY = KEY;
  delete window.__locationAuthFailed;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.useRealTimers();
  delete window.google;
  jest.restoreAllMocks();
});

test('shows Places API (New) suggestions and fills the full place label when one is picked', async () => {
  const fetchAutocompleteSuggestions = jest.fn().mockResolvedValue({
    suggestions: [{ placePrediction: makePrediction('Massey Shots Bar & Grill', 'Dallas, TX, USA', {
      displayName: 'Massey Shots Bar & Grill', formattedAddress: '123 Main St, Dallas, TX 75201, USA',
    }) }],
  });
  const LocationAutocomplete = setup({
    AutocompleteSuggestion: { fetchAutocompleteSuggestions },
    AutocompleteSessionToken: function Token() {},
  });
  const onValue = jest.fn();
  render(<Harness LocationAutocomplete={LocationAutocomplete} onValue={onValue} />);
  const input = screen.getByPlaceholderText('Tag a location...');
  await act(async () => {}); // let the library load

  await typeAndWait(input, 'Massey');
  expect(fetchAutocompleteSuggestions).toHaveBeenCalledWith(expect.objectContaining({ input: 'Massey' }));
  const option = await screen.findByRole('option', { name: /Massey Shots Bar & Grill/ });

  await act(async () => { fireEvent.mouseDown(option); });
  await waitFor(() => expect(input.value).toBe('Massey Shots Bar & Grill, 123 Main St, Dallas, TX 75201, USA'));
  expect(screen.queryByRole('listbox')).toBeNull();
});

test('keyboard: arrow down + Enter picks a suggestion without submitting the form', async () => {
  const fetchAutocompleteSuggestions = jest.fn().mockResolvedValue({
    suggestions: [
      { placePrediction: makePrediction('Dallas', 'TX, USA', { displayName: 'Dallas', formattedAddress: 'Dallas, TX, USA' }) },
      { placePrediction: makePrediction('Dallas Arboretum', 'Garland Rd, Dallas, TX, USA', { displayName: 'Dallas Arboretum', formattedAddress: '8525 Garland Rd, Dallas, TX 75218, USA' }) },
    ],
  });
  const LocationAutocomplete = setup({ AutocompleteSuggestion: { fetchAutocompleteSuggestions } });
  const onSubmit = jest.fn((e) => e.preventDefault());
  render(<form onSubmit={onSubmit}><Harness LocationAutocomplete={LocationAutocomplete} /></form>);
  const input = screen.getByPlaceholderText('Tag a location...');
  await act(async () => {});

  await typeAndWait(input, 'Dallas');
  await screen.findAllByRole('option');
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  await act(async () => { fireEvent.keyDown(input, { key: 'Enter' }); });

  await waitFor(() => expect(input.value).toBe('Dallas Arboretum, 8525 Garland Rd, Dallas, TX 75218, USA'));
  expect(onSubmit).not.toHaveBeenCalled();
});

test('falls back to the classic Places widget when the new API is not enabled on the key', async () => {
  const addListener = jest.fn();
  const Autocomplete = jest.fn(function () { this.addListener = addListener; this.getPlace = () => ({}); });
  const LocationAutocomplete = setup({
    AutocompleteSuggestion: { fetchAutocompleteSuggestions: jest.fn().mockRejectedValue(new Error('PERMISSION_DENIED')) },
    Autocomplete,
  });
  render(<Harness LocationAutocomplete={LocationAutocomplete} />);
  const input = screen.getByPlaceholderText('Tag a location...');
  await act(async () => {});

  await typeAndWait(input, 'Massey');
  expect(Autocomplete).toHaveBeenCalledWith(input, { fields: ['formatted_address', 'name'] });
  expect(addListener).toHaveBeenCalledWith('place_changed', expect.any(Function));
});

const jsonResponse = (body, ok = true) => ({ ok, status: ok ? 200 : 502, json: async () => body });

test('without an API key, suggestions come from the OpenStreetMap proxy', async () => {
  process.env.REACT_APP_GOOGLE_MAPS_API_KEY = '';
  global.fetch = jest.fn().mockResolvedValue(jsonResponse({
    results: [{ id: 'n1', main: 'Klyde Warren Park', secondary: 'Dallas, Texas, United States', label: 'Klyde Warren Park, Dallas, Texas, United States' }],
  }));
  const fetchAutocompleteSuggestions = jest.fn();
  const LocationAutocomplete = setup({ AutocompleteSuggestion: { fetchAutocompleteSuggestions } });
  render(<Harness LocationAutocomplete={LocationAutocomplete} />);
  const input = screen.getByPlaceholderText('Tag a location...');
  await act(async () => {});

  await typeAndWait(input, 'Klyde');
  await act(async () => { jest.advanceTimersByTime(200); });
  expect(global.fetch).toHaveBeenCalledWith('/api/geocode?q=Klyde', expect.anything());
  const option = await screen.findByRole('option', { name: /Klyde Warren Park/ });
  await act(async () => { fireEvent.mouseDown(option); });
  expect(input.value).toBe('Klyde Warren Park, Dallas, Texas, United States');
  expect(fetchAutocompleteSuggestions).not.toHaveBeenCalled();
  delete global.fetch;
});

test('stays a plain text field when no key is set and the proxy is down', async () => {
  process.env.REACT_APP_GOOGLE_MAPS_API_KEY = '';
  global.fetch = jest.fn().mockResolvedValue(jsonResponse({ results: [] }, false));
  const LocationAutocomplete = setup({ AutocompleteSuggestion: { fetchAutocompleteSuggestions: jest.fn() } });
  render(<Harness LocationAutocomplete={LocationAutocomplete} />);
  const input = screen.getByPlaceholderText('Tag a location...');
  await act(async () => {});

  await typeAndWait(input, 'My backyard');
  await act(async () => { jest.advanceTimersByTime(200); });
  expect(input.value).toBe('My backyard');
  expect(input.disabled).toBe(false);
  expect(screen.queryByRole('listbox')).toBeNull();
  delete global.fetch;
});

test('the first search still gets suggestions when Google turns the key down', async () => {
  global.fetch = jest.fn().mockResolvedValue(jsonResponse({ results: [{ id: 'b', main: 'Bishop Arts District', secondary: 'Dallas, Texas', label: 'Bishop Arts District, Dallas, Texas' }] }));
  const LocationAutocomplete = setup({
    AutocompleteSuggestion: { fetchAutocompleteSuggestions: jest.fn().mockRejectedValue(new Error('PERMISSION_DENIED')) },
    Autocomplete: jest.fn(function () { this.addListener = jest.fn(); }),
  });
  render(<Harness LocationAutocomplete={LocationAutocomplete} />);
  const input = screen.getByPlaceholderText('Tag a location...');
  await act(async () => {});

  await typeAndWait(input, 'Bishop Arts');
  expect(await screen.findByRole('option', { name: /Bishop Arts District/ })).toBeInTheDocument();
  // Google reports the rejected key a moment later: the list stays, and isn't looked up twice
  await act(async () => { window.gm_authFailure(); jest.advanceTimersByTime(2000); });
  expect(screen.getByRole('option', { name: /Bishop Arts District/ })).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledTimes(1);
  delete global.fetch;
});

test('text typed into the classic widget is looked up once Google rejects the key', async () => {
  global.fetch = jest.fn().mockResolvedValue(jsonResponse({ results: [{ id: 'd', main: 'Deep Ellum', secondary: 'Dallas, Texas', label: 'Deep Ellum, Dallas, Texas' }] }));
  const LocationAutocomplete = setup({ Autocomplete: jest.fn(function () { this.addListener = jest.fn(); }) }); // no new API: classic from the start
  render(<Harness LocationAutocomplete={LocationAutocomplete} />);
  const input = screen.getByPlaceholderText('Tag a location...');
  await act(async () => {});

  await typeAndWait(input, 'Deep Ellum');
  expect(global.fetch).not.toHaveBeenCalled();
  await act(async () => { window.gm_authFailure(); jest.advanceTimersByTime(2000); });
  expect(await screen.findByRole('option', { name: /Deep Ellum/ })).toBeInTheDocument();
  delete global.fetch;
});

test('text typed before Google finishes loading is looked up once it does', async () => {
  const fetchAutocompleteSuggestions = jest.fn().mockResolvedValue({ suggestions: [{ placePrediction: makePrediction('Dallas', 'TX, USA', {}) }] });
  let finishLoading;
  setup({});
  window.google = { maps: { importLibrary: () => new Promise((resolve) => { finishLoading = resolve; }) } };
  render(<Harness LocationAutocomplete={Component} />);
  const input = screen.getByPlaceholderText('Tag a location...');
  await typeAndWait(input, 'Dallas');
  expect(screen.queryByRole('option')).toBeNull();
  await act(async () => { finishLoading({ AutocompleteSuggestion: { fetchAutocompleteSuggestions } }); });
  expect(await screen.findByRole('option', { name: /Dallas/ })).toBeInTheDocument();
});

describe('use my current location', () => {
  const realGeo = navigator.geolocation;
  const mockGeo = (impl) => Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: jest.fn(impl) }, configurable: true });
  afterEach(() => { Object.defineProperty(navigator, 'geolocation', { value: realGeo, configurable: true }); delete global.fetch; });

  test('fills the field with the reverse-geocoded place', async () => {
    process.env.REACT_APP_GOOGLE_MAPS_API_KEY = '';
    global.fetch = jest.fn().mockResolvedValue(jsonResponse({ results: [{ id: 'r', main: 'Deep Ellum', secondary: 'Dallas, Texas, United States', label: 'Deep Ellum, Dallas, Texas, United States' }] }));
    mockGeo((ok) => ok({ coords: { latitude: 32.78, longitude: -96.78 } }));
    const LocationAutocomplete = setup({});
    const Wrapped = (props) => <LocationAutocomplete allowCurrentLocation {...props} />;
    render(<Harness LocationAutocomplete={Wrapped} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /use my current location/i })); });
    await waitFor(() => expect(screen.getByPlaceholderText('Tag a location...').value).toBe('Deep Ellum, Dallas, Texas, United States'));
    expect(global.fetch).toHaveBeenCalledWith('/api/geocode?lat=32.78&lon=-96.78', expect.anything());
  });

  const nearby = [
    { id: 'a', kind: 'place', main: 'Grand Lux Cafe', secondary: 'Dallas, Texas', label: 'Grand Lux Cafe, Dallas, Texas' },
    { id: 'b', kind: 'place', main: 'Galleria Dallas', secondary: 'Dallas, Texas', label: 'Galleria Dallas, Dallas, Texas' },
    { id: 'c', kind: 'area', main: 'Dallas', secondary: 'Texas', label: 'Dallas, Texas' },
  ];
  const locate = async (position) => {
    process.env.REACT_APP_GOOGLE_MAPS_API_KEY = '';
    global.fetch = jest.fn().mockResolvedValue(jsonResponse({ results: nearby }));
    mockGeo(position);
    const LocationAutocomplete = setup({});
    render(<Harness LocationAutocomplete={(props) => <LocationAutocomplete allowCurrentLocation {...props} />} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /use my current location/i })); });
    return screen.getByPlaceholderText('Tag a location...');
  };

  test('offers the other places nearby, and hides them once the user types', async () => {
    let input = await locate((ok) => ok({ coords: { latitude: 32.930712345, longitude: -96.820012345, accuracy: 15 } }));
    // About 10 m of precision leaves the device, no more
    expect(global.fetch).toHaveBeenCalledWith('/api/geocode?lat=32.9307&lon=-96.82', expect.anything());
    expect(input.value).toBe('Grand Lux Cafe, Dallas, Texas');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Galleria Dallas' })); });
    input = screen.getByPlaceholderText('Tag a location...');
    expect(input.value).toBe('Galleria Dallas, Dallas, Texas');
    expect(screen.getByRole('button', { name: 'Galleria Dallas' })).toHaveAttribute('aria-pressed', 'true');
    await act(async () => { fireEvent.change(input, { target: { value: 'Somewhere else' } }); });
    expect(screen.queryByRole('group', { name: 'Places near you' })).toBeNull();
  });

  test('names only the city when the position is vague', async () => {
    const input = await locate((ok) => ok({ coords: { latitude: 32.93, longitude: -96.82, accuracy: 5000 } }));
    expect(input.value).toBe('Dallas, Texas');
    expect(screen.queryByRole('group', { name: 'Places near you' })).toBeNull();
  });

  test('settles for an approximate position when a precise one times out', async () => {
    const input = await locate((ok, fail, options) => (options.enableHighAccuracy
      ? fail({ code: 3, message: 'timeout' })
      : ok({ coords: { latitude: 32.93, longitude: -96.82, accuracy: 100 } })));
    expect(input.value).toBe('Grand Lux Cafe, Dallas, Texas');
  });

  test('explains a denied permission', async () => {
    mockGeo((ok, fail) => fail({ code: 1, message: 'denied' }));
    const LocationAutocomplete = setup({});
    const Wrapped = (props) => <LocationAutocomplete allowCurrentLocation {...props} />;
    render(<Harness LocationAutocomplete={Wrapped} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /use my current location/i })); });
    expect(screen.getByRole('status')).toHaveTextContent(/permission was denied/i);
  });
});

test('re-enables the field if Google rejects the key', async () => {
  const LocationAutocomplete = setup({ AutocompleteSuggestion: { fetchAutocompleteSuggestions: jest.fn() } });
  render(<Harness LocationAutocomplete={LocationAutocomplete} />);
  const input = screen.getByPlaceholderText('Tag a location...');
  await act(async () => {});

  // Simulate what Google does on a rejected key
  input.disabled = true;
  input.classList.add('gm-err-autocomplete');
  await act(async () => { window.gm_authFailure(); jest.advanceTimersByTime(2000); });

  expect(input.disabled).toBe(false);
  expect(input.classList.contains('gm-err-autocomplete')).toBe(false);
  expect(input.placeholder).toBe('Tag a location...');
});
