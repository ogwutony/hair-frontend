// src/pages/DumaPage.jsx
import React, { useEffect, useRef, useState } from 'react';
import { useIsMobile } from '../utils/useIsMobile';
import { Helmet } from 'react-helmet-async';
import { Link, useSearchParams } from 'react-router-dom';
import { CredentialHeader, CredentialExtras } from '../components/CredentialHeader';
import { GuestSubmissionPrompt } from '../components/GuestSubmissionPrompt';
import { RankBadge } from '../components/RankBadge';
import { BACKEND_URL, PRODUCT_IMAGE_BY_NAME, WHOLESALE_PARTNER_CATEGORY, partnerCategoryLabel } from '../utils/constants';
import { getRankTitle, normalizeMediaVideoUrl } from '../utils/helpers';
import { styles } from '../utils/styles';
import { ContentActions } from '../components/ContentActions';
import { AddressLink } from '../components/AddressLink';
import { StarRatingDisplay } from '../components/StarRating';
import { EditDumaPostModal } from '../components/EditDumaPostModal';
import { ImageLightbox, sizedImageUrl } from '../components/ImageLightbox';
import { useModeration } from '../utils/moderation';
import { isPersistedDumaId, fetchDumaFeed } from '../utils/dumaApi';
import { focusPosition, getFocus, isVideoMediaUrl, stripFocus } from '../utils/mediaFocus';
import { cardImage, dumaHubs, isNightlifePost, perspectivePath } from '../utils/perspectiveSeo.mjs';
import { DumaDirectory, ReviewCard, StoreCallout, isPublicPerspective } from '../components/DumaSeoLinks';

// Only index public post content and location tags, never private partner fields.
// Video tile for Duma posts: loads nothing until played (a feed can hold 100+ videos) and
// shows a plain notice instead of a black box when the file can't be delivered.
function DumaVideo({ src, poster }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div style={{ padding: '24px 12px', borderRadius: '8px', background: '#f0f0f0', color: '#666', fontSize: '13px' }}>
        This video is temporarily unavailable.
      </div>
    );
  }
  return (
    <video
      src={src}
      poster={poster}
      style={{ width: '100%', maxHeight: '400px', borderRadius: '8px', backgroundColor: '#000', objectFit: 'contain' }}
      controls
      playsInline
      preload="none"
      onError={() => setFailed(true)}
    />
  );
}

const searchValues = (item) => [
  item.title, item.prompt, item.response, item.reason, item.desc, item.description,
  item.text, item.content, item.name, item.product, item.company, item.brand,
  item.productDescription, item.submitterDisplayName, item.userName, item.username,
  item.location, item.city, item.zip, item.zipCode, item.postalCode, item.address,
].flatMap(value => {
  if (typeof value === 'string' || typeof value === 'number') return [String(value)];
  if (value && typeof value === 'object') return Object.values(value).filter(part => typeof part === 'string' || typeof part === 'number').map(String);
  return [];
});
const normalizeSearch = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const matchesSearch = (item, query) => {
  const text = normalizeSearch(searchValues(item).join(' '));
  return normalizeSearch(query).split(/\s+/).every(term => text.includes(term));
};
const searchSuggestions = (items, query) => {
  const normalized = normalizeSearch(query);
  if (!normalized) return [];
  const seen = new Set();
  return items.flatMap(searchValues).filter(value => {
    const key = normalizeSearch(value);
    if (!key || seen.has(key) || !normalized.split(/\s+/).every(term => key.includes(term))) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => Number(normalizeSearch(b).startsWith(normalized)) - Number(normalizeSearch(a).startsWith(normalized))).slice(0, 6);
};

// Storefront look (themajorities.com): white page, Inter, tight bold headings, black pill
// buttons, a quiet filter row and a borderless 4-column grid.
const DUMA_PAGE_CSS = `
.duma-page { color:#000; }
.duma-hero { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.1fr); gap:48px; align-items:center; margin:0 0 56px; }
.duma-eyebrow { margin:0 0 14px; font-size:12px; text-transform:uppercase; letter-spacing:.2em; color:#333; }
.duma-hero h1 { margin:0 0 14px; font-size:44px; line-height:1.08; font-weight:700; letter-spacing:-.02em; color:#000; }
.duma-sub { margin:0 0 28px; font-size:16px; line-height:1.5; color:#555; max-width:440px; }
.duma-pill { display:inline-block; background:#000; color:#fff; border-radius:999px; padding:14px 28px; font-size:14px; font-weight:600; text-decoration:none; }
.duma-pill:hover { opacity:.85; }
.duma-hero-photos { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
.duma-hero-photos a { display:block; aspect-ratio:5/4; overflow:hidden; border-radius:8px; background:#f5f5f5; }
.duma-hero-photos.n3 a:first-child { grid-row:span 2; aspect-ratio:auto; }
.duma-hero-photos.n1 { grid-template-columns:1fr; }
.duma-hero-photos img { width:100%; height:100%; object-fit:cover; display:block; }
.duma-tabs { display:flex; gap:24px; border-bottom:1px solid #eee; margin:0 0 28px; }
.duma-tabs button { background:none; border:0; border-bottom:2px solid transparent; padding:10px 0; margin-bottom:-1px; font:inherit; font-size:14px; color:#666; cursor:pointer; }
.duma-tabs button[aria-pressed="true"] { color:#000; border-bottom-color:#000; font-weight:600; }
.duma-explore { display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; margin:0 0 20px; }
.duma-explore h2 { margin:0; font-size:22px; font-weight:600; letter-spacing:-.02em; }
.duma-explore-controls { display:flex; align-items:center; gap:22px; flex-wrap:wrap; }
.duma-explore select { appearance:none; -webkit-appearance:none; border:0; border-bottom:1px solid transparent; background:transparent url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23333' stroke-width='1.2'/%3E%3C/svg%3E") no-repeat right center; padding:4px 18px 4px 0; font:inherit; font-size:14px; color:#333; cursor:pointer; max-width:220px; field-sizing:content; }
.duma-explore select:hover, .duma-explore select:focus, .duma-explore select.on { border-bottom-color:#000; color:#000; outline:none; }
.duma-count { font-size:14px; color:#888; }
.duma-search-toggle { width:32px; height:32px; display:grid; place-items:center; background:none; border:0; cursor:pointer; padding:0; }
.duma-search-toggle svg { width:20px; height:20px; fill:none; stroke:#000; stroke-width:1.6; }
.duma-culture-search { margin:0 0 20px; }
.duma-culture-search .duma-search { position:relative; }
.duma-filters-note { margin:-8px 0 18px; font-size:13px; color:#666; }
.duma-filters-note button { background:none; border:0; padding:0; font:inherit; color:#000; text-decoration:underline; cursor:pointer; }
.duma-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:40px 24px; }
@media(max-width:1000px) { .duma-grid { grid-template-columns:repeat(3,minmax(0,1fr)); } }
@media(max-width:760px) {
  .duma-hero { grid-template-columns:1fr; gap:28px; margin-bottom:40px; }
  .duma-hero h1 { font-size:32px; }
  .duma-hero-photos { grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; }
  .duma-hero-photos a, .duma-hero-photos.n3 a:first-child { aspect-ratio:3/4; grid-row:auto; }
  .duma-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:28px 14px; }
  .duma-explore-controls { gap:16px; }
}
`;

const EMPTY_LIST = []; // stable default so effects keyed on it don't re-run every render

// Partner categories, as sent by the Partner page (community.themajorities.com/partner)
const CREATOR_CATEGORY = 'Creator / Influencer Partners';
const COMMUNITY_CATEGORY = 'Community / Venue Partners';
const MARKETPLACE_ACCESS_CATEGORY = 'Marketplace Access';
const REVIEW_REQUEST_CATEGORY = 'Review Request';
const partnerCategoryOf = item => (item.type === 'Partner' ? item.partnerCategory || item.desc || '' : '');
const isPartnerIn = category => item => partnerCategoryOf(item) === category;
export const isCreatorApplication = isPartnerIn(CREATOR_CATEGORY);
export const isReviewRequest = isPartnerIn(REVIEW_REQUEST_CATEGORY);
// Affiliate posts: only product reviews sent from the creator checklist on
// themajorities.com/pages/influencers (the server marks those creatorReview). A creator's
// everyday Culture posts stay in All: the server tags all of them `influencer`, so that flag isn't used.
export const isAffiliatePost = item => item.type === 'Culture' && !!item.creatorReview;

// Top-level Duma sections. Economics groups the commerce views as sub-sections; each partner
// category from the Partner page has its own tab (tab name → partner category).
export const ECONOMICS_PARTNER_TABS = {
  Wholesale: WHOLESALE_PARTNER_CATEGORY, // shown as "Wholesale, Distributor, and Retail Partners"
  Community: COMMUNITY_CATEGORY,
  'Access Request': MARKETPLACE_ACCESS_CATEGORY,
};
const ECONOMICS_SUBSECTIONS = ['Recommendations', ...Object.keys(ECONOMICS_PARTNER_TABS), 'Marketplace'];
// Culture sub-tabs → the list each one shows (keys of `views` below)
const CULTURE_VIEWS = { All: 'Culture', Affiliates: 'CultureAffiliates', 'Review Request': 'CultureReviewRequests', 'Affiliate posts': 'CultureAffiliatePosts' };
const CULTURE_SUBSECTIONS = Object.keys(CULTURE_VIEWS);
// Creator applications, review requests and affiliate posts are members-only tabs, like Economics.
// (Affiliate posts are everyday Culture posts too, so they still show in All.)
const MEMBERS_ONLY_CULTURE = ['Affiliates', 'Review Request', 'Affiliate posts'];
const LOCKED_CULTURE_NAME = { Affiliates: 'our affiliates', 'Review Request': 'review requests', 'Affiliate posts': 'affiliate posts' };
// ?view= links → [section, tab]. Old names still work (partners, influencers, culture-influencers).
const VIEW_PARAMS = {
  recommendations: ['Economics', 'Recommendations'],
  wholesale: ['Economics', 'Wholesale'], partners: ['Economics', 'Wholesale'],
  community: ['Economics', 'Community'],
  'access-request': ['Economics', 'Access Request'],
  marketplace: ['Economics', 'Marketplace'],
  'culture-affiliates': ['Culture', 'Affiliates'], affiliates: ['Culture', 'Affiliates'], influencers: ['Culture', 'Affiliates'],
  'culture-review-requests': ['Culture', 'Review Request'], 'review-requests': ['Culture', 'Review Request'],
  'culture-affiliate-posts': ['Culture', 'Affiliate posts'], 'culture-influencers': ['Culture', 'Affiliate posts'],
};
// Partner page link for each Economics partner tab (/partner?category=…)
const PARTNER_TAB_PARAM = { Wholesale: 'wholesale', Community: 'community', 'Access Request': 'marketplace' };
const CULTURE_EMPTY_TEXT = {
  All: 'No perspectives shared yet. Share yours and contribute to our culture section!',
  Affiliates: 'No affiliates yet. New creator applications will appear here.',
  'Review Request': 'No review requests yet.',
  'Affiliate posts': 'No affiliate posts yet. Reviews posted from the Creator Task Checklist will appear here.',
};
// Invite above the Affiliates list. Hidden from people who are already affiliates.
export const BECOME_CREATOR_TEXT = 'Creators partnering with The Majorities — We need new affiliates.';

// Vote counts under either name: the backend stores yay/nay(/abstain); newer responses also send yes/no
const voteCount = (item, key) => {
const v = (item && item.votes) || {};
if (key === 'yes') return v.yes ?? v.yay ?? 0;
if (key === 'no') return v.no ?? v.nay ?? 0;
return v.abstain ?? 0;
};

const CommentImagePicker = ({ files, onChange, disabled }) => {
const [previewUrls, setPreviewUrls] = useState([]);

useEffect(() => {
const urls = files.map(file => URL.createObjectURL(file));
setPreviewUrls(urls);
return () => urls.forEach(url => URL.revokeObjectURL(url));
}, [files]);

const addFiles = (event) => {
const addedFiles = Array.from(event.target.files || []);
event.target.value = '';
if (files.length + addedFiles.length > 5) {
window.alert('You can attach up to 5 images.');
}
onChange([...files, ...addedFiles].slice(0, 5));
};

return (
<div>
<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={disabled} aria-label="Attach images" onChange={addFiles} />
{previewUrls.length > 0 && (
<div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
{previewUrls.map((url, index) => (
<div key={`${files[index]?.name}-${index}`} style={{ position: 'relative' }}>
<img src={url} alt={`Comment attachment ${index + 1} preview`} style={{ width: '72px', height: '72px', objectFit: 'cover', borderRadius: '6px' }} />
<button type="button" aria-label={`Remove image ${index + 1}`} disabled={disabled} onClick={() => onChange(files.filter((_, fileIndex) => fileIndex !== index))} style={{ position: 'absolute', top: '2px', right: '2px', border: 'none', borderRadius: '50%', background: '#222', color: '#fff', width: '22px', height: '22px', cursor: 'pointer' }}>×</button>
</div>
))}
</div>
)}
</div>
);
};

export const DumaPage = ({ items = EMPTY_LIST, authToken, userEmail, rankTitle, rankScore, onAddPoints, userAvatar, following = EMPTY_LIST, onFollowUser, influencerApplied = false }) => {
const isMobile = useIsMobile();
const [queryParams] = useSearchParams();
const requestedView = queryParams.get('view');
const [dumaItems, setDumaItems] = useState(() => items.filter(item => isPersistedDumaId(item._id || item.id)));
const [dumaLoading, setDumaLoading] = useState(true);
const [dumaError, setDumaError] = useState('');
const [dumaRetry, setDumaRetry] = useState(0);
const [dumaSlow, setDumaSlow] = useState(false);
const [marketplaceLoading, setMarketplaceLoading] = useState(true);
const [marketplaceSlow, setMarketplaceSlow] = useState(false);
const [marketplaceError, setMarketplaceError] = useState('');
const [marketplaceRetry, setMarketplaceRetry] = useState(0);
const [editingItem, setEditingItem] = useState(null);
const [lightbox, setLightbox] = useState(null); // { photos, index }
const openLightbox = (mediaList, url) => {
const photos = mediaList.filter(u => !isVideoMediaUrl(u));
setLightbox({ photos: photos.map(stripFocus), index: Math.max(0, photos.indexOf(url)) });
};
const handlePostEdited = (updated) => {
const id = getItemId(updated) || getItemId(editingItem);
setDumaItems(prev => prev.map(it => (getItemId(it) === id ? { ...it, ...updated } : it)));
setEditingItem(null);
};
const { isHiddenItem, isBlocked, hidden: hiddenIds } = useModeration();
const [userVotes, setUserVotes] = useState({});
const [showScores, setShowScores] = useState({});
const [comments, setComments] = useState({});
const [commentText, setCommentText] = useState({});
const [commentImages, setCommentImages] = useState({});
const [commentSubmitting, setCommentSubmitting] = useState({});
const [searchQuery, setSearchQuery] = useState('');
// "Explore the spots" row: hub filters (slugs), sort order and the search toggle
const [spotFilter, setSpotFilter] = useState({ area: '', city: '', topic: '' });
const [spotSort, setSpotSort] = useState('newest');
const [searchShown, setSearchShown] = useState(false);
const [searchOpen, setSearchOpen] = useState(false);
const [activeSuggestion, setActiveSuggestion] = useState(-1);
const searchRef = useRef(null);
const [requestedSection, requestedTab] = VIEW_PARAMS[requestedView] || [];
const [activeSection, setActiveSection] = useState(requestedSection === 'Economics' ? 'Economics' : 'Culture');
const [cultureSection, setCultureSection] = useState(requestedSection === 'Culture' ? requestedTab : 'All');
const [economicsSection, setEconomicsSection] = useState(requestedSection === 'Economics' ? requestedTab : 'Recommendations');
const [marketplaceListings, setMarketplaceListings] = useState([]);
const [boostingId, setBoostingId] = useState(null);
const [socialFeedLoaded, setSocialFeedLoaded] = useState(false);
const [socialFeedUnavailable, setSocialFeedUnavailable] = useState(false);
const socialFeedFallbackLocked = useRef(false);
const socialFeedUrl = process.env.REACT_APP_SOCIAL_FEED_URL;
const getRecommendationImage = (item) => item.imageUrl || (Array.isArray(item.mediaUrls) ? stripFocus(item.mediaUrls.find(u => typeof u === 'string' && !isVideoMediaUrl(u))) : null) || PRODUCT_IMAGE_BY_NAME[item.name] || PRODUCT_IMAGE_BY_NAME[item.product] || null;
const getItemId = (itemOrId) => String(typeof itemOrId === 'object' ? itemOrId?._id || itemOrId?.id || '' : itemOrId || '');

const isFeaturedContributor = (item) =>
item.featuredOnInstagram || item.socialEngagement >= 100 || voteCount(item, 'yes') >= 10;

useEffect(() => {
const controller = new AbortController();
setDumaLoading(true);
setDumaSlow(false);
setDumaError('');
fetchDumaFeed('/api/duma', { authToken, signal: controller.signal, onSlow: () => setDumaSlow(true) }).then(data => {
if (!controller.signal.aborted) setDumaItems(data);
}).catch(error => {
if (controller.signal.aborted) return;
console.error('Failed to load Duma feed:', error);
setDumaError(error.message || 'Unable to reach The Duma. Please try again.');
}).finally(() => { if (!controller.signal.aborted) { setDumaLoading(false); setDumaSlow(false); } });
return () => controller.abort();
}, [items, authToken, dumaRetry]);

// The marketplace has its own public feed and independent loading/error state.
useEffect(() => {
const controller = new AbortController();
setMarketplaceLoading(true);
setMarketplaceSlow(false);
setMarketplaceError('');
fetchDumaFeed('/api/marketplace', { authToken, signal: controller.signal, onSlow: () => setMarketplaceSlow(true) }).then(data => {
if (!controller.signal.aborted) setMarketplaceListings(data);
}).catch(error => {
if (controller.signal.aborted) return;
console.error('Failed to load marketplace feed:', error);
setMarketplaceError(error.message || 'Unable to reach the Marketplace. Please try again.');
}).finally(() => { if (!controller.signal.aborted) { setMarketplaceLoading(false); setMarketplaceSlow(false); } });
return () => controller.abort();
}, [authToken, marketplaceRetry]);

useEffect(() => {
if (!socialFeedUrl) return undefined;
socialFeedFallbackLocked.current = false;
setSocialFeedLoaded(false);
setSocialFeedUnavailable(false);
const fallbackTimer = window.setTimeout(() => {
socialFeedFallbackLocked.current = true;
setSocialFeedUnavailable(true);
}, 5000);
return () => window.clearTimeout(fallbackTimer);
}, [socialFeedUrl]);

const handleBoostListing = async (listingId) => {
if (!authToken) return alert("Please log in to boost listings.");
if (!window.confirm("Boost this listing to the top for 24 hours? This costs 500 points.")) return;
setBoostingId(listingId);
try {
const response = await fetch(`${BACKEND_URL}/api/marketplace/boost`, {
method: 'POST',
headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + authToken },
body: JSON.stringify({ listingId })
});
const data = await response.json();
if (response.ok) {
const boostedItem = data.item;
setMarketplaceListings(prev => {
const now = new Date();
const updated = prev.map(item => (item._id || item.id) === listingId ? { ...item, boostedUntil: boostedItem?.boostedUntil || data.boostedUntil } : item);
return [...updated].sort((a, b) => {
const aBoosted = a.boostedUntil && new Date(a.boostedUntil) > now ? 1 : 0;
const bBoosted = b.boostedUntil && new Date(b.boostedUntil) > now ? 1 : 0;
if (bBoosted !== aBoosted) return bBoosted - aBoosted;
if (aBoosted && bBoosted) return new Date(b.boostedUntil) - new Date(a.boostedUntil);
return new Date(b.createdAt) - new Date(a.createdAt);
});
});
if (onAddPoints) onAddPoints(-500);
} else {
alert(data.error || "Failed to boost listing.");
}
} catch (err) {
alert("Failed to boost listing.");
}
setBoostingId(null);
};

useEffect(() => {
if (!authToken) { setUserVotes({}); return undefined; }
let cancelled = false;
fetch(`${BACKEND_URL}/api/duma/votes/mine`, { headers: { Authorization: 'Bearer ' + authToken } })
.then(r => (r.ok ? r.json() : null))
.then(data => {
if (cancelled || !data || typeof data.votes !== 'object') return;
setUserVotes(prev => ({ ...data.votes, ...prev }));
setShowScores(prev => ({ ...Object.fromEntries(Object.keys(data.votes).map(id => [id, true])), ...prev }));
})
.catch(() => {});
return () => { cancelled = true; };
}, [authToken]);

const handleVote = async (itemId, voteType) => {
const normalizedItemId = getItemId(itemId);
if (!authToken) return alert("Please log in to vote.");
if (userVotes[normalizedItemId]) return;

setUserVotes(prev => ({ ...prev, [normalizedItemId]: voteType }));
setShowScores(prev => ({ ...prev, [normalizedItemId]: true }));
setDumaItems(prev => prev.map(item => {
if (getItemId(item) !== normalizedItemId) return item;
const counts = { yes: voteCount(item, 'yes'), no: voteCount(item, 'no'), abstain: voteCount(item, 'abstain') };
return {
...item,
votes: { ...(item.votes || {}), ...counts, [voteType]: counts[voteType] + 1 }
};
}));
try {
const response = await fetch(`${BACKEND_URL}/api/duma/${normalizedItemId}/vote`, {
method: 'POST',
headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + authToken },
body: JSON.stringify({ vote: voteType })
});
if (response.ok) {
const data = await response.json();
if (data.votes) {
setDumaItems(prev => prev.map(item => getItemId(item) === normalizedItemId ? { ...item, votes: data.votes } : item));
}
if (voteType === 'yes' && onAddPoints) onAddPoints(10);
return;
}
if (response.status === 409) {
const data = await response.json().catch(() => ({}));
setUserVotes(prev => ({ ...prev, [normalizedItemId]: data.yourVote || voteType }));
if (data.votes) {
setDumaItems(prev => prev.map(item => getItemId(item) === normalizedItemId ? { ...item, votes: data.votes } : item));
}
return;
}
throw new Error('Vote request failed');
} catch (err) {
console.error("Voting failed:", err);
setUserVotes(prev => {
const next = { ...prev };
delete next[normalizedItemId];
return next;
});
setShowScores(prev => {
const next = { ...prev };
delete next[normalizedItemId];
return next;
});
setDumaItems(prev => prev.map(item => {
if (getItemId(item) !== normalizedItemId) return item;
const existingVotes = item.votes || { yes: 0, no: 0, abstain: 0 };
return {
...item,
votes: {
...existingVotes,
[voteType]: Math.max((existingVotes[voteType] || 1) - 1, 0)
}
};
}));
}
};

const handleDeletePost = async (itemId) => {
if (!authToken) return alert("Please log in to delete posts.");
if (!window.confirm("Are you sure you want to delete this post?")) return;
try {
const response = await fetch(`${BACKEND_URL}/api/duma/${itemId}`, {
method: 'DELETE',
headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` }
});
if (response.ok) {
setDumaItems(prev => prev.filter(item => (item._id || item.id) !== itemId));
} else {
alert("Failed to delete post.");
}
} catch (err) {
console.error("Delete failed:", err);
alert("Failed to delete post.");
}
};

const handleCommentSubmit = async (item, itemId) => {
const text = (commentText[itemId] || '').trim();
const images = commentImages[itemId] || EMPTY_LIST;
if (!authToken || !userEmail || (!text && images.length === 0) || commentSubmitting[itemId]) return;

const formData = new FormData();
formData.append('text', text);
images.forEach(image => formData.append('images', image));
setCommentSubmitting(prev => ({ ...prev, [itemId]: true }));
try {
const response = await fetch(`${BACKEND_URL}/api/posts/${encodeURIComponent(itemId)}/comments`, {
method: 'POST',
headers: { Authorization: 'Bearer ' + authToken },
body: formData
});
const data = await response.json().catch(() => ({}));
if (!response.ok) throw new Error(data.error || 'Failed to post comment.');
if (!data.comment) throw new Error('The comment response was invalid.');

setComments(prev => ({
...prev,
[itemId]: [...(prev[itemId] || item.comments || []), data.comment]
}));
// Keep the saved comment on the post itself so it survives a feed refresh
setDumaItems(prev => prev.map(it => getItemId(it) === getItemId(itemId) ? { ...it, comments: [...(it.comments || []), data.comment] } : it));
setCommentText(prev => ({ ...prev, [itemId]: '' }));
setCommentImages(prev => ({ ...prev, [itemId]: [] }));
} catch (error) {
window.alert(error.message || 'Failed to post comment.');
} finally {
setCommentSubmitting(prev => ({ ...prev, [itemId]: false }));
}
};

const handleDeleteComment = async (itemId, commentId) => {
if (!commentId || !window.confirm('Delete this comment?')) return;
try {
const res = await fetch(`${BACKEND_URL}/api/posts/${encodeURIComponent(itemId)}/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + authToken } });
const data = await res.json().catch(() => ({}));
if (!res.ok) throw new Error(data.error || 'Failed to delete comment.');
setComments(prev => {
const item = dumaItems.find(i => getItemId(i) === itemId);
const list = prev[itemId] || item?.comments || [];
return { ...prev, [itemId]: list.filter(c => c._id !== commentId) };
});
} catch (error) {
window.alert(error.message || 'Failed to delete comment.');
}
};

const renderCommentSection = (item, itemId) => {
// Hide comments you reported and comments from people you blocked
const itemComments = (comments[itemId] || item.comments || []).filter(c => !isBlocked(c.author) && !hiddenIds.includes(String(c._id || '')));
const images = commentImages[itemId] || [];
const text = commentText[itemId] || '';
const isSubmitting = !!commentSubmitting[itemId];
const canComment = isPersistedDumaId(itemId);

return (
<div style={{ borderTop: '2px solid #eee', paddingTop: '12px', marginTop: '14px' }}>
<h4 style={{ fontSize: '13px', color: '#555', margin: '0 0 12px', fontWeight: '700' }}>Comments ({itemComments.length})</h4>
{itemComments.map((comment, index) => (
<div key={comment._id || index} style={{ backgroundColor: '#f9f9f9', padding: '10px', borderRadius: '6px', marginBottom: '8px', borderLeft: '3px solid #3498db' }}>
<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
<p style={{ fontSize: '11px', fontWeight: '600', color: '#222', margin: '0 0 4px' }}>{comment.authorDisplayName || comment.author}</p>
<ContentActions variant="menu" contentId={String(comment._id || '')} contentType="comment" authorEmail={comment.author} authorName={comment.authorDisplayName} authToken={authToken} userEmail={userEmail} onDelete={() => handleDeleteComment(itemId, comment._id)} />
</div>
{comment.text && <p style={{ fontSize: '12px', color: '#666', margin: '0 0 4px', whiteSpace: 'pre-wrap' }}>{comment.text}</p>}
{comment.imageUrls?.length > 0 && (
<div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' }}>
{comment.imageUrls.map((url, imageIndex) => <img key={url + imageIndex} src={url} alt={`Comment attachment ${imageIndex + 1}`} loading="lazy" style={{ maxWidth: '180px', maxHeight: '180px', objectFit: 'cover', borderRadius: '6px' }} />)}
</div>
)}
<p style={{ fontSize: '10px', color: '#aaa', margin: 0 }}>{comment.createdAt ? new Date(comment.createdAt).toLocaleString() : comment.timestamp}</p>
</div>
))}
{!canComment ? (
<p style={{ margin: '10px 0 0', fontSize: '12px', color: '#666' }}>Comments open once this post has been saved to The Duma.</p>
) : authToken && userEmail ? (
<div>
<div style={{ display: 'flex', gap: '8px' }}>
<input type="text" aria-label="Comment text" placeholder="Add a comment..." style={{ flex: 1, minWidth: 0, padding: '8px', borderRadius: '6px', border: '1px solid #ddd', fontSize: '12px' }} value={text} disabled={isSubmitting} onChange={event => setCommentText(prev => ({ ...prev, [itemId]: event.target.value }))} />
<button type="button" disabled={isSubmitting || (!text.trim() && images.length === 0)} onClick={() => handleCommentSubmit(item, itemId)} style={{ padding: '8px 16px', backgroundColor: '#222', color: '#fff', border: 'none', borderRadius: '6px', cursor: isSubmitting ? 'wait' : 'pointer', fontSize: '12px', fontWeight: '600', opacity: isSubmitting || (!text.trim() && images.length === 0) ? 0.6 : 1 }}>{isSubmitting ? 'Posting…' : 'Post'}</button>
</div>
<div style={{ marginTop: '8px' }}>
<CommentImagePicker files={images} disabled={isSubmitting} onChange={nextImages => setCommentImages(prev => ({ ...prev, [itemId]: nextImages }))} />
</div>
</div>
) : (
<p style={{ margin: '10px 0 0', fontSize: '12px', color: '#666' }}>
<Link to="/login" style={{ color: '#1f4f99', fontWeight: 600 }}>Log in</Link> or <Link to="/signup" style={{ color: '#1f4f99', fontWeight: 600 }}>register</Link> to post a comment.
</p>
)}
</div>
);
};

// Uploaded images and videos for a post, shown inline
const renderMedia = (item) => {
const mediaList = Array.isArray(item.mediaUrls) && item.mediaUrls.length > 0
? item.mediaUrls
: item.mediaUrl ? [item.mediaUrl] : [];
if (mediaList.length === 0) return null;
return (
<div style={{ display: 'grid', gridTemplateColumns: mediaList.length === 1 ? '1fr' : 'repeat(auto-fill, minmax(150px, 1fr))', gap: '8px', margin: '15px 0', background: '#fafafa', padding: '10px', borderRadius: '12px', border: '1px solid #eee' }}>
{mediaList.map((url, idx) => (
<div key={idx} style={{ textAlign: 'center' }}>
{isVideoMediaUrl(url) ? (
<DumaVideo
src={normalizeMediaVideoUrl(url)}
poster={url.includes('cloudinary.com') ? sizedImageUrl(stripFocus(url).replace(/\.(mp4|mov|webm|m4v)$/i, '.jpg'), 1080) : undefined}
/>
) : (
<img
src={sizedImageUrl(url, 1080)}
alt={`Attachment ${idx + 1}`}
title="Double-click to enlarge"
tabIndex={0}
loading="lazy"
onDoubleClick={() => openLightbox(mediaList, url)}
onKeyDown={(e) => { if (e.key === 'Enter') openLightbox(mediaList, url); }}
// A single photo is shown whole (scaled down, never cropped). In a multi-photo grid the
// tiles share one height and are cropped: the author's focus point stays in view, and
// photos without one are anchored to the top so heads and faces aren't cut off.
style={mediaList.length === 1
 ? { display: 'block', width: '100%', height: 'auto', maxHeight: '600px', objectFit: 'contain', objectPosition: focusPosition(url), borderRadius: '8px', cursor: 'zoom-in' }
 : { display: 'block', width: '100%', height: '200px', objectFit: 'cover', objectPosition: getFocus(url) ? focusPosition(url) : '50% 0%', borderRadius: '8px', cursor: 'zoom-in' }}
onError={(e) => {
 // Resized copy failed: try the original once, then the placeholder
 if (!e.currentTarget.dataset.triedOriginal) { e.currentTarget.dataset.triedOriginal = '1'; e.currentTarget.src = stripFocus(url); return; }
 e.currentTarget.onerror = null;
 e.currentTarget.style.display = 'none';
 }} />
)}
</div>
))}
</div>
);
};

// Apply moderation and access rules before generating results or suggestions.
const visibleItems = dumaItems.filter(item => !isHiddenItem(item));
// Already an affiliate: the account says it applied as a creator, or this person's creator application is in the feed
const sameEmail = (a, b) => !!a && !!b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
const isAffiliate = influencerApplied || (!!userEmail && dumaItems.some(item => isCreatorApplication(item) && sameEmail(item.submittedBy, userEmail)));
// Economics and partner submissions (Affiliates, Review Request) are members-only: signed-out
// visitors get a sign-in prompt, and those posts are left out of counts and search suggestions.
const economicsLocked = !authToken;
const views = {
// The feed is nightlife, bars and restaurants: posts tied to a venue or street address.
// Off-topic posts (no place) keep their own pages and stay on /perspectives.
Culture: visibleItems.filter(item => (item.section === "Cultural" || item.category === "Culture" || item.type === "Video" || item.type === "Culture") && isNightlifePost(item)),
CultureAffiliates: economicsLocked ? [] : visibleItems.filter(isCreatorApplication),
CultureReviewRequests: economicsLocked ? [] : visibleItems.filter(isReviewRequest),
CultureAffiliatePosts: economicsLocked ? [] : visibleItems.filter(isAffiliatePost),
Recommendations: economicsLocked ? [] : visibleItems.filter(item => item.type === "Product Recommendation" || item.type === "Recommendation"),
...Object.fromEntries(Object.entries(ECONOMICS_PARTNER_TABS).map(([tab, category]) => [tab, economicsLocked ? [] : visibleItems.filter(isPartnerIn(category))])),
Marketplace: economicsLocked ? [] : marketplaceListings.filter(item => !isHiddenItem(item)),
};
// activeView is the list actually on screen: a Culture list, or the chosen Economics sub-section
const activeView = activeSection === 'Economics' ? economicsSection : CULTURE_VIEWS[cultureSection];
const isCultureView = activeSection === 'Culture';
const cultureLocked = isCultureView && economicsLocked && MEMBERS_ONLY_CULTURE.includes(cultureSection);
// Neighborhood / city / topic hub links (/duma/deep-ellum …), from the public posts only
const hubs = dumaHubs(views.Culture.filter(isPublicPerspective));
const sectionCounts = {
Culture: views.Culture.length,
Economics: new Set(ECONOMICS_SUBSECTIONS.flatMap(key => views[key].map(item => item._id || item.id))).size,
};
const activeLoading = activeView === 'Marketplace' ? marketplaceLoading : dumaLoading;
const activeError = activeView === 'Marketplace' ? marketplaceError : dumaError;
const activeSlow = activeView === 'Marketplace' ? marketplaceSlow : dumaSlow;
const countLabel = view => {
if (economicsLocked && (view === 'Economics' || ECONOMICS_SUBSECTIONS.includes(view))) return '🔒';
const loading = view === 'Marketplace' ? marketplaceLoading : view === 'Economics' ? dumaLoading || marketplaceLoading : dumaLoading;
const error = view === 'Marketplace' ? marketplaceError : view === 'Economics' ? dumaError || marketplaceError : dumaError;
return loading ? '…' : error ? '—' : (sectionCounts[view] ?? views[view]?.length ?? 0);
};
const viewLabel = activeSection === 'Economics' ? `Economics › ${economicsSection}` : cultureSection === 'All' ? 'Culture' : `Culture › ${cultureSection}`;
// Signed-out visitors don't see the members-only tabs at all; they appear once the person logs in.
// A tab stays only while it is the one on screen (a shared link such as ?section=economics), so its sign-in prompt has a label.
const visibleSections = Object.keys(sectionCounts).filter(section => !economicsLocked || section !== 'Economics' || activeSection === section);
const visibleCultureSubsections = CULTURE_SUBSECTIONS.filter(sub => (!economicsLocked || !MEMBERS_ONLY_CULTURE.includes(sub) || cultureSection === sub)
  // Empty tabs stay hidden until they have posts (or are the one on screen)
  && (sub === 'All' || cultureSection === sub || dumaLoading || views[CULTURE_VIEWS[sub]].length > 0 || (MEMBERS_ONLY_CULTURE.includes(sub) && !economicsLocked)));
const cultureSubCount = sub => (economicsLocked && MEMBERS_ONLY_CULTURE.includes(sub) ? '🔒' : dumaLoading ? '…' : dumaError ? '—' : views[CULTURE_VIEWS[sub]].length);
// Lower-case name of what is loading or failed, e.g. "affiliate posts"
const activeViewName = (activeSection === 'Economics' ? economicsSection : cultureSection === 'All' ? 'Culture' : cultureSection).toLowerCase();
const suggestions = searchSuggestions(views[activeView], searchQuery);
const hubIds = slug => new Set(((hubs.find(h => h.slug === slug) || {}).items || []).map(i => String(i._id || i.id)));
const spotSets = Object.values(spotFilter).filter(Boolean).map(hubIds);
const ratingOf = item => (Number.isInteger(Number(item.rating)) ? Number(item.rating) : 0);
const timeOf = item => new Date(item.createdAt || item.updatedAt || 0).getTime() || 0;
const culturalItems = (isCultureView ? views[activeView] : [])
  .filter(item => matchesSearch(item, searchQuery))
  .filter(item => cultureSection !== 'All' || spotSets.every(set => set.has(String(item._id || item.id))))
  .sort((a, b) => (cultureSection === 'All' && spotSort === 'rating' ? ratingOf(b) - ratingOf(a) : 0) || (cultureSection === 'All' ? timeOf(b) - timeOf(a) : 0));
// Hero photos: the best-rated, newest venue posts that have a picture
const heroPicks = [...views.Culture].filter(item => cardImage(item))
  .sort((a, b) => (ratingOf(b) - ratingOf(a)) || (timeOf(b) - timeOf(a))).slice(0, 4);
const recommendationItems = views.Recommendations.filter(item => matchesSearch(item, searchQuery));
const partnerTabCategory = activeSection === 'Economics' ? ECONOMICS_PARTNER_TABS[economicsSection] : null;
const partnerItems = partnerTabCategory ? views[economicsSection].filter(item => matchesSearch(item, searchQuery)) : [];
const marketplaceItems = views.Marketplace.filter(item => matchesSearch(item, searchQuery));
const resultCount = views[activeView].filter(item => matchesSearch(item, searchQuery)).length;
const resetSearchUi = () => { setSearchOpen(false); setActiveSuggestion(-1); };
const chooseSuggestion = (value) => {
setSearchQuery(value);
setSearchOpen(false);
setActiveSuggestion(-1);
searchRef.current?.focus();
};

return (
<div className="duma-page" style={{ padding: isMobile ? '24px 16px' : '48px 40px', maxWidth: '1180px', margin: '0 auto', flex: '1 1 auto', minWidth: 0, boxSizing: 'border-box', background: '#fff' }}>
<style>{DUMA_PAGE_CSS}</style>
<Helmet>
<title>The Duma | Dallas Nightlife, Bar &amp; Restaurant Reviews</title>
<meta name="description" content="Nightlife, bar, and restaurant reviews across Dallas, Austin, Fort Worth, and Addison — cover charges, dress codes, music, and honest local vibes." />
<link rel="canonical" href="https://community.themajorities.com/duma" />
</Helmet>
{socialFeedUrl && (
<section style={{ marginBottom: '30px', border: '1px solid #eee', borderRadius: '12px', overflow: 'hidden' }} aria-label="Live #TheMajorities social feed">
{!socialFeedLoaded && !socialFeedUnavailable && (
<div style={{ padding: '24px', textAlign: 'center', color: '#666', backgroundColor: '#fafafa' }}>
Loading the live social feed...
</div>
)}
{socialFeedUnavailable ? (
<div style={{ padding: '24px', textAlign: 'center', color: '#666', backgroundColor: '#fafafa' }}>
The live social feed is unavailable right now.
</div>
) : (
<iframe title="Live #TheMajorities social feed" src={socialFeedUrl} style={{ display: socialFeedLoaded ? 'block' : 'none', width: '100%', minHeight: '420px', border: 0 }} loading="lazy" onLoad={() => {
if (socialFeedFallbackLocked.current) return;
setSocialFeedLoaded(true);
setSocialFeedUnavailable(false);
}} />
)}
</section>
)}
<section className="duma-hero" aria-labelledby="duma-title">
<div className="duma-hero-text">
<p className="duma-eyebrow">The Duma</p>
<h1 id="duma-title">Nightlife, bar, and restaurant reviews.</h1>
<p className="duma-sub">Honest takes from people who went — cover, dress code, music and the vibe.</p>
<Link to={authToken ? '/culture' : '/login'} className="duma-pill">Write a review</Link>
</div>
{heroPicks.length > 0 && (
<div className={`duma-hero-photos n${heroPicks.length}`} aria-hidden="true">
{heroPicks.map(item => { const img = cardImage(item, 720); return (
<Link key={item._id || item.id} to={perspectivePath(item)} tabIndex={-1}><img src={img.src} alt="" style={{ objectPosition: img.position }} onError={e => { e.currentTarget.style.visibility = 'hidden'; }} /></Link>
); })}
</div>
)}
</section>
{/* Members see more than one section; visitors only have the reviews, so no tabs for them */}
{visibleSections.length > 1 && (
<div className="duma-tabs" aria-label="Duma sections">
{visibleSections.map(section => <button key={section} type="button" aria-pressed={activeSection === section} onClick={() => { setActiveSection(section); resetSearchUi(); }}>{section} ({countLabel(section)})</button>)}
</div>
)}
{isCultureView && (
<div className="duma-explore">
<h2>Explore the spots</h2>
<div className="duma-explore-controls">
{cultureSection === 'All' && [['area', 'Neighborhood'], ['city', 'City'], ['topic', 'Vibe']].map(([kind, label]) => {
const options = hubs.filter(h => h.kind === kind);
if (!options.length) return null;
return (
<select key={kind} aria-label={label} value={spotFilter[kind]} onChange={e => setSpotFilter(prev => ({ ...prev, [kind]: e.target.value }))} className={spotFilter[kind] ? 'on' : ''}>
<option value="">{label}</option>
{options.map(h => <option key={h.slug} value={h.slug}>{h.short || h.name}</option>)}
</select>
);
})}
{cultureSection === 'All' && (
<select aria-label="Sort" value={spotSort} onChange={e => setSpotSort(e.target.value)}>
<option value="newest">Sort: Newest</option>
<option value="rating">Sort: Top rated</option>
</select>
)}
<span className="duma-count">{dumaLoading ? '' : `${culturalItems.length} ${culturalItems.length === 1 ? 'spot' : 'spots'}`}</span>
<button type="button" className="duma-search-toggle" aria-label="Search" aria-expanded={searchShown || !!searchQuery} onClick={() => { setSearchShown(v => !v); setTimeout(() => searchRef.current?.focus(), 0); }}>
<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
</button>
</div>
</div>
)}
{isCultureView && (searchShown || searchQuery) && <div className="duma-culture-search"><div className="duma-search" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false); }}>
<input ref={searchRef} type="search" role="combobox" aria-label="Search Duma posts" aria-autocomplete="list" aria-expanded={searchOpen && suggestions.length > 0} aria-controls="duma-search-suggestions" aria-activedescendant={searchOpen && activeSuggestion >= 0 && suggestions[activeSuggestion] ? `duma-suggestion-${activeSuggestion}` : undefined} placeholder="Search by name, city, ZIP code, or address..." value={searchQuery} onFocus={() => setSearchOpen(true)} onChange={event => { setSearchQuery(event.target.value); setSearchOpen(true); setActiveSuggestion(-1); }} onKeyDown={event => {
if (event.key === 'Escape') { setSearchOpen(false); setActiveSuggestion(-1); }
if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && suggestions.length) {
event.preventDefault(); setSearchOpen(true); setActiveSuggestion(index => (index + (event.key === 'ArrowDown' ? 1 : suggestions.length - 1) + suggestions.length) % suggestions.length);
}
if (event.key === 'Enter') { event.preventDefault(); if (searchOpen && suggestions[activeSuggestion]) chooseSuggestion(suggestions[activeSuggestion]); else setSearchOpen(false); }
}} style={{ width:'100%', boxSizing:'border-box', height:36, padding:'6px 12px', border:'1px solid #aaa', borderRadius:8, fontSize:16 }} />
{searchOpen && suggestions.length > 0 && <ul id="duma-search-suggestions" role="listbox" aria-label="Search suggestions" style={{ position:'absolute', top:'100%', left:0, right:0, zIndex:20, margin:'4px 0 0', padding:4, listStyle:'none', background:'#fff', border:'1px solid #ddd', borderRadius:8, boxShadow:'0 4px 12px #0002' }}>
{suggestions.map((value, index) => <li key={value} id={`duma-suggestion-${index}`} role="option" aria-selected={index === activeSuggestion} onMouseDown={event => event.preventDefault()} onClick={() => chooseSuggestion(value)} style={{ padding:'12px', cursor:'pointer', overflowWrap:'anywhere', background:index === activeSuggestion ? '#eee' : '#fff' }}>{value}</li>)}
</ul>}
</div>
</div>}
{isCultureView && Object.values(spotFilter).some(Boolean) && cultureSection === 'All' && (
<p className="duma-filters-note">Filtered by {hubs.filter(h => Object.values(spotFilter).includes(h.slug)).map(h => h.short || h.name).join(' · ')} · <button type="button" onClick={() => setSpotFilter({ area: '', city: '', topic: '' })}>Clear</button></p>
)}
{!isCultureView && (
<div className="duma-controls">
<style>{`
.duma-controls { display:flex; align-items:center; gap:12px; margin-bottom:20px; border-bottom:2px solid #eee; padding-bottom:15px; }
.duma-categories { display:flex; gap:8px; overflow-x:auto; min-width:0; }
.duma-search { position:relative; flex:1 0 220px; min-width:0; }
.duma-controls > a { justify-content:center; white-space:nowrap; }
@media(max-width:1100px) { .duma-controls { flex-direction:column; align-items:stretch; } .duma-search { flex:auto; width:100%; } .duma-controls > a { margin-left:0 !important; } }
`}</style>
<div className="duma-search" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false); }}>
<input ref={searchRef} type="search" role="combobox" aria-label="Search Duma posts" aria-autocomplete="list" aria-expanded={searchOpen && suggestions.length > 0} aria-controls="duma-search-suggestions" aria-activedescendant={searchOpen && activeSuggestion >= 0 && suggestions[activeSuggestion] ? `duma-suggestion-${activeSuggestion}` : undefined} placeholder="Search by name, city, ZIP code, or address..." value={searchQuery} onFocus={() => setSearchOpen(true)} onChange={event => { setSearchQuery(event.target.value); setSearchOpen(true); setActiveSuggestion(-1); }} onKeyDown={event => {
if (event.key === 'Escape') { setSearchOpen(false); setActiveSuggestion(-1); }
if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && suggestions.length) {
event.preventDefault(); setSearchOpen(true); setActiveSuggestion(index => (index + (event.key === 'ArrowDown' ? 1 : suggestions.length - 1) + suggestions.length) % suggestions.length);
}
if (event.key === 'Enter') { event.preventDefault(); if (searchOpen && suggestions[activeSuggestion]) chooseSuggestion(suggestions[activeSuggestion]); else setSearchOpen(false); }
}} style={{ width:'100%', boxSizing:'border-box', height:36, padding:'6px 12px', border:'1px solid #aaa', borderRadius:8, fontSize:16 }} />
{searchOpen && suggestions.length > 0 && <ul id="duma-search-suggestions" role="listbox" aria-label="Search suggestions" style={{ position:'absolute', top:'100%', left:0, right:0, zIndex:20, margin:'4px 0 0', padding:4, listStyle:'none', background:'#fff', border:'1px solid #ddd', borderRadius:8, boxShadow:'0 4px 12px #0002' }}>
{suggestions.map((value, index) => <li key={value} id={`duma-suggestion-${index}`} role="option" aria-selected={index === activeSuggestion} onMouseDown={event => event.preventDefault()} onClick={() => chooseSuggestion(value)} style={{ padding:'12px', cursor:'pointer', overflowWrap:'anywhere', background:index === activeSuggestion ? '#eee' : '#fff' }}>{value}</li>)}
</ul>}
</div>
<Link to={authToken ? '/culture' : '/login'} style={{ padding: '8px 14px', backgroundColor: '#222', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', marginLeft: isMobile ? '0' : 'auto', flexShrink: 0, textDecoration: 'none', display: 'flex', alignItems: 'center' }}>{authToken ? '+ Share Your Perspective' : 'Log in to Share'}</Link>
</div>
)}

{activeSection === 'Culture' && visibleCultureSubsections.length > 1 && (
<div className="duma-subsections" aria-label="Culture sections" style={{ display: 'flex', gap: '8px', overflowX: 'auto', marginBottom: '20px' }}>
{visibleCultureSubsections.map(sub => <button key={sub} type="button" aria-pressed={cultureSection === sub} onClick={() => { setCultureSection(sub); resetSearchUi(); }} style={{ padding: '7px 12px', backgroundColor: cultureSection === sub ? '#fff' : '#f5f5f5', color: '#222', border: cultureSection === sub ? '2px solid #222' : '2px solid transparent', borderRadius: '999px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', flexShrink: 0 }}>{sub} ({cultureSubCount(sub)})</button>)}
</div>
)}

{activeSection === 'Economics' && (
<div className="duma-subsections" aria-label="Economics sections" style={{ display: 'flex', gap: '8px', overflowX: 'auto', marginBottom: '20px' }}>
{ECONOMICS_SUBSECTIONS.map(sub => <button key={sub} type="button" aria-pressed={economicsSection === sub} onClick={() => { setEconomicsSection(sub); resetSearchUi(); }} style={{ padding: '7px 12px', backgroundColor: economicsSection === sub ? '#fff' : '#f5f5f5', color: '#222', border: economicsSection === sub ? '2px solid #222' : '2px solid transparent', borderRadius: '999px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', flexShrink: 0 }}>{sub} ({countLabel(sub)})</button>)}
</div>
)}

{activeSection === 'Economics' && economicsLocked && (
<div style={{ ...styles.dumaCard, textAlign: 'center' }}>
<h3 style={{ marginTop: 0 }}>Sign in to see Economics</h3>
<p style={{ color: '#555', fontSize: '14px', lineHeight: 1.6 }}>Recommendations, partner applications, and the marketplace are for members of The Majorities. Log in or create a free account to view them.</p>
<div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
<Link to="/login" style={{ ...styles.authButton, width: 'auto', padding: '12px 28px', textDecoration: 'none', display: 'inline-block' }}>Log In</Link>
<Link to="/signup" style={{ ...styles.authButton, width: 'auto', padding: '12px 28px', textDecoration: 'none', display: 'inline-block', backgroundColor: '#fff', color: '#1a1a1a', border: '1.5px solid #1a1a1a' }}>Create Account</Link>
</div>
</div>
)}
{!(activeSection === 'Economics' && economicsLocked) && !cultureLocked && activeLoading && <div role="status" aria-live="polite" style={{ padding: '24px', textAlign: 'center' }}><span className="duma-feed-spinner" aria-hidden="true" /> Loading {activeViewName}…{activeSlow && <p style={{ margin: '8px 0 0', color: '#555', fontSize: '14px' }}>The Duma is waking up — this can take up to a minute after a quiet spell. Thanks for your patience.</p>}</div>}
{!(activeSection === 'Economics' && economicsLocked) && !cultureLocked && !activeLoading && activeError && <div role="alert" style={{ padding: '20px', border: '1px solid #c33', borderRadius: '8px', marginBottom: '20px' }}>
<p>We couldn't load {activeViewName}. {activeError}</p>
<button type="button" onClick={() => activeView === 'Marketplace' ? setMarketplaceRetry(value => value + 1) : setDumaRetry(value => value + 1)}>Try again</button>
</div>}
<style>{`.duma-feed-spinner { display:inline-block; width:16px; height:16px; margin-right:6px; border:2px solid #ddd; border-top-color:#222; border-radius:50%; animation:duma-feed-spin .8s linear infinite; vertical-align:middle; } @keyframes duma-feed-spin { to { transform:rotate(360deg); } } @media(prefers-reduced-motion:reduce) { .duma-feed-spinner { animation:none; } }`}</style>
{!(activeSection === 'Economics' && economicsLocked) && !cultureLocked && !activeLoading && !activeError && searchQuery.trim() && <div role="status" aria-live="polite" style={{ marginBottom:16, color:'#555' }}>{resultCount ? `${resultCount} matching ${resultCount === 1 ? 'post' : 'posts'} in ${viewLabel}.` : 'No matching posts. Try another name, keyword, city, ZIP code, or address.'} <button type="button" onClick={() => { setSearchQuery(''); setSearchOpen(false); searchRef.current?.focus(); }}>Clear search</button></div>}

{cultureLocked && (
<div style={{ ...styles.dumaCard, textAlign: 'center' }}>
<h3 style={{ marginTop: 0 }}>Sign in to see {LOCKED_CULTURE_NAME[cultureSection]}</h3>
<p style={{ color: '#555', fontSize: '14px', lineHeight: 1.6 }}>Affiliate applications, review requests and affiliate posts are for members of The Majorities. Log in or create a free account to view them.</p>
<div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
<Link to="/login" style={{ ...styles.authButton, width: 'auto', padding: '12px 28px', textDecoration: 'none', display: 'inline-block' }}>Log In</Link>
<Link to="/signup" style={{ ...styles.authButton, width: 'auto', padding: '12px 28px', textDecoration: 'none', display: 'inline-block', backgroundColor: '#fff', color: '#1a1a1a', border: '1.5px solid #1a1a1a' }}>Create Account</Link>
</div>
</div>
)}
{!cultureLocked && !activeLoading && !activeError && isCultureView && (
<div>
{cultureSection === 'Affiliates' && !isAffiliate && (
<p style={{ color: '#555', fontSize: '14px', margin: '0 0 16px' }}>
{BECOME_CREATOR_TEXT}{' '}
<Link to="/partner?category=influencer" style={{ color: '#1f4f99', fontWeight: 600 }}>Become a creator →</Link>
</p>
)}
{cultureSection === 'Review Request' && (
<p style={{ color: '#555', fontSize: '14px', margin: '0 0 16px' }}>
Want The Majorities to review your restaurant, bar, event, or product?{' '}
<Link to="/partner?category=review" style={{ color: '#1f4f99', fontWeight: 600 }}>Request a review →</Link>
</p>
)}
{cultureSection === 'Affiliate posts' && (
<p style={{ color: '#555', fontSize: '14px', margin: '0 0 16px' }}>Product reviews from our affiliates, posted from the Creator Task Checklist.</p>
)}
{culturalItems.length === 0 ? (
<div style={{ padding: '48px 0', textAlign: 'center', color: '#888' }}>{searchQuery.trim() || Object.values(spotFilter).some(Boolean) ? 'No spots match. Try another search or clear the filters.' : CULTURE_EMPTY_TEXT[cultureSection]}</div>
) : cultureSection === 'All' ? (
<div className="duma-grid">
{culturalItems.map(item => {
const itemId = String(item._id || item.id || '');
return (
<ReviewCard key={itemId} item={item} corner={authToken ? (
<ContentActions variant="menu" contentId={itemId} contentType="duma" authorEmail={item.submittedBy} authorName={item.submitterDisplayName} authToken={authToken} userEmail={userEmail} onEdit={() => setEditingItem(item)} onDelete={() => handleDeletePost(itemId)} showMessage onAddUser={item.submittedBy && !following.includes(item.submittedBy) ? onFollowUser : undefined} />
) : null} />
);
})}
</div>
) : (
culturalItems.map((item, index) => {
const itemId = item._id || item.id;
// Dynamically recalculate rank badge from stored score to always reflect correct tier
const verifiedRank = item.rankScore ? getRankTitle(item.rankScore) : (item.submitterRank || "Comrade");

return (
<React.Fragment key={itemId}>
<div style={styles.dumaCard}>
<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '12px' }}>
<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '8px', marginLeft: 'auto' }}>
{isFeaturedContributor(item) && <span style={{ background: '#f4d35e', color: '#222', borderRadius: '999px', padding: '4px 8px', fontSize: '10px', fontWeight: '800' }}>★ Featured on The Duma</span>}
<RankBadge rankTitle={verifiedRank} />
<CredentialExtras rankScore={item.rankScore || null} socialLinks={item.submitterSocialLinks || null} />
<ContentActions variant="menu" contentId={String(item._id || item.id || '')} contentType="duma" authorEmail={item.submittedBy} authorName={item.submitterDisplayName} authToken={authToken} userEmail={userEmail} onEdit={() => setEditingItem(item)} onDelete={() => handleDeletePost(item._id || item.id)} showMessage onAddUser={item.submittedBy && !following.includes(item.submittedBy) ? onFollowUser : undefined} />
</div>
</div>

{item.submittedBy && (
<CredentialHeader
email={item.submittedBy}
displayName={item.submitterDisplayName || null}
rankTitle={verifiedRank}
rankScore={null}
avatarUrl={item.submitterAvatar || null}
socialLinks={null}
showRank={false}
profileLink={`/perspectives?person=${encodeURIComponent(item.submittedBy)}`}
/>
)}

{item.location && (
<div style={{ fontSize: '11px', color: '#555', backgroundColor: '#f0f0f0', padding: '4px 8px', borderRadius: '4px', display: 'inline-flex', marginBottom: '10px', alignItems: 'center', gap: '4px' }}>
<AddressLink address={item.location} showPin />
</div>
)}
<StarRatingDisplay rating={item.rating} style={{ marginLeft: '8px', marginBottom: '10px', verticalAlign: 'middle' }} />

{isCreatorApplication(item) ? (
<>
<span style={{ ...styles.typeTag, display: 'inline-block', marginTop: '12px' }}>New Creator</span>
<h4 style={{ marginTop: '10px', marginBottom: '8px', color: '#222' }}>{item.company || item.submitterDisplayName || 'A new creator'} joined as a Creator / Influencer partner</h4>
</>
) : isReviewRequest(item) ? (
<>
<span style={{ ...styles.typeTag, display: 'inline-block', marginTop: '12px' }}>Review Request</span>
<h4 style={{ marginTop: '10px', marginBottom: '8px', color: '#222' }}>{item.company || 'A business'} requested a review{item.reviewTargetType ? ` · ${item.reviewTargetType}` : ''}</h4>
{/^https?:\/\//i.test(item.websiteLink || '') && (
<a href={item.websiteLink} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', fontSize: '13px', fontWeight: 600, color: '#1f4f99', marginBottom: '10px' }}>Visit their website →</a>
)}
</>
) : item.creatorReview ? (
<>
<span style={{ ...styles.typeTag, display: 'inline-block', marginTop: '12px' }}>Creator Review</span>
<h4 style={{ marginTop: '10px', marginBottom: '8px', color: '#222' }}>{item.prompt}</h4>
</>
) : null}
{item.type !== 'Partner' && <p style={{ color: '#222', fontSize: '14px', lineHeight: '1.6', marginBottom: '14px' }}>{item.response || item.reason || item.desc}</p>}
{item.creatorReview && /^https:\/\/themajorities\.com\/products\/[a-z0-9-]+$/.test(item.productUrl || '') && (
<a href={item.productUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', fontSize: '13px', fontWeight: 600, color: '#1f5a46', marginBottom: '14px', marginRight: '16px' }}>View {item.productTitle || 'the product'} →</a>
)}
{/^[a-f0-9]{24}$/i.test(String(itemId || '')) && (
<Link to={perspectivePath(item, String(itemId))} style={{ display: 'inline-block', fontSize: '13px', fontWeight: 600, color: '#1f4f99', marginBottom: '14px' }}>Read more →</Link>
)}

{/* MEDIA DISPLAY: renders uploaded images or videos inline */}
{renderMedia(item)}

{authToken && (
<div>
<div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
<button disabled={!!userVotes[itemId]} onClick={() => handleVote(itemId, 'yes')} style={{ ...styles.voteBtn, borderColor: '#27ae60', color: '#27ae60', opacity: userVotes[itemId] === 'yes' ? 1 : 0.7 }}>Yes</button>
<button disabled={!!userVotes[itemId]} onClick={() => handleVote(itemId, 'no')} style={{ ...styles.voteBtn, borderColor: '#e74c3c', color: '#e74c3c', opacity: userVotes[itemId] === 'no' ? 1 : 0.7 }}>No</button>
<button disabled={!!userVotes[itemId]} onClick={() => handleVote(itemId, 'abstain')} style={{ ...styles.voteBtn, borderColor: '#95a5a6', color: '#95a5a6', opacity: userVotes[itemId] === 'abstain' ? 1 : 0.7 }}>Abstain</button>
</div>

{showScores[itemId] && (
<div style={{ backgroundColor: '#f0f8ff', padding: '12px', borderRadius: '8px', marginBottom: '14px', borderLeft: '4px solid #3498db' }}>
<p style={{ fontSize: '12px', fontWeight: '600', color: '#2980b9', margin: '0' }}>Vote Results:</p>
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0 0 0' }}>
Yes: {voteCount(item, 'yes')} | No: {voteCount(item, 'no')} | Abstain: {voteCount(item, 'abstain')}
</p>
</div>
)}

</div>
)}
{renderCommentSection(item, itemId)}
</div>
</React.Fragment>
);
})
)}
</div>
)}

{!economicsLocked && !activeLoading && !activeError && activeView === "Recommendations" && (
<div>
<Link to={authToken ? '/recommend' : '/login'} style={{ ...styles.authButton, width: 'auto', display: 'inline-block', textDecoration: 'none', marginBottom: '16px' }}>{authToken ? 'Recommend a product' : 'Log in to recommend'}</Link>
{!authToken && <GuestSubmissionPrompt message="Anyone can read the Duma. Log in or register to vote, recommend products, and share your perspective." />}
{recommendationItems.length === 0 ? (
<div style={{ ...styles.dumaCard, textAlign: 'center', color: '#888' }}>{searchQuery.trim() ? 'No matching recommendations. Try another search or clear the search.' : 'No product recommendations yet. Be the first to recommend a product!'}</div>
) : (
recommendationItems.map(item => (
<div key={item.id || item._id} style={styles.dumaCard}>
<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '12px' }}>
<span style={styles.typeTag}>{item.type}</span>
<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '8px' }}>
{item.submitterRank && <RankBadge rankTitle={item.submitterRank} />}
<CredentialExtras rankScore={null} socialLinks={item.submitterSocialLinks || null} />
<ContentActions variant="menu" contentId={String(item._id || item.id || '')} contentType="duma" authorEmail={item.submittedBy} authorName={item.submitterDisplayName} authToken={authToken} userEmail={userEmail} onEdit={() => setEditingItem(item)} onDelete={() => handleDeletePost(item._id || item.id)} showMessage onAddUser={item.submittedBy && !following.includes(item.submittedBy) ? onFollowUser : undefined} />
</div>
</div>
{item.submittedBy && <CredentialHeader email={item.submittedBy} displayName={item.submitterDisplayName || null} rankTitle={item.submitterRank || 'Comrade'} rankScore={null} avatarUrl={item.submitterAvatar || null} socialLinks={null} showRank={!item.submitterRank} profileLink={`/perspectives?person=${encodeURIComponent(item.submittedBy)}`} />}
{item.location && (
<div style={{ fontSize: '11px', color: '#555', backgroundColor: '#f0f0f0', padding: '4px 8px', borderRadius: '4px', display: 'inline-flex', marginBottom: '10px', alignItems: 'center', gap: '4px' }}>
<AddressLink address={item.location} showPin />
</div>
)}
<StarRatingDisplay rating={item.rating} style={{ marginLeft: '8px', marginBottom: '10px', verticalAlign: 'middle' }} />
<h3 style={{ marginTop: '8px', marginBottom: '6px' }}>{item.name || item.product}{(item.brand || item.company) ? ` by ${item.brand || item.company}` : ''}</h3>
{getRecommendationImage(item) && (
<img
src={getRecommendationImage(item)}
alt={item.name || item.product}
style={{ width: '100%', maxHeight: '280px', objectFit: 'contain', borderRadius: '12px', marginBottom: '12px', background: '#f8f8f8' }}
onError={(e) => {
e.currentTarget.onerror = null;
e.currentTarget.style.display = 'none';
}}
/>
)}
<p style={{ color: '#666', fontSize: '14px', marginBottom: '14px' }}>{item.reason || item.desc}</p>

{authToken && (
<div>
<div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
<button disabled={!!userVotes[item.id || item._id]} onClick={() => handleVote(item._id || item.id, 'yes')} style={{ ...styles.voteBtn, borderColor: '#27ae60', color: '#27ae60', opacity: userVotes[item.id || item._id] === 'yes' ? 1 : 0.7 }}>Yes</button>
<button disabled={!!userVotes[item.id || item._id]} onClick={() => handleVote(item._id || item.id, 'no')} style={{ ...styles.voteBtn, borderColor: '#e74c3c', color: '#e74c3c', opacity: userVotes[item.id || item._id] === 'no' ? 1 : 0.7 }}>No</button>
<button disabled={!!userVotes[item.id || item._id]} onClick={() => handleVote(item._id || item.id, 'abstain')} style={{ ...styles.voteBtn, borderColor: '#95a5a6', color: '#95a5a6', opacity: userVotes[item.id || item._id] === 'abstain' ? 1 : 0.7 }}>Abstain</button>
</div>

{showScores[item.id || item._id] && (
<div style={{ backgroundColor: '#f0f8ff', padding: '12px', borderRadius: '8px', marginBottom: '14px', borderLeft: '4px solid #3498db' }}>
<p style={{ fontSize: '12px', fontWeight: '600', color: '#2980b9', margin: '0' }}>Vote Results:</p>
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0 0 0' }}>
Yes: {voteCount(item, 'yes')} | No: {voteCount(item, 'no')} | Abstain: {voteCount(item, 'abstain')}
</p>
</div>
)}

</div>
)}
{renderCommentSection(item, item.id || item._id)}
</div>
))
)}
</div>
)}

{!economicsLocked && !activeLoading && !activeError && partnerTabCategory && authToken && (
<div>
<p style={{ color: '#555', fontSize: '14px', margin: '0 0 16px' }}>
{partnerCategoryLabel(partnerTabCategory)}.{' '}
<Link to={`/partner?category=${PARTNER_TAB_PARAM[economicsSection]}`} style={{ color: '#1f4f99', fontWeight: 600 }}>Apply →</Link>
</p>
{partnerItems.length === 0 ? (
<div style={{ ...styles.dumaCard, textAlign: 'center', color: '#888' }}>{searchQuery.trim() ? 'No matching posts. Try another search or clear the search.' : `No ${partnerCategoryLabel(partnerTabCategory)} applications yet.`}</div>
) : (
partnerItems.map(item => (
<div key={item.id || item._id} style={styles.dumaCard}>
<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '12px' }}>
<span style={styles.typeTag}>{item.type}</span>
<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '8px' }}>
{item.submitterRank && <RankBadge rankTitle={item.submitterRank} />}
<CredentialExtras rankScore={null} socialLinks={item.submitterSocialLinks || null} />
<ContentActions variant="menu" contentId={String(item._id || item.id || '')} contentType="duma" authorEmail={item.submittedBy} authorName={item.submitterDisplayName} authToken={authToken} userEmail={userEmail} onDelete={() => handleDeletePost(item._id || item.id)} showMessage onAddUser={item.submittedBy && !following.includes(item.submittedBy) ? onFollowUser : undefined} />
</div>
</div>
{item.submittedBy && <CredentialHeader email={item.submittedBy} displayName={item.submitterDisplayName || null} rankTitle={item.submitterRank || 'Comrade'} rankScore={null} avatarUrl={item.submitterAvatar || null} socialLinks={null} showRank={!item.submitterRank} profileLink={`/perspectives?person=${encodeURIComponent(item.submittedBy)}`} />}
{item.location && (
<div style={{ fontSize: '11px', color: '#555', backgroundColor: '#f0f0f0', padding: '4px 8px', borderRadius: '4px', display: 'inline-flex', marginBottom: '10px', alignItems: 'center', gap: '4px' }}>
<AddressLink address={item.location} showPin />
</div>
)}
<StarRatingDisplay rating={item.rating} style={{ marginLeft: '8px', marginBottom: '10px', verticalAlign: 'middle' }} />

<h3 style={{ marginTop: '12px', marginBottom: '12px' }}>{partnerCategoryLabel(item.desc || item.partnerCategory) || item.productType} - {item.company}</h3>

{(item.productType || item.productDescription || item.whyPartner) && (
<>
<h4 style={{ marginBottom: '6px', fontSize: '13px', color: '#555', fontWeight: '700' }}>Product Details:</h4>
{item.productType && (<p style={{ color: '#666', fontSize: '13px', marginBottom: '6px', lineHeight: '1.5' }}>
<strong>Type:</strong> {item.productType}
</p>)}
{item.productDescription && (<p style={{ color: '#222', fontSize: '13px', marginBottom: '12px', lineHeight: '1.5' }}>
<strong>Description:</strong> {item.productDescription}
</p>)}
{item.whyPartner && (<p style={{ color: '#222', fontSize: '13px', marginBottom: '12px', lineHeight: '1.5' }}>
<strong>Partnership Rationale:</strong> {item.whyPartner}
</p>)}
</>
)}

{(item.hasPhoto || item.hasVideo) && (
<div style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '8px', marginBottom: '12px', borderLeft: '4px solid #9b59b6' }}>
<h4 style={{ margin: '0 0 8px 0', fontSize: '12px', fontWeight: '700', color: '#555' }}>Media:</h4>
{item.hasPhoto && <p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>Product photo included</p>}
{item.hasVideo && <p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>Product video included</p>}
</div>
)}

<div style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '8px', marginBottom: '12px', borderLeft: '4px solid #27ae60' }}>
<h4 style={{ margin: '0 0 8px 0', fontSize: '12px', fontWeight: '700', color: '#555' }}>Business Logistics:</h4>
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>MOQ:</strong> 200 units (3.4 oz)
</p>
{item.desiredOrderQuantity && (
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>Desired Fulfillment:</strong> {item.desiredOrderQuantity} units
</p>
)}
{item.pricing5Gallon && (
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>5-Gallon Pricing:</strong> {item.pricing5Gallon}
</p>
)}
</div>

<div style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '8px', marginBottom: '14px', borderLeft: '4px solid #e67e22' }}>
<h4 style={{ margin: '0 0 8px 0', fontSize: '12px', fontWeight: '700', color: '#555' }}>Pricing Models:</h4>
{item.standardUnitPrice && (
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>One Time Price:</strong> ${item.standardUnitPrice}
</p>
)}
{item.promotionalUnitPrice && (
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>Subscription Price:</strong> ${item.promotionalUnitPrice}
</p>
)}
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>Commission:</strong> The Majorities take 25% | Partner receives 75%
</p>
{item.tier && (<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>Tier:</strong> {item.tier}
</p>)}
</div>

{(item.customerRewardAgreed || item.commission25AgreedTo || item.shippingReturnsAgreed || item.ownershipTitleAgreed) && (
<div style={{ backgroundColor: '#f9f9f9', padding: '12px', borderRadius: '8px', marginBottom: '14px', borderLeft: '4px solid #34495e' }}>
<h4 style={{ margin: '0 0 8px 0', fontSize: '12px', fontWeight: '700', color: '#555' }}>Policy Checkboxes:</h4>
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>Customer Reward Program:</strong> {item.customerRewardAgreed ? 'Agreed' : 'Not specified'}
</p>
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>25% Commission Agreement:</strong> {item.commission25AgreedTo ? 'Agreed' : 'Not specified'}
</p>
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>Shipping & Returns Policy:</strong> {item.shippingReturnsAgreed ? 'Agreed' : 'Not specified'}
</p>
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0' }}>
<strong>Ownership & Title Policy:</strong> {item.ownershipTitleAgreed ? 'Agreed' : 'Not specified'}
</p>
</div>
)}

{authToken && (
<div>
<div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
<button disabled={!!userVotes[item.id || item._id]} onClick={() => handleVote(item._id || item.id, 'yes')} style={{ ...styles.voteBtn, borderColor: '#27ae60', color: '#27ae60', opacity: userVotes[item.id || item._id] === 'yes' ? 1 : 0.7 }}>Yes</button>
<button disabled={!!userVotes[item.id || item._id]} onClick={() => handleVote(item._id || item.id, 'no')} style={{ ...styles.voteBtn, borderColor: '#e74c3c', color: '#e74c3c', opacity: userVotes[item.id || item._id] === 'no' ? 1 : 0.7 }}>No</button>
<button disabled={!!userVotes[item.id || item._id]} onClick={() => handleVote(item._id || item.id, 'abstain')} style={{ ...styles.voteBtn, borderColor: '#95a5a6', color: '#95a5a6', opacity: userVotes[item.id || item._id] === 'abstain' ? 1 : 0.7 }}>Abstain</button>
</div>

{showScores[item.id || item._id] && (
<div style={{ backgroundColor: '#f0f8ff', padding: '12px', borderRadius: '8px', marginBottom: '14px', borderLeft: '4px solid #3498db' }}>
<p style={{ fontSize: '12px', fontWeight: '600', color: '#2980b9', margin: '0' }}>Vote Results:</p>
<p style={{ fontSize: '12px', color: '#666', margin: '4px 0 0 0' }}>
Yes: {voteCount(item, 'yes')} | No: {voteCount(item, 'no')} | Abstain: {voteCount(item, 'abstain')}
</p>
</div>
)}

</div>
)}
{renderCommentSection(item, item.id || item._id)}
</div>
))
)}
</div>
)}

{!economicsLocked && !activeLoading && !activeError && activeView === "Marketplace" && (
<div>
<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
<h3 style={{ margin: 0 }}>Marketplace</h3>
<Link to={authToken ? '/sell' : '/login'} style={{ ...styles.authButton, width: 'auto', textDecoration: 'none' }}>{authToken ? 'List a product or service' : 'Log in to sell'}</Link>
</div>
{!authToken && <GuestSubmissionPrompt message="Log in or register to sell in the Marketplace." />}
{marketplaceItems.length === 0 ? (
<div style={{ ...styles.dumaCard, textAlign: 'center', color: '#888' }}>{searchQuery.trim() ? 'No matching posts. Try another search or clear the search.' : 'No listings yet. Be the first to offer a product or service.'}</div>
) : (
marketplaceItems.map(item => {
const isBoosted = item.boostedUntil && new Date(item.boostedUntil) > new Date();
const isOwner = authToken && userEmail && item.submittedBy && item.submittedBy.toLowerCase() === userEmail.toLowerCase();
return (
<div key={item._id || item.id} style={{ ...styles.dumaCard, border: isBoosted ? '2px solid #f1c40f' : styles.dumaCard?.border }}>
<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
<span style={styles.typeTag}>{item.category || 'Listing'}</span>
{isBoosted && (
<span style={{ background: '#f1c40f', color: '#222', padding: '4px 10px', borderRadius: '20px', fontSize: '10px', fontWeight: '800' }}>
⚡ Boosted until {new Date(item.boostedUntil).toLocaleString()}
</span>
)}
</div>
{item.imageUrl && <img src={item.imageUrl} alt={item.title} style={{ width: '100%', maxHeight: '280px', objectFit: 'cover', borderRadius: '12px', marginBottom: '12px' }} />}
<h3 style={{ marginTop: 0, marginBottom: '8px' }}>{item.title}</h3>
<p style={{ color: '#666', fontSize: '13px', lineHeight: '1.5' }}>{item.description}</p>
<strong>${Number(item.price).toFixed(2)}</strong>
{item.submittedBy && <div style={{ marginTop: '12px' }}><CredentialHeader email={item.submittedBy} displayName={null} rankTitle={item.submitterRank || 'Comrade'} rankScore={null} avatarUrl={null} socialLinks={null} profileLink={`/perspectives?person=${encodeURIComponent(item.submittedBy)}`} /></div>}
<div style={{ display: 'flex', gap: '10px', marginTop: '12px', flexWrap: 'wrap' }}>
{item.externalLink && (
<a href={item.externalLink} target="_blank" rel="noopener noreferrer" style={{ ...styles.authButton, width: 'auto', padding: '10px 20px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', background: '#fff', color: '#222', border: '1px solid #222' }}>
Visit listing
</a>
)}
{!isOwner && <ContentActions contentId={String(item._id || item.id || '')} contentType="marketplace" authorEmail={item.submittedBy} authorName={item.submitterDisplayName} authToken={authToken} userEmail={userEmail} />}
{isOwner && !isBoosted && (
<button disabled={boostingId === (item._id || item.id)} onClick={() => handleBoostListing(item._id || item.id)} style={{ ...styles.authButton, width: 'auto', padding: '10px 20px', background: '#f1c40f', color: '#222', opacity: boostingId === (item._id || item.id) ? 0.6 : 1 }}>
{boostingId === (item._id || item.id) ? 'Boosting...' : '⚡ Boost to the top for 24 Hours (Costs 500 Points)'}
</button>
)}
</div>
</div>
);
})
)}
</div>
)}
<ImageLightbox
photos={lightbox ? lightbox.photos : []}
index={lightbox ? lightbox.index : null}
onIndexChange={(i) => setLightbox(prev => (prev ? { ...prev, index: i } : prev))}
onClose={() => setLightbox(null)}
/>
{editingItem && (
<EditDumaPostModal item={editingItem} authToken={authToken} onClose={() => setEditingItem(null)} onSaved={handlePostEdited} />
)}
{isCultureView && <StoreCallout where="Dallas" />}
{isCultureView && <DumaDirectory hubs={hubs} />}
</div>
);
};
