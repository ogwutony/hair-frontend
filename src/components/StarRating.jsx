// src/components/StarRating.jsx
// Optional 1–5 star rating for reviews of a place.
//   <StarRatingPicker value={rating} onChange={setRating} />  — composer / edit UI (null = not rated)
//   <StarRatingDisplay rating={item.rating} />                — cards and the full post (renders nothing when unrated)
// The stored value is checked with normalizeRating, the same rule the server
// render and the Review JSON-LD use (src/utils/perspectiveSeo.mjs).
import React, { useState } from 'react';
import { normalizeRating } from '../utils/perspectiveSeo.mjs';

const FILLED = '#f5a623';
const EMPTY = '#d0d0d0';
const STARS = [1, 2, 3, 4, 5];

export function StarRatingPicker({ value, onChange, label = 'Your rating (optional)', id = 'star-rating' }) {
  const current = normalizeRating(value);
  const [hover, setHover] = useState(null);
  const shown = hover ?? current ?? 0;

  const onKeyDown = (e) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    onChange(Math.min(5, Math.max(1, (current || 0) + step)));
  };

  return (
    <div style={{ marginBottom: '16px' }}>
      <span id={`${id}-label`} style={{ fontSize: '12px', fontWeight: '700', display: 'block', marginBottom: '6px' }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <div role="radiogroup" aria-labelledby={`${id}-label`} onMouseLeave={() => setHover(null)} onKeyDown={onKeyDown} style={{ display: 'inline-flex', gap: '2px' }}>
          {STARS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={current === n}
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
              // Only one star is in the tab order; arrow keys move between them
              tabIndex={(current || 1) === n ? 0 : -1}
              onMouseEnter={() => setHover(n)}
              onFocus={() => setHover(null)}
              onClick={() => onChange(n)}
              style={{ background: 'none', border: 0, padding: '2px', cursor: 'pointer', fontSize: '26px', lineHeight: 1, color: n <= shown ? FILLED : EMPTY }}
            >
              ★
            </button>
          ))}
        </div>
        <span style={{ fontSize: '13px', color: '#555', minWidth: '34px' }}>{shown ? `${shown}/5` : 'Not rated'}</span>
        {current && (
          <button type="button" onClick={() => onChange(null)} style={{ background: 'none', border: 0, padding: 0, color: '#1f4f99', fontSize: '12px', textDecoration: 'underline', cursor: 'pointer' }}>
            Clear rating
          </button>
        )}
      </div>
    </div>
  );
}

export function StarRatingDisplay({ rating, size = 14, style }) {
  const value = normalizeRating(rating);
  if (!value) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', ...style }}>
      <span role="img" aria-label={`Rated ${value} out of 5`} style={{ fontSize: `${size}px`, lineHeight: 1, letterSpacing: '1px' }}>
        {STARS.map((n) => <span key={n} aria-hidden="true" style={{ color: n <= value ? FILLED : EMPTY }}>★</span>)}
      </span>
      <span aria-hidden="true" style={{ fontSize: `${Math.max(11, size - 2)}px`, fontWeight: 600, color: '#555' }}>{value}/5</span>
    </span>
  );
}

export default StarRatingPicker;
