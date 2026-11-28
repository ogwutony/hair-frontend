import React, { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { StarRatingPicker, StarRatingDisplay } from './StarRating';

function Harness({ initial = null, onChange = () => {} }) {
  const [value, setValue] = useState(initial);
  return <StarRatingPicker value={value} onChange={(v) => { setValue(v); onChange(v); }} />;
}

test('picks, changes with the keyboard and clears a rating', () => {
  const onChange = jest.fn();
  render(<Harness onChange={onChange} />);
  expect(screen.getByText('Not rated')).toBeInTheDocument();
  expect(screen.queryByText('Clear rating')).toBeNull();

  fireEvent.click(screen.getByRole('radio', { name: '4 stars' }));
  expect(onChange).toHaveBeenLastCalledWith(4);
  expect(screen.getByRole('radio', { name: '4 stars' })).toHaveAttribute('aria-checked', 'true');
  expect(screen.getByText('4/5')).toBeInTheDocument();

  fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowRight' });
  expect(onChange).toHaveBeenLastCalledWith(5);

  fireEvent.click(screen.getByText('Clear rating'));
  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(screen.getByText('Not rated')).toBeInTheDocument();
});

test('hovering previews a rating without choosing it', () => {
  const onChange = jest.fn();
  render(<Harness initial={2} onChange={onChange} />);
  fireEvent.mouseEnter(screen.getByRole('radio', { name: '5 stars' }));
  expect(screen.getByText('5/5')).toBeInTheDocument();
  fireEvent.mouseLeave(screen.getByRole('radiogroup'));
  expect(screen.getByText('2/5')).toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});

test('display shows stars and score only for a valid rating', () => {
  const { rerender, container } = render(<StarRatingDisplay rating={3} />);
  expect(screen.getByRole('img', { name: 'Rated 3 out of 5' })).toBeInTheDocument();
  expect(screen.getByText('3/5')).toBeInTheDocument();
  rerender(<StarRatingDisplay rating={null} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<StarRatingDisplay rating={9} />);
  expect(container).toBeEmptyDOMElement();
});
