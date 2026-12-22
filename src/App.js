// src/App.js — routing shell
import React, { useState, useEffect, useCallback } from "react";
import { BrowserRouter as Router, Routes, Route, Link, Navigate } from "react-router-dom";
import { BACKEND_URL, RANK_TIERS, POINTS } from './utils/constants';
import { getRankTitle } from './utils/helpers';
import { styles } from './utils/styles';

// Shared components
import { ScrollToTop } from './components/ScrollToTop';
import { PixelRouteTracker } from './components/PixelRouteTracker';

// Pages
import { LandingPage } from './pages/LandingPage';
import { MobileHeader } from './components/MobileHeader';
import { CartProvider } from './utils/cart';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { OAuthCallbackPage } from './pages/OAuthCallbackPage';
import { ProfilePage } from './pages/ProfilePage';
import { RecommendPage } from './pages/RecommendPage';
import { SellPage } from './pages/SellPage';
import { PartnerPage } from './pages/PartnerPage';
import { DumaPage } from './pages/DumaPage';
import { PerspectivesPage } from './pages/PerspectivesPage';
import { CultureLabPage } from './pages/CultureLabPage';
import { AdminOrdersPage } from './pages/AdminOrdersPage';
import { ModelFriendlyPage } from './pages/ModelFriendlyPage';
import { TermsOfServicePage } from './pages/TermsOfServicePage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { ReturnPolicyPage } from './pages/ReturnPolicyPage';
import { AboutPage } from './pages/AboutPage';
import { GuidelinesPage } from './pages/GuidelinesPage';
import { ContactPage } from './pages/ContactPage';
import { PerspectiveDetailPage } from './pages/PerspectiveDetailPage';
import { MessagesPage } from './pages/MessagesPage';
import { AdminModerationPage } from './pages/AdminModerationPage';
import { fetchInbox, countUnreadThreads } from './utils/messages';
import { TermsGate } from './components/TermsGate';
import { clearModerationData } from './utils/moderation';
import { getShopifyConfig, LOGOUT_KEY, startShopifySignIn, forgetStoreSignIn } from './utils/shopifyAuth';
import { ShopifySignIn } from './components/ShopifySignIn';
import { ShopifyCallbackPage } from './pages/ShopifyCallbackPage';

const INITIAL_DUMA_ITEMS = [
  {
    id: "seed-culture-1",
    type: "Culture",
    category: "Culture",
    prompt: "What inspired The Majorities?",
    response: "We started The Majorities to build hair and skin essentials that work across routines, textures, and climates without compromise.",
    submittedBy: "team@themajorities.com",
    submitterDisplayName: "The Majorities Team",
    submitterRank: "Comrade"
  },
  {
    id: "seed-culture-2",
    type: "Culture",
    category: "Culture",
    prompt: "How do you source ingredients?",
    response: "We prioritize performance-first formulas with ingredients selected for consistency, safety, and daily use across hair and skin types.",
    submittedBy: "lab@themajorities.com",
    submitterDisplayName: "The Majorities Lab",
    submitterRank: "Comrade"
  },
  {
    id: "seed-rec-1",
    type: "Recommendation",
    category: "Recommendations",
    name: "The Majorities Shampoo",
    company: "The Majorities",
    reason: "Deep-cleansing daily reset with anti-frizz support.",
    imageUrl: "/Amazon S.jpg",
    votes: { yes: 0, no: 0, abstain: 0 }
  },
  {
    id: "seed-rec-2",
    type: "Recommendation",
    category: "Recommendations",
    name: "The Majorities Conditioner",
    company: "The Majorities",
    reason: "Moisture-rich detangling support for dry or brittle strands.",
    imageUrl: "/Amazon hc.jpg",
    votes: { yes: 0, no: 0, abstain: 0 }
  },
  {
    id: "seed-rec-3",
    type: "Recommendation",
    category: "Recommendations",
    name: "The Majorities Hair Oil",
    company: "The Majorities",
    reason: "Lightweight shine and split-end smoothing without heavy buildup.",
    imageUrl: "/amazon HO.jpg",
    votes: { yes: 0, no: 0, abstain: 0 }
  },
  {
    id: "seed-rec-4",
    type: "Recommendation",
    category: "Recommendations",
    name: "The Majorities Facial Scrub",
    company: "The Majorities",
    reason: "Dual-action exfoliation for texture and clogged pores.",
    imageUrl: "/Amazon fs.jpg",
    votes: { yes: 0, no: 0, abstain: 0 }
  },
  {
    id: "seed-rec-5",
    type: "Recommendation",
    category: "Recommendations",
    name: "The Majorities Face Toner",
    company: "The Majorities",
    reason: "Clarifying hydration step that supports balanced skin.",
    imageUrl: "/Amazon FT.jpg",
    votes: { yes: 0, no: 0, abstain: 0 }
  },
  {
    id: "seed-rec-6",
    type: "Recommendation",
    category: "Recommendations",
    name: "The Majorities Moisturizing Lotion",
    company: "The Majorities",
    reason: "Barrier-supporting moisture for hands and body.",
    imageUrl: "/Lotion Front.jpg",
    votes: { yes: 0, no: 0, abstain: 0 }
  },
  {
    id: "seed-partner-1",
    type: "Partner",
    category: "Partners",
    company: "The Majorities",
    product: "Community Pop-up Collaboration",
    desc: "Open call for pop-up partners focused on beauty education and product testing.",
    whyPartner: "We want to co-host neighborhood sessions that gather real routine feedback.",
    audience: "Local beauty communities and creators",
    units: "Event-based",
    tier: "National Associate",
    submittedBy: "partners@themajorities.com"
  }
];

export default function App() {
  const [shopifyConfig, setShopifyConfig] = useState(null);
  useEffect(() => { getShopifyConfig().then(setShopifyConfig); }, []);
  // Arriving from the store already signed in (the store adds ?sso=1 to its links for signed-in
  // customers): sign in here through the same Shopify login, then come back to this page.
  useEffect(() => {
    if (!shopifyConfig?.enabled) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('sso') !== '1') return;
    params.delete('sso');
    const here = window.location.pathname + (params.toString() ? `?${params}` : '') + window.location.hash;
    let token = '';
    try { token = localStorage.getItem('authToken') || sessionStorage.getItem('authToken') || ''; } catch { /* private mode */ }
    let tried = false;
    try { tried = sessionStorage.getItem('ssoTried') === '1'; sessionStorage.setItem('ssoTried', '1'); } catch { tried = true; }
    window.history.replaceState(window.history.state, '', here);
    if (token || tried) return;
    startShopifySignIn(shopifyConfig, here).catch(() => {});
  }, [shopifyConfig]);
  // Read the saved session up front so a page refresh doesn't bounce signed-in users to /login
  const storedAuth = (() => {
    try {
      return {
        token: localStorage.getItem("authToken") || sessionStorage.getItem("authToken") || "",
        email: localStorage.getItem("userEmail") || sessionStorage.getItem("userEmail") || "",
      };
    } catch { return { token: "", email: "" }; }
  })();
  const [isLoggedIn, setisLoggedIn] = useState(!!storedAuth.token);
  const [userEmail, setUserEmail] = useState(storedAuth.email);
  const [authToken, setAuthToken] = useState(storedAuth.token);
  const [unreadMessages, setUnreadMessages] = useState(0);
  // Only drives the header's Wholesale tab; the backend is what actually enforces wholesale access.
  const [wholesaleApproved, setWholesaleApproved] = useState(false);
  // Shows the header's Influencer item once this account has applied as a creator
  const [influencerApplied, setInfluencerApplied] = useState(false);
  const [rankTitle, setRankTitle] = useState("Comrade");
  const [rankScore, setRankScore] = useState(1);
  const [tokens, setTokens] = useState(0);
  const [savedSets, setSavedSets] = useState([]);
  const [userAvatar, setUserAvatar] = useState("");
  const [dumaItems, setDumaItems] = useState(INITIAL_DUMA_ITEMS);
  // People this member follows — remembered in this browser (the backend doesn't store follows yet)
  const [following, setFollowing] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`following_${storedAuth.email}`) || '[]'); } catch { return []; }
  });
  useEffect(() => {
    if (!userEmail) return;
    try { localStorage.setItem(`following_${userEmail}`, JSON.stringify(following)); } catch {}
  }, [following, userEmail]);

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/health`, { method: "GET" }).catch(() => {});
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("authToken") || sessionStorage.getItem("authToken");
    const email = localStorage.getItem("userEmail") || sessionStorage.getItem("userEmail");
    const storedSets = localStorage.getItem("savedSets");
    if (storedSets) { try { setSavedSets(JSON.parse(storedSets)); } catch (e) {} }
    const storedAvatar = localStorage.getItem("userAvatar") || sessionStorage.getItem("userAvatar");
    if (storedAvatar) setUserAvatar(storedAvatar);
    if (token) {
      fetch(`${BACKEND_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()).then(data => {
        if (data.email) { setisLoggedIn(true); setUserEmail(data.email); setAuthToken(token); const currentScore = data.rank_score || 1; setRankScore(currentScore); setRankTitle(getRankTitle(currentScore)); localStorage.removeItem("rankTitle"); localStorage.removeItem("rankScore"); sessionStorage.removeItem("rankTitle"); sessionStorage.removeItem("rankScore"); } else { setisLoggedIn(false); setUserEmail(""); setAuthToken(""); localStorage.removeItem("authToken"); localStorage.removeItem("userEmail"); sessionStorage.removeItem("authToken"); sessionStorage.removeItem("userEmail"); }
      }).catch(() => { if (email) { setisLoggedIn(true); setUserEmail(email); setAuthToken(token); const storedRank = localStorage.getItem("rankTitle") || sessionStorage.getItem("rankTitle"); const storedScore = parseInt(localStorage.getItem("rankScore") || sessionStorage.getItem("rankScore") || "1"); if (storedRank) setRankTitle(storedRank); setRankScore(storedScore); } });
    }
  }, []);

  // Wholesale tab: ask the backend whether this account has wholesale access (also runs after login)
  useEffect(() => {
    if (!authToken) { setWholesaleApproved(false); return undefined; }
    let cancelled = false;
    fetch(`${BACKEND_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${authToken}` } })
      .then(r => r.json())
      .then(data => {
        if (cancelled) return;
        setWholesaleApproved(!!data.wholesaleApproved);
        // OR with the current value: an application made this session counts even if the server is behind
        if (data.influencerApplied) setInfluencerApplied(true);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [authToken]);

  // Unread direct-message badge in the header
  useEffect(() => {
    if (!authToken) { setUnreadMessages(0); return undefined; }
    const check = () => fetchInbox(authToken).then(list => setUnreadMessages(countUnreadThreads(list))).catch(() => {});
    check();
    const t = setInterval(check, 60000);
    return () => clearInterval(t);
  }, [authToken]);

  const handleLoginSuccess = (email, token, rememberMe, rank, score) => {
    setisLoggedIn(true); setUserEmail(email); setAuthToken(token); const resolvedScore = score || 1; const resolvedRank = getRankTitle(resolvedScore); setRankTitle(resolvedRank); setRankScore(resolvedScore);
    const storage = rememberMe ? localStorage : sessionStorage; storage.setItem("authToken", token); storage.setItem("userEmail", email); storage.setItem("rankTitle", resolvedRank); storage.setItem("rankScore", String(resolvedScore));
  };

  const handleLogout = () => {
    const shopifyLogout = localStorage.getItem(LOGOUT_KEY) || sessionStorage.getItem(LOGOUT_KEY);
    localStorage.removeItem(LOGOUT_KEY); sessionStorage.removeItem(LOGOUT_KEY);
    forgetStoreSignIn();
    clearModerationData();
    setisLoggedIn(false); setUserEmail(""); setAuthToken(""); setRankTitle("Comrade"); setRankScore(1); setUserAvatar(""); setWholesaleApproved(false); setInfluencerApplied(false);
    localStorage.removeItem("authToken"); localStorage.removeItem("userEmail"); localStorage.removeItem("rankTitle"); localStorage.removeItem("rankScore"); localStorage.removeItem("userAvatar");
    sessionStorage.removeItem("authToken"); sessionStorage.removeItem("userEmail"); sessionStorage.removeItem("rankTitle"); sessionStorage.removeItem("rankScore"); sessionStorage.removeItem("userAvatar");
    if (shopifyLogout) {
      const url = new URL(shopifyLogout);
      if (url.origin === 'https://shopify.com' && url.pathname === '/authentication/77673398450/logout') window.location.assign(url.href);
    }
  };

  // Memoized: ProfilePage lists this in an effect's deps, so a new function each render refetches the profile
  const handleAvatarUpdate = useCallback((url) => {
    setUserAvatar(url);
    const storage = localStorage.getItem("authToken") ? localStorage : sessionStorage;
    if (url) { storage.setItem("userAvatar", url); } else { storage.removeItem("userAvatar"); }
  }, []);

  // Profile picture for the header, straight from the account (not only after visiting the Profile page)
  useEffect(() => {
    if (!authToken) return undefined;
    let cancelled = false;
    fetch(`${BACKEND_URL}/api/profile`, { headers: { Authorization: `Bearer ${authToken}` } })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        const serverAvatar = data && (data.avatarUrl || data.profilePictureUrl || data.avatar);
        if (!cancelled && serverAvatar) handleAvatarUpdate(serverAvatar);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [authToken, handleAvatarUpdate]);

  const saveSetToProfile = (items) => { const newSet = { items, date: new Date().toLocaleDateString() }; const updatedSets = [newSet, ...savedSets]; setSavedSets(updatedSets); localStorage.setItem("savedSets", JSON.stringify(updatedSets)); };
  const addDumaItem = (item) => setDumaItems(prev => [item, ...prev]);

  const addPoints = useCallback((points) => {
    setRankScore(prevScore => {
      const newScore = prevScore + points;
      const oldRank = getRankTitle(prevScore);
      const newRank = getRankTitle(newScore);
      if (newRank !== oldRank) {
        const oldMin = RANK_TIERS.find(t => t.title === oldRank)?.min ?? 1;
        const newMin = RANK_TIERS.find(t => t.title === newRank)?.min ?? 1;
        if (newMin > oldMin) {
          setTokens(prev => prev + 1);
        }
      }
      setRankTitle(newRank);
      const storage = localStorage.getItem("authToken") ? localStorage : sessionStorage;
      storage.setItem("rankScore", String(newScore));
      storage.setItem("rankTitle", newRank);
      return newScore;
    });
  }, []);

  const followUser = useCallback((personEmail) => {
    if (!following.includes(personEmail)) {
      setFollowing(prev => [...prev, personEmail]);
      // Follow points are paid once per person, so unfollow/re-follow cycles don't earn more.
      // Existing members are seeded with their current follows, which were already rewarded.
      const rewardedKey = `followRewarded_${userEmail}`;
      let rewarded;
      try { rewarded = JSON.parse(localStorage.getItem(rewardedKey) || 'null'); } catch { rewarded = null; }
      if (!Array.isArray(rewarded)) rewarded = [...following];
      if (!rewarded.includes(personEmail)) {
        addPoints(POINTS.FOLLOW_USER);
        try { localStorage.setItem(rewardedKey, JSON.stringify([...rewarded, personEmail])); } catch {}
      }
      if (authToken) {
        fetch(`${BACKEND_URL}/api/profile/follow`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
          body: JSON.stringify({ followedEmail: personEmail })
        }).catch(err => console.error("Error notifying follow:", err));
      }
    }
  }, [following, addPoints, authToken, userEmail]);

  const unfollowUser = (personEmail) => {
    setFollowing(prev => prev.filter(p => p !== personEmail));
  };

  return (
    <Router>
      <CartProvider>
      <ScrollToTop />
      <PixelRouteTracker />
      <div style={styles.pageWrapper} className="ms-page">
        <MobileHeader isLoggedIn={isLoggedIn} onLogout={handleLogout} unreadMessages={unreadMessages} rankTitle={rankTitle} wholesaleApproved={wholesaleApproved} influencerApplied={influencerApplied} userEmail={userEmail} />
        <Routes>
          <Route path="/" element={<LandingPage saveSetToProfile={saveSetToProfile} onAddPoints={addPoints} savedSets={savedSets} />} />
          <Route path="/login" element={shopifyConfig === null ? <p role="status">Loading sign-in…</p> : shopifyConfig.enabled ? <ShopifySignIn config={shopifyConfig} /> : <LoginPage onLogin={handleLoginSuccess} />} />
          <Route path="/auth/shopify/callback" element={<ShopifyCallbackPage onLogin={handleLoginSuccess} />} />
          <Route path="/auth/google/callback" element={<OAuthCallbackPage onLogin={handleLoginSuccess} provider="google" />} />
          <Route path="/auth/instagram/callback" element={<OAuthCallbackPage onLogin={handleLoginSuccess} provider="instagram" />} />
          <Route path="/oauth/callback/:provider" element={<OAuthCallbackPage onLogin={handleLoginSuccess} provider="instagram" />} />
          <Route path="/auth/tiktok/callback" element={<OAuthCallbackPage onLogin={handleLoginSuccess} provider="tiktok" />} />
          <Route path="/signup" element={shopifyConfig === null ? <p role="status">Loading sign-in…</p> : shopifyConfig.enabled ? <ShopifySignIn config={shopifyConfig} /> : <SignupPage onLogin={handleLoginSuccess} />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          <Route path="/recommend" element={<RecommendPage addDumaItem={addDumaItem} onAddPoints={addPoints} userEmail={userEmail} rankTitle={rankTitle} rankScore={rankScore} authToken={authToken} userAvatar={userAvatar} />} />
          <Route path="/sell" element={<SellPage userEmail={userEmail} rankTitle={rankTitle} rankScore={rankScore} authToken={authToken} userAvatar={userAvatar} onAddPoints={addPoints} />} />
          <Route path="/partner" element={<PartnerPage addDumaItem={addDumaItem} onAddPoints={addPoints} userEmail={userEmail} rankTitle={rankTitle} rankScore={rankScore} authToken={authToken} userAvatar={userAvatar} onWholesaleApproved={() => setWholesaleApproved(true)} onInfluencerApplied={() => setInfluencerApplied(true)} />} />
          <Route path="/wholesale" element={<Navigate to="/duma" replace />} />
          <Route path="/culture" element={isLoggedIn ? <CultureLabPage addDumaItem={addDumaItem} userEmail={userEmail} rankTitle={rankTitle} rankScore={rankScore} authToken={authToken} onAddPoints={addPoints} userAvatar={userAvatar} /> : <Navigate to="/login" />} />
          <Route path="/duma" element={<DumaPage items={dumaItems} authToken={authToken} userEmail={userEmail} rankTitle={rankTitle} rankScore={rankScore} onAddPoints={addPoints} userAvatar={userAvatar} following={following} onFollowUser={followUser} influencerApplied={influencerApplied} />} />
          <Route path="/duma/:id" element={<PerspectiveDetailPage authToken={authToken} userEmail={userEmail} onAddPoints={addPoints} />} />
          <Route path="/perspectives" element={<PerspectivesPage items={dumaItems} authToken={authToken} userEmail={userEmail} rankTitle={rankTitle} rankScore={rankScore} following={following} onFollowUser={followUser} onUnfollowUser={unfollowUser} onAddPoints={addPoints} userAvatar={userAvatar} />} />
          <Route path="/legislature" element={<DumaPage items={dumaItems} authToken={authToken} userEmail={userEmail} rankTitle={rankTitle} rankScore={rankScore} onAddPoints={addPoints} userAvatar={userAvatar} following={following} onFollowUser={followUser} influencerApplied={influencerApplied} />} />
          <Route path="/profile" element={<ProfilePage userEmail={userEmail} savedSets={savedSets} rankTitle={rankTitle} rankScore={rankScore} authToken={authToken} onAddPoints={addPoints} userAvatar={userAvatar} onAvatarUpdate={handleAvatarUpdate} tokens={tokens} addDumaItem={addDumaItem} onAccountDeleted={handleLogout} onSessionExpired={handleLogout} />} />
          <Route path="/orders" element={<div style={{ padding: '60px', textAlign: 'center' }}><h2>Payment Received!</h2><p>Your custom hair set is being prepared. Check your Profile to see your formula.</p><Link to="/profile">Go to Profile</Link></div>} />
          <Route path="/admin/orders" element={userEmail === 'ogwutony@gmail.com' ? <AdminOrdersPage authToken={authToken} userEmail={userEmail} /> : <Navigate to="/" />} />
          <Route path="/messages" element={isLoggedIn ? <MessagesPage authToken={authToken} userEmail={userEmail} onUnreadChange={setUnreadMessages} /> : <Navigate to="/login" />} />
          <Route path="/admin/moderation" element={<AdminModerationPage authToken={authToken} />} />
          <Route path="/model" element={<ModelFriendlyPage />} />
          <Route path="/TermsofService" element={<TermsOfServicePage />} />
                        <Route path="/returns" element={<ReturnPolicyPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
              <Route path="/about" element={<AboutPage />} />
          <Route path="/guidelines" element={<GuidelinesPage />} />
          <Route path="/contact" element={<ContactPage />} />
        </Routes>
        {/* Community Guidelines must be accepted after login */}
        {isLoggedIn && <TermsGate userEmail={userEmail} authToken={authToken} onDecline={handleLogout} />}
        <footer style={{ marginTop: '60px', padding: '20px 60px', borderTop: '1px solid #eee', display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '20px 30px', fontSize: '12px' }}>
          <Link to="/about" style={{ color: '#666', textDecoration: 'none' }}>About</Link>
          <Link to="/guidelines" style={{ color: '#666', textDecoration: 'none' }}>Community Guidelines</Link>
          <Link to="/contact" style={{ color: '#666', textDecoration: 'none' }}>Contact</Link>
          <Link to="/TermsofService" style={{ color: '#666', textDecoration: 'none' }}>Terms of Service</Link>
          <Link to="/privacy" style={{ color: '#666', textDecoration: 'none' }}>Privacy Policy</Link>
          <Link to="/returns" style={{ color: '#666', textDecoration: 'none' }}>Returns</Link>
        </footer>
      </div>
      </CartProvider>
    </Router>
  );
}
