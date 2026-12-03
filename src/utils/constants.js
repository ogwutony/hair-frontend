// src/utils/constants.js
// Central config — imported by App.js (and eventually individual page files)

export const SHOP_DOMAIN = "c0bqfe-z2.myshopify.com";

export const DEFAULT_SELLING_PLAN_ID = "3011281074";

export const PRODUCT_VARIANT_MAP = {
"The Majorities Shampoo": {
merchandiseId: "47796439744690",
pricing: { oneTime: 20, subscription: 15 },
sellingPlanId: DEFAULT_SELLING_PLAN_ID
},
"The Majorities Conditioner": {
merchandiseId: "47796444758194",
pricing: { oneTime: 20, subscription: 15 },
sellingPlanId: DEFAULT_SELLING_PLAN_ID
},
"The Majorities Hair Oil": {
merchandiseId: "47796452327602",
pricing: { oneTime: 20, subscription: 15 },
sellingPlanId: DEFAULT_SELLING_PLAN_ID
},
"The Majorities Facial Scrub": {
merchandiseId: "47796456816818",
pricing: { oneTime: 20, subscription: 15 },
sellingPlanId: DEFAULT_SELLING_PLAN_ID
},
"The Majorities Face Toner": {
merchandiseId: "47796462059698",
pricing: { oneTime: 20, subscription: 15 },
sellingPlanId: DEFAULT_SELLING_PLAN_ID
},
"The Majorities Moisturizing Lotion": {
merchandiseId: "47796465369266",
pricing: { oneTime: 20, subscription: 15 },
sellingPlanId: DEFAULT_SELLING_PLAN_ID
}
};

// Custom 6-bottle subscription: hidden duplicate single-bottle products in Shopify, sold only
// through the custom set builder at a lower per-bottle subscription price.
// Until every variantId and the sellingPlanId are filled in, the builder keeps the regular products and prices.
export const CUSTOM_SET_SUBSCRIPTION = {
bottlePrice: 9.16,
// Advertised monthly price for a full custom set (matches the ads and the product listing doc)
setPrice: 54.99,
sellingPlanId: "8559493298",
variantIds: {
"The Majorities Shampoo": "67637378875570",
"The Majorities Conditioner": "67637387133106",
"The Majorities Hair Oil": "67637391229106",
"The Majorities Facial Scrub": "67637395620018",
"The Majorities Face Toner": "67637438349490",
"The Majorities Moisturizing Lotion": "67637450932402"
}
};

export const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "https://hair-backend-1.onrender.com";

// Single rank ladder for the whole site (and mirrored in the backend lib/rankTiers.js + mobile app).
export const RANK_TIERS = [
  {
    title: "Nice and Helpful",
    min: 75000000,
    description: "The ultimate beacon of goodwill in The Majorities ecosystem. Unmatched dedication to keeping the community radiant and supportive."
  },
  {
    title: "Servant of the People",
    min: 50000000,
    description: "A revered leader devoted entirely to serving the collective needs, routines, and wellness of the public."
  },
  {
    title: "Servant of the Majorities",
    min: 45000000,
    description: "A pillar of the community who puts the needs of the collective catalog above all personal interests."
  },
  {
    title: "Generalissimo",
    min: 43000000,
    description: "Supreme tactical commander overseeing the distribution, strategy, and direction of The Majorities."
  },
  {
    title: "General Secretary of The Majorities",
    min: 40000000,
    description: "Holds the highest administrative power, shaping platform directives, cultural policies, and community standards."
  },
  {
    title: "Premier of The Majorities",
    min: 35000000,
    description: "Head of executive operations, ensuring every movement across the platform functions with absolute precision."
  },
  {
    title: "Chairman of the Standing Committee of the Majorities Duma",
    min: 30000000,
    description: "Presides over legislative proposals, community votes, and high-level platform policy within The Duma."
  },
  {
    title: "Chairman of the National Committee of the Majorities Political Consultative",
    min: 25000000,
    description: "Gathers consensus across all branches of the community to guide upcoming product directives and initiatives."
  },
  {
    title: "Director of the General Office of the Majorities",
    min: 20000000,
    description: "Manages day-to-day central operations, internal communication flows, and high-priority platform routines."
  },
  {
    title: "Secretary of the Central Commission for Discipline Inspection",
    min: 15000000,
    description: "Guards community integrity by ensuring guidelines, standards, and fair interaction are strictly upheld."
  },
  {
    title: "Politburo Member of The Majorities",
    min: 10000000,
    description: "Part of the elite core governing body making critical policy decisions for the entire ecosystem."
  },
  {
    title: "Secretary of Majorities Committees of Provinces",
    min: 7500000,
    description: "Regional leaders mobilizing local networks, discussions, and grassroots engagement for the brand."
  },
  {
    title: "Commissar of the Majorities",
    min: 5000000,
    description: "Enforces ideological harmony and high morale across forums and community channels."
  },
  {
    title: "Champion of the Majorities",
    min: 4500000,
    description: "A celebrated advocate whose contributions and active presence set the benchmark for everyone else."
  },
  {
    title: "Hero of the Majorities",
    min: 4000000,
    description: "Awarded to members who have demonstrated extraordinary loyalty and long-term commitment to the platform."
  },
  {
    title: "Order of The Majorities",
    min: 3500000,
    description: "Inducted into the highest prestige order for outstanding service to the community catalog."
  },
  {
    title: "Order of the October Revolution",
    min: 3000000,
    description: "Recognizes members who spearheaded massive structural improvements or major viral trends."
  },
  {
    title: "Order of the Red Banner of Labor",
    min: 2500000,
    description: "Honors relentless work ethic, high post volume, and consistent participation in site activities."
  },
  {
    title: "Order of Friendship of Peoples",
    min: 2000000,
    description: "Celebrates those who bridge communities, welcome new members, and foster cross-forum unity."
  },
  {
    title: "Order of the Badge of Honor",
    min: 1500000,
    description: "A mark of distinction granted for exemplary participation and reliable engagement."
  },
  {
    title: "The Salvation of the Drowning",
    min: 1000000,
    description: "Given to helpful members who step in with quick answers and support when others need guidance."
  },
  {
    title: "Supreme Lizard King",
    min: 900000,
    description: "Cold-blooded, unbannable, and operating at the absolute peak of the shadow hierarchy. Controls the entire forum timeline."
  },
  {
    title: "Illuminati CEO",
    min: 800000,
    description: "Running global cosmetic agendas from a standing desk. Approves all secret box formulas behind closed doors."
  },
  {
    title: "Freemason Intern",
    min: 700000,
    description: "Secret handshakes are mandatory. One promotion away from dictating top-secret shampoo formulations."
  },
  {
    title: "Area 51 Landlord",
    min: 600000,
    description: "Keeps the absolute weirdest forum posts and classified beauty hacks locked safely inside restricted sub-boards."
  },
  {
    title: "Bilderberg Offshore Account Manager",
    min: 500000,
    description: "Quietly funding custom 6-product bundles and gifting premium subscriptions across the shadow network."
  },
  {
    title: "Simulation Programmer",
    min: 400000,
    description: "Alters platform themes, post algorithms, and personal care recommendations at a whim."
  },
  {
    title: "Shadow Cabinet Secretary",
    min: 300000,
    description: "Secretly organizing hidden group chats and orchestrating behind-the-scenes discussions within The Duma."
  },
  {
    title: "Redacted Entity",
    min: 200000,
    description: "Blank avatar, mysterious history. Nobody knows who they are, but they are constantly accumulating points."
  },
  {
    title: "Chem-Trail Coordinator",
    min: 100000,
    description: "Spreading spicy takes, aromatic facial toners, and hot debate across all public culture feeds."
  },
  {
    title: "Controlled Opposition",
    min: 50000,
    description: "Intentionally starts friendly product debates in comment threads just to keep engagement metrics soaring."
  },
  {
    title: "Hologram Technician",
    min: 25000,
    description: "Maintains the flawless projection that this community is just a normal, everyday personal care brand."
  },
  {
    title: "Crisis Management Intern",
    min: 10000,
    description: "Sweeping accidental duplicate posts and deleted forum screenshots quietly under the rug."
  },
  {
    title: "Deep State Operative",
    min: 5000,
    description: "Clocking in daily to keep points tallies ticking and product routines running smoothly."
  },
  {
    title: "Subliminal Messenger",
    min: 2500,
    description: "Master of dropping subtle skincare tips and inside jokes disguised as casual forum thoughts."
  },
  {
    title: "Glitch in the Matrix",
    min: 1500,
    description: "Occasionally posts cryptic 60-second voice notes or perspective posts, then disappears into the shadows."
  },
  {
    title: "Birds-Aren't-Real Observer",
    min: 1000,
    description: "Spends way too much time staring out the window waiting for their monthly subscription delivery box."
  },
  {
    title: "Microchipped Normie",
    min: 500,
    description: "Completely compliant. Buys the full 6-product custom set and follows their regimen to the letter."
  },
  {
    title: "Tin Foil Apprentice",
    min: 250,
    description: "Starting to ask questions about the secret algorithms behind tier updates and point rewards."
  },
  {
    title: "Crisis Actor",
    min: 100,
    description: "Only shows up in comment sections when the community needs to simulate drama or boost active user counts."
  },
  {
    title: "Industry Plant",
    min: 50,
    description: "Placed here directly by upper management. Confused by the lore, but happy to build a custom set."
  },
  {
    title: "Comrade",
    min: 1,
    description: "First step into the fold. Welcome to the collective journey."
  }
];

// --- Points System ---
// Single source of truth for how many points each action is worth.
export const POINTS = {
  PROFILE_PICTURE_UPLOAD: 50,        // per picture added
  DUMA_POST: 100,                    // standard Duma post
  DUMA_PROMPT_POST: 150,             // Duma post tied to a prompt
  FOLLOWER_GAINED: 50,               // per follower gained (awarded server-side to the followed user)
  FOLLOW_USER: 50,                   // per user followed
  RECOMMENDATION: 120,               // per recommendation
  INFLUENCER_PARTNER_APPLY: 200,     // Creator / Influencer partner application
  INFLUENCER_PARTNER_APPROVAL: 400,  // awarded server-side on approval
  INFLUENCER_POST: 200,              // per influencer post (awarded server-side)
  PARTNER_APPLY: 300,                // all other partnership applications
  PARTNER_APPROVAL: 300,             // all other partnership approvals (server-side)
};

export const INFLUENCER_PARTNER_CATEGORY = "Creator / Influencer Partners";

// Partner categories keep their original values (the backend and mobile app key off them);
// only the label shown to people changes.
export const WHOLESALE_PARTNER_CATEGORY = "Brand & Retail Partners";
export const PARTNER_CATEGORY_LABELS = {
  [WHOLESALE_PARTNER_CATEGORY]: "Wholesale, Distributor, and Retail Partners",
};
export const partnerCategoryLabel = (category) => PARTNER_CATEGORY_LABELS[category] || category;

export const getPartnerApplyPoints = (category) =>
  category === INFLUENCER_PARTNER_CATEGORY ? POINTS.INFLUENCER_PARTNER_APPLY : POINTS.PARTNER_APPLY;

export const getPartnerApprovalPoints = (category) =>
  category === INFLUENCER_PARTNER_CATEGORY ? POINTS.INFLUENCER_PARTNER_APPROVAL : POINTS.PARTNER_APPROVAL;

// Special rank milestone: reaching this many Duma posts grants the "Lord" prefix
export const LORD_POST_MILESTONE = 15;

export const productsData = {
shampoos: [
{
name: "The Majorities Shampoo",
imageUrl: "/Amazon S.jpg",
images: ["/Amazon S.jpg", "/Amazon S side.jpg", "/Amazon S Back.jpg"],
desc: (
<>
<p><strong>Sulfate-Free Deep Cleansing Shampoo | 3.38 fl oz Travel Size | Provitamin B5, Invisible Volume Boost &amp; Mirror Shine</strong></p>
<p>Reset and revive stressed hair with a salon-grade, sulfate-free deep cleansing wash. This high-foaming formula lifts away heavy buildup, excess oils, and daily pollutants without stripping your scalp's natural moisture—delivering an invisible volume boost that leaves hair bouncy, fresh, and weightless. Powered by Provitamin B5 (Panthenol), it tames static, boosts elasticity, and locks in mirror-like shine.</p>
<p><strong>Sulfate-Free Deep Cleanse:</strong> Formulated with modern, gentle surfactants (Sodium C14-16 Olefin Sulfonate) instead of harsh SLS/SLES sulfates to clarify the scalp without drying out hair.</p>
<p><strong>Invisible Volume Boost:</strong> Removes heavy product residue and excess oil at the root so hair feels light, lifted, and full of natural movement.</p>
<p><strong>Provitamin B5 Shine &amp; Elasticity:</strong> Infused with Panthenol to strengthen strands, reduce static, and leave a smooth, reflective finish.</p>
<p><strong>Daily Use &amp; Signature Scent:</strong> Gentle enough for everyday washing on natural or non-color-treated hair, complete with a premium, long-lasting fragrance.</p>
<p><strong>Ingredients:</strong> Water, Sodium C14-16 Olefin Sulfonate, Cocamidopropyl Betaine, Ceteareth-60 Myristyl Glycol, Polysorbate 80, Lauramide DIPA, Polyquaternium-10, Polyquaternium-7, Panthenol, Fragrance, Caprylyl Glycol, Phenoxyethanol, Citric Acid, Tetrasodium Glutamate Diacetate, Blue 1</p>
<p><strong>Net Content:</strong> 3.38 fl oz (100ml)</p>
</>
)
}
],
conditioners: [
{
name: "The Majorities Conditioner",
imageUrl: "/Amazon hc.jpg", images: ["/Amazon hc.jpg", "/Amazon hc side.png", "/Amazon hc back.jpg"],
desc: (
<>
<p><strong>Intensive Moisturizing Conditioner | 3.38 fl oz Travel Size | Argan, Coconut &amp; Olive Oils, Provitamin B5, Breakage Defense &amp; Cuticle Smoothing</strong></p>
<p>Rescue chronically dry or damaged hair with this intensive moisture therapy. Designed as a clean, minimalist conditioner that delivers maximum hydration without heavy buildup, this ultra-rich formula melts into strands with pure Coconut, Argan, and Olive oils to mend cuticles, eliminate knots, and tame frizz—leaving straight, wavy, or textured hair silky-smooth and resilient.</p>
<p><strong>Intensive Moisture &amp; Cuticle Smoothing:</strong> Infused with pure Argan, Coconut, and Olive oils to deeply hydrate dry strands, seal split cuticles, and restore mirror-like softness.</p>
<p><strong>Breakage Defense &amp; Effortless Detangling:</strong> Melts away stubborn knots and tangles on contact, reducing mechanical breakage and split ends during brushing.</p>
<p><strong>Provitamin B5 Nourishment:</strong> Powered by Panthenol to strengthen hair elasticity, lock in lasting hydration, and protect against daily dryness.</p>
<p><strong>Minimalist, Clean Formula:</strong> Paraben-free and travel-ready, offering lightweight slip and signature fragrance without harsh additives.</p>
<p><strong>Ingredients:</strong> Water, Stearyl Alcohol, Cetyl Alcohol, Glycine Soja (Soybean) Oil, Brassicamidopropyl Dimethylamine, Polysorbate 80, Cocos Nucifera (Coconut) Oil, Argania Spinosa (Argan) Kernel Oil, Olea Europaea (Olive) Fruit Oil, Panthenol, Fragrance, Benzyl Alcohol, Benzoic Acid, Sorbic Acid, Citric Acid, Tetrasodium Glutamate Diacetate, Sodium Hydroxide, Blue 1</p>
<p><strong>Net Content:</strong> 3.38 fl oz (100ml)</p>
</>
)
}
],
oils: [
{
name: "The Majorities Hair Oil",
imageUrl: "/amazon HO.jpg", images: ["/amazon HO.jpg", "/Amazon HO Side.jpg", "/Amazon HO back.jpg"],
desc: (
<>
<p><strong>Lightweight Peppermint Botanical Hair Oil | 3.38 fl oz Travel Size | High-Gloss Shine Treatment, Split End Sealer &amp; Scalp Refresh</strong></p>
<p>Transform dull strands into high-gloss perfection with this ultra-lightweight botanical elixir. Just a few drops seal split ends, tame flyaways, and create a reflective, color-safe shield without heavy weight or greasy buildup—featuring a cooling, invigorating peppermint aroma and Vitamin E nourishment for healthy-looking shine.</p>
<p><strong>High-Gloss Shine &amp; Cuticle Protection:</strong> Seals, conditions, and protects the hair cuticle with a blend of Soybean, Castor, Safflower, and Sunflower seed oils for a smooth, reflective finish.</p>
<p><strong>Ultra-Lightweight, Non-Greasy Formula:</strong> Absorbs quickly into strands to repair the look of split ends and dryness without weighing down fine or natural hair.</p>
<p><strong>Invigorating Peppermint &amp; Vitamin E:</strong> Infused with Peppermint Oil (Mentha Piperita) and Tocopheryl Acetate (Vitamin E) for a cooling, awakening sensory refresh and antioxidant care.</p>
<p><strong>Clean &amp; Travel-Ready:</strong> Paraben-free, color-safe botanical oil packaged in a TSA carry-on friendly 100ml bottle.</p>
<p><strong>Ingredients:</strong> Glycine Soja (Soybean) Oil, Ricinus Communis (Castor) Seed Oil, Carthamus Tinctorius (Safflower) Seed Oil, Helianthus Annuus (Sunflower) Seed Oil, Mentha Piperita (Peppermint) Oil, Tocopheryl Acetate</p>
<p><strong>Net Content:</strong> 3.38 fl oz (100ml)</p>
</>
)
}
],
faceScrubs: [
{
name: "The Majorities Facial Scrub",
imageUrl: "/Amazon fs.jpg", images: ["/Amazon fs.jpg", "/Amazon fs side.jpg", "/Amazon fs back.jpg"],
desc: (
<>
<p><strong>Dual-Action BHA Exfoliating Facial Scrub | 3.38 fl oz Travel Size | Salicylic Acid, Bamboo Stem Powder &amp; Jojoba Esters | Pore Clarifying, Smooth Rough Skin &amp; Impurity Removal</strong></p>
<p>Refine dull, congested skin with this dual-action exfoliating facial scrub and gentle chemical exfoliant. Powered by Salicylic Acid (BHA) alongside micro-fine Bamboo Stem Powder and Jojoba Esters, this creamy facial polish dissolves pore-clogging impurities, smooths rough skin texture, and visibly clears blemishes—leaving your complexion refreshed and balanced without harsh scratching or drying.</p>
<p><strong>Dual-Action Salicylic Acid (BHA) &amp; Physical Polish:</strong> Combines pore-penetrating Salicylic Acid with ultra-fine Bamboo Stem Powder to lift dead skin cells, clear congestion, and promote deep impurity removal.</p>
<p><strong>Gentle Texture Improvement:</strong> Rounded Jojoba Esters and Vitamin E (Tocopheryl Acetate) polish and smooth rough skin and dry patches without micro-tears or tightness.</p>
<p><strong>Targets Blemishes &amp; Dull Tone:</strong> Helps unclog pores, minimize the look of blemishes, and brighten uneven, dull complexion.</p>
<p><strong>Clean &amp; Travel-Ready:</strong> Paraben-free formula packaged in a TSA carry-on friendly 100ml bottle.</p>
<p><strong>Ingredients:</strong> Water, Glycerin, Stearic Acid, Cetyl Alcohol, Glyceryl Stearate, PEG-100 Stearate, Cetearyl Alcohol, Ceteareth-20, Bambusa Arundinacea Stem Powder, Polysorbate 80, Jojoba Esters, Tocopheryl Acetate, Acrylates/C10-30 Alkyl Acrylate Crosspolymer, Salicylic Acid, Fragrance, Caprylyl Glycol, Phenoxyethanol, Citric Acid, Tetrasodium Glutamate Diacetate, Blue 1</p>
<p><strong>Net Content:</strong> 3.38 fl oz (100ml)</p>
</>
)
}
],
toners: [
{
name: "The Majorities Face Toner",
imageUrl: "/Amazon FT.jpg",
images: ["/Amazon FT.jpg", "/Amazon FT side.jpg", "/Amazon FT Back.jpg"],
desc: (
<>
<p><strong>Natural Witch Hazel Facial Toner | 3.38 fl oz Travel Size | Sodium PCA Hydrating Astringent | Pore Tightening, Oil Control, Even-Looking Skin Tone &amp; Matte Finish</strong></p>
<p>Revitalize and balance your complexion with a cool splash of weightless hydration. Formulated as a clean, paraben-free natural Witch Hazel facial toner enhanced with moisture-binding Sodium PCA, this refreshing astringent helps tighten the appearance of pores, control excess oil, and calm skin—promoting an even-looking skin tone and a velvety smooth, hydrated matte finish without heavy residue.</p>
<p><strong>Natural Witch Hazel Astringent &amp; Pore Care:</strong> Helps balance excess oil production, refine and tighten the look of pores, and promote a clearer, more even-looking skin tone.</p>
<p><strong>Weightless Sodium PCA Hydration:</strong> Infused with Sodium PCA to attract and lock in moisture so skin feels cool, calm, and hydrated rather than stripped.</p>
<p><strong>Velvety Matte Finish:</strong> Leaves skin refreshed, balanced, and shine-free—ideal for daily prep before moisturizing or makeup.</p>
<p><strong>Clean &amp; Travel-Ready:</strong> Paraben-free formula with high shelf appeal in a TSA carry-on friendly 100ml bottle.</p>
<p><strong>Ingredients:</strong> Water, Hamamelis Virginiana (Witch Hazel) Water, SD Alcohol 40, Sodium PCA, Phenoxyethanol, Potassium Sorbate, Citric Acid, Blue 1</p>
<p><strong>Net Content:</strong> 3.38 fl oz (100ml)</p>
</>
)
}
],
faceCreams: [
{
name: "The Majorities Moisturizing Lotion",
imageUrl: "/Lotion Front.jpg",
images: ["/Lotion Front.jpg", "/Lotion side.jpg", "/Lotion Back (3).jpg"],
desc: (
<>
<p><strong>Ceramide Barrier Repair Daily Moisturizing Lotion | 3.38 fl oz Travel Size | Hyaluronic Acid &amp; Vitamin E | Lightweight Lotion for Face &amp; Body Hydration</strong></p>
<p>Restore and protect dehydrated skin with a barrier-repairing daily hydration powerhouse for face and body. Formulated with Ceramide NP, Hyaluronic Acid (Sodium Hyaluronate), and Vitamin E (Tocopherol), this whipped, lightweight lotion sinks in deep without greasy residue—delivering an effective daily treatment that locks in moisture and shields against environmental dryness.</p>
<p><strong>Ceramide Barrier Repair:</strong> Fortified with Ceramide NP to strengthen and restore the skin's natural moisture barrier against dryness.</p>
<p><strong>Multi-Layer Daily Hydration:</strong> Combines Hyaluronic Acid (Sodium Hyaluronate), Glycerin, and Caprylic/Capric Triglyceride to instantly quench dehydrated skin on both face and body.</p>
<p><strong>Whipped, Lightweight Lotion Texture:</strong> Fast-absorbing, non-greasy formula melts effortlessly into skin without heavy buildup, making it ideal as a daily treatment.</p>
<p><strong>Antioxidant Vitamin E &amp; Clean Standards:</strong> Enriched with Tocopherol (Vitamin E) in a paraben-free, travel-ready 100ml bottle.</p>
<p><strong>Ingredients:</strong> Water, Caprylic/Capric Triglyceride, Glycerin, Cetearyl Alcohol, Propanediol, Palmitic Acid, Stearic Acid, Dimethicone, Sodium Hyaluronate, Distilled Monoglycerides, Ceteareth-20, Cetyl Esters, Cetyl Alcohol, Isocetyl Alcohol, Ceramide Np, Tocopherol, Carbomer, Fragrance, Caprylyl Glycol, Phenoxyethanol, Sodium Hydroxide, Tetrasodium Glutamate Diacetate</p>
<p><strong>Net Content:</strong> 3.38 fl oz (100ml)</p>
</>
)
}
]
};

// Built from productsData so product images can't drift out of sync
export const PRODUCT_IMAGE_BY_NAME = Object.fromEntries(
  Object.values(productsData).flat().map(product => [product.name, product.imageUrl])
);

export const SOCIAL_FIELDS = [
{ key: 'instagram', label: '📷 Instagram', placeholder: 'instagram.com/yourprofile' },
{ key: 'tiktok', label: '🎵 TikTok', placeholder: 'tiktok.com/@yourprofile' },
{ key: 'snapchat', label: '👻 Snapchat', placeholder: 'snapchat.com/add/yourprofile' },
];
