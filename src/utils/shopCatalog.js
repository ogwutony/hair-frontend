// src/utils/shopCatalog.js
// Retail (non-wholesale) catalog for the mobile shop: the three bundles first, then the six single bottles.
// Variant and selling-plan IDs come from the Shopify store (c0bqfe-z2.myshopify.com/products/<handle>.js).
import { productsData } from './constants';

const SHOPIFY_FILES = 'https://cdn.shopify.com/s/files/1/0776/7339/8450/files/';
const SIX_BOTTLE = '/6-Bottle Face and Hair Routine Bundle';

const single = (key) => productsData[key][0];

// The bundles are being assembled by ShipBob. Until they are in stock they sell as pre-orders.
// When ShipBob has them, set this to null and the pre-order labels disappear.
// The Shopify bundle products must allow selling when out of stock, or checkout will refuse them.
export const BUNDLE_PREORDER = { shipsOn: 'Nov 17, 2026' };
const bundlePreorder = BUNDLE_PREORDER ? { preorder: BUNDLE_PREORDER } : {};

export const SHOP_ITEMS = [
  {
    id: 'bundle-6',
    name: 'The Majorities 6-Bottle Face and Hair Routine Bundle',
    category: 'bundles',
    tag: 'Bundle',
    ...bundlePreorder,
    variantId: '68066043429042',
    sellingPlanId: '3270901938',
    pricing: { oneTime: 70, subscription: 60 },
    images: [
      `${SIX_BOTTLE} Box.jpg`,
      `${SIX_BOTTLE} Front bottle.jpg`,
      `${SIX_BOTTLE} back bottle.jpg`,
      `${SIX_BOTTLE} Back.jpg`,
    ],
    includes: 'Shampoo, Conditioner, Hair Oil, Facial Scrub, Face Toner, Moisturizing Lotion',
    summary: 'Elevate your entire daily grooming routine at home or on the go with our complete 6-piece face and hair system in TSA carry-on friendly bottles. Combines our full haircare and skincare collections to clarify buildup, hydrate parched strands, seal split ends, unclog pores, balance oil, and repair your skin barrier. Paraben-free, made in the USA. Net content: 20.28 fl oz (600ml).',
  },
  {
    id: 'bundle-3-face',
    name: 'The Majorities 3-Bottle Face Routine Bundle',
    category: 'bundles',
    tag: 'Bundle',
    ...bundlePreorder,
    variantId: '68066051326130',
    sellingPlanId: '3270869170',
    pricing: { oneTime: 39.99, subscription: 29.99 },
    images: [`${SHOPIFY_FILES}AmazonProductImageEdit.jpg?v=1787712759&width=900`],
    includes: 'Facial Scrub, Face Toner, Moisturizing Lotion',
    summary: 'Simplify your daily skincare regimen at home or on the go with a complete 3-step cleansing, toning, and barrier-repair system in TSA carry-on friendly bottles. Pairs our dual-action BHA Exfoliating Facial Scrub, Sodium PCA Witch Hazel Face Toner, and Ceramide & Hyaluronic Acid Moisturizing Lotion. Paraben-free, made in the USA. Net content: 10.14 fl oz (300ml).',
  },
  {
    id: 'bundle-3-hair',
    name: 'The Majorities 3-Bottle Hair Routine Bundle',
    category: 'bundles',
    tag: 'Bundle',
    ...bundlePreorder,
    variantId: '68066059714738',
    sellingPlanId: '3270869170',
    pricing: { oneTime: 39.99, subscription: 29.99 },
    images: [`${SHOPIFY_FILES}front3-1h_9b9b29de-5e7e-40c5-912c-1da60998bd4e.jpg?v=1787758308&width=900`],
    includes: 'Shampoo, Conditioner, Hair Oil',
    summary: 'Upgrade your wash day at home or on the go with a complete, salon-grade 3-step haircare system in TSA carry-on friendly bottles. Pairs our sulfate-free Shampoo, intensive Argan & Coconut Oil Conditioner, and lightweight Peppermint Hair Oil to clarify buildup, deeply hydrate dry strands, and seal split ends with high-gloss shine. Made in the USA, paraben-free. Net content: 10.14 fl oz (300ml).',
  },
  ...[
    ['shampoos', 'single-shampoo', 'hair', 'Hair', '47796439744690'],
    ['conditioners', 'single-conditioner', 'hair', 'Hair', '47796444758194'],
    ['oils', 'single-hair-oil', 'hair', 'Hair', '47796452327602'],
    ['faceScrubs', 'single-facial-scrub', 'face', 'Face', '47796456816818'],
    ['toners', 'single-face-toner', 'face', 'Face', '47796462059698'],
    ['faceCreams', 'single-lotion', 'face', 'Face', '47796465369266'],
  ].map(([key, id, category, tag, variantId]) => {
    const p = single(key);
    return {
      id,
      name: p.name,
      category,
      tag,
      variantId,
      sellingPlanId: '3011281074',
      pricing: { oneTime: 20, subscription: 15 },
      images: p.images || [p.imageUrl],
      desc: p.desc,
    };
  }),
];

export const SHOP_ITEM_BY_ID = Object.fromEntries(SHOP_ITEMS.map((item) => [item.id, item]));
