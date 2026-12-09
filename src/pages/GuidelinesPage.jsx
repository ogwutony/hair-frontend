// src/pages/GuidelinesPage.jsx — public Community Guidelines (/guidelines).
// Prerendered by scripts/prerender.js so crawlers get the full text without JavaScript.
// Keep in step with sections 6–7 of TermsOfServicePage.jsx.
import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

const FONT = "'SF Pro Display', 'Inter', 'Helvetica Neue', sans-serif";
const H2 = { fontSize: '20px', fontWeight: '700', marginTop: '36px', marginBottom: '10px' };

export function GuidelinesPage() {
  return (
    <div style={{ fontFamily: FONT, background: '#fff', color: '#111', maxWidth: '760px', margin: '0 auto', padding: '80px 24px', lineHeight: 1.7 }}>
      <Helmet>
        <title>Community Guidelines | The Majorities</title>
        <meta name="description" content="How The Duma works: our editorial standards for honest Dallas–Fort Worth venue reviews and community perspectives, what is not allowed, and how reporting and moderation work." />
        <link rel="canonical" href="https://community.themajorities.com/guidelines" />
      </Helmet>

      <h1 style={{ fontSize: '36px', fontWeight: '700', letterSpacing: '-0.02em', marginBottom: '8px' }}>Community Guidelines</h1>
      <p style={{ color: '#666', marginTop: 0 }}>The Duma is where The Majorities community shares perspectives on beauty, culture and the places we go, including venue reviews across Dallas–Fort Worth. These guidelines explain what we publish and how we keep it trustworthy.</p>

      <h2 style={H2}>Our editorial standards for reviews</h2>
      <ul>
        <li><strong>First-hand experience.</strong> Review places you have actually visited. Say what you saw, ate, heard or felt there.</li>
        <li><strong>Be specific and fair.</strong> Name the venue and its location, and describe the experience rather than just rating it. Criticism is welcome when it is honest and about the experience, not the individuals working there.</li>
        <li><strong>No paid or traded reviews.</strong> Do not post a review in exchange for money, free items or favors, and do not review a business you own or work for without saying so.</li>
        <li><strong>Ratings are optional.</strong> When a review includes a star rating, it should match what the text says.</li>
        <li><strong>Your words.</strong> Post your own writing and your own photos. Do not copy reviews from other sites.</li>
      </ul>

      <h2 style={H2}>What is not allowed</h2>
      <p>Hate speech or slurs; harassment, bullying or threats; sexually explicit material or nudity; content that sexualizes minors; violence or dangerous acts; illegal goods or activity; spam, scams and impersonation; and sharing other people’s private information. This applies to posts, comments, images, videos, messages and profile names and photos, on the website and in the mobile app.</p>

      <h2 style={H2}>Reporting, blocking and moderation</h2>
      <p>Every post, comment, message and profile has a “•••” menu to <strong>Report</strong> it or <strong>Block</strong> the person. Our moderation team reviews reported items promptly. Content that breaks these guidelines is removed, and content reported by several members is hidden automatically while it is reviewed. Accounts that repeatedly disrupt the experience for others may be restricted or removed.</p>
      <p>Businesses that disagree with a review can contact us at <a href="mailto:support@themajorities.com">support@themajorities.com</a>. We will remove content that breaks these guidelines, but we do not remove honest reviews because they are negative.</p>

      <h2 style={H2}>Related pages</h2>
      <p>
        <Link to="/TermsofService">Terms of Service</Link> · <Link to="/privacy">Privacy Policy</Link> · <Link to="/about">About The Majorities</Link> · <Link to="/duma">Browse The Duma</Link>
      </p>
    </div>
  );
}
