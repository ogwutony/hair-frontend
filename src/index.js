import React from 'react';
import ReactDOM from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import { initPixels } from './utils/pixels';
import { keepServerHtml } from './utils/serverHtml';

// Google tag (gtag.js): GA4 + Google Ads. The base tag for G-L8CGJM8J4P +
// AW-18546161324 is installed statically in public/index.html so Google Ads
// can detect it in the page HTML. GTM-MX73VFJ7 there is a separate Tag
// Manager container and is left untouched.
// This file only adds any EXTRA IDs from Vercel env vars
// (REACT_APP_GOOGLE_TAG_ID / REACT_APP_GOOGLE_TAG_IDS) without reloading
// gtag.js or re-configuring the static IDs (which would double-count).
// Events (add_to_cart etc.) fire from src/utils/pixels.js on real actions;
// Purchase conversions fire from Shopify checkout via the Google & YouTube
// app — never paste static event snippets into <head>.
const DEFAULT_GOOGLE_TAG_IDS = ['G-L8CGJM8J4P', 'AW-18546161324'];
const envGoogleTagIds = [process.env.REACT_APP_GOOGLE_TAG_ID, process.env.REACT_APP_GOOGLE_TAG_IDS]
  .filter(Boolean)
  .flatMap((value) => value.split(',').map((id) => id.trim()).filter(Boolean));
const EXTRA_GOOGLE_TAG_IDS = [...new Set(envGoogleTagIds)].filter(
  (tagId) => !DEFAULT_GOOGLE_TAG_IDS.includes(tagId)
);
const hasStaticGoogleTag = !!document.querySelector(
  'script[src*="googletagmanager.com/gtag/js"]'
);

if (hasStaticGoogleTag) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() {
    window.dataLayer.push(arguments);
  };
  EXTRA_GOOGLE_TAG_IDS.forEach((tagId) => {
    window.gtag('config', tagId, {
      // Keep one session across the site and Shopify checkout
      linker: { domains: ['themajorities.com', 'c0bqfe-z2.myshopify.com'], decorate_forms: true },
    });
  });
} else if (DEFAULT_GOOGLE_TAG_IDS.length || EXTRA_GOOGLE_TAG_IDS.length) {
  // Fallback if the static snippet is ever removed from index.html.
  const GOOGLE_TAG_IDS = [...DEFAULT_GOOGLE_TAG_IDS, ...EXTRA_GOOGLE_TAG_IDS];
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };

  const googleTagScript = document.createElement('script');
  googleTagScript.async = true;
  googleTagScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GOOGLE_TAG_IDS[0])}`;
  document.head.prepend(googleTagScript);

  window.gtag('js', new Date());
  GOOGLE_TAG_IDS.forEach((tagId) => {
    window.gtag('config', tagId, {
      // Keep one session across the site and Shopify checkout
      linker: { domains: ['themajorities.com', 'c0bqfe-z2.myshopify.com'], decorate_forms: true },
    });
  });
}

initPixels();

keepServerHtml();
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <HelmetProvider>
      <App />
    </HelmetProvider>
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
