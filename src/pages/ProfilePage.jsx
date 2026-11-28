// src/pages/ProfilePage.jsx
import React, { useEffect, useRef, useState } from 'react';
import { useIsMobile } from '../utils/useIsMobile';
import { Link, useNavigate } from 'react-router-dom';
import { LocationAutocomplete } from '../components/LocationAutocomplete';
import { StarRatingPicker } from '../components/StarRating';
import { RankBadge } from '../components/RankBadge';
import { SocialInputRow } from '../components/SocialInputRow';
import { BACKEND_URL, SOCIAL_FIELDS, POINTS } from '../utils/constants';
import { submitCulturePost } from '../utils/dumaApi';
import { NEW_CULTURE_PROMPTS } from '../utils/culturePrompts';
import { fetchWithWakeRetry } from '../utils/backendFetch';
import { getNextRankTitle, getPointsToNextRank, getRankProgress, getRankTitle, getRankDescription, markPromptCompleted, incrementDumaPostCount, claimAvatarSlotReward, normalizeMediaVideoUrl } from '../utils/helpers';
import { RANK_TIERS } from '../utils/constants';
import { styles } from '../utils/styles';
import { FocusPicker, focusButtonStyle } from '../components/FocusPicker';
import { focusPosition, withFocus } from '../utils/mediaFocus';
import { messageLink } from '../utils/messages';
import { AccountSettings } from '../components/AccountSettings';
import { ContentActions } from '../components/ContentActions';

// Stable fallbacks: a fresh `[]` default on every render re-triggers the
// followers/following sync effect forever, and that render loop starves
// React Router's navigation transition (URL changes, page never swaps).
const EMPTY_LIST = [];

export const ProfilePage = ({ userEmail, savedSets = [], rankTitle, rankScore, authToken, onAddPoints, onAvatarUpdate, userAvatar, tokens, addDumaItem, following = EMPTY_LIST, followers = EMPTY_LIST, onFollowUser, onUnfollowUser, onAccountDeleted, onSessionExpired }) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [avatarUrl, setAvatarUrl] = useState(userAvatar || null);
  const [avatarSlots, setAvatarSlots] = useState(Array(6).fill(null)); 
  
  const [backendRankScore, setBackendRankScore] = useState(rankScore || 1);
  const [backendRankTitle, setBackendRankTitle] = useState(rankTitle || "Comrade");
  const [isFeaturedContributor, setIsFeaturedContributor] = useState(false);
  // 'loading' | 'slow' | 'ready' | 'error' — the profile must never silently fall back to blank defaults
  const [profileStatus, setProfileStatus] = useState('loading');
  const [profileError, setProfileError] = useState('');
  const [profileRetry, setProfileRetry] = useState(0);
  const [sessionExpired, setSessionExpired] = useState(false);
  // App passes a fresh logout function every render; keep it out of the fetch effect's deps.
  const onSessionExpiredRef = useRef(onSessionExpired);
  useEffect(() => { onSessionExpiredRef.current = onSessionExpired; }, [onSessionExpired]);
  const [, setAvatarSaveStatus] = useState("idle");

  const [displayName, setDisplayName] = useState("");
  const [userLocation, setUserLocation] = useState("");
  const [profileSaveStatus, setProfileSaveStatus] = useState({ name: "idle", location: "idle" });

  const [socialLinks, setSocialLinks] = useState({
    instagram: "",
    tiktok: "",
    snapchat: ""
  });
  
  const [socialSaveStatus, setSocialSaveStatus] = useState({ instagram: "idle", tiktok: "idle", snapchat: "idle" });
  
  // Community & Follow State
  const [followersList, setFollowersList] = useState(followers || []);
  const [followingList, setFollowingList] = useState(following || []);
  const [avatarByUser, setAvatarByUser] = useState({});
  const [nameByUser, setNameByUser] = useState({});
  const [showFollowers, setShowFollowers] = useState(false);
  const [showFollowing, setShowFollowing] = useState(false);

  // Direct Messaging state

  const blobAvatarUrlRef = useRef(null);

  useEffect(() => {
    return () => {
      if (blobAvatarUrlRef.current) {
        URL.revokeObjectURL(blobAvatarUrlRef.current);
        blobAvatarUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const resolvedScore = rankScore || 1;
    setBackendRankScore(resolvedScore);
    setBackendRankTitle(getRankTitle(resolvedScore));
  }, [rankScore, rankTitle]);

  useEffect(() => {
    if (Array.isArray(followers)) setFollowersList(followers);
    if (Array.isArray(following)) setFollowingList(following);
  }, [followers, following]);

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/duma`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          const nextAvatarMap = {};
          const nextNameMap = {};
          data.forEach(item => {
            if (item?.submittedBy) {
              if (item.submitterAvatar) nextAvatarMap[item.submittedBy] = item.submitterAvatar;
              if (item.submitterDisplayName) nextNameMap[item.submittedBy] = item.submitterDisplayName;
            }
          });
          setAvatarByUser(nextAvatarMap);
          setNameByUser(nextNameMap);
        }
      })
      .catch(err => console.error("Failed to fetch Duma data for profile:", err));
  }, []);

  useEffect(() => {
    if (!authToken) return undefined;
    const controller = new AbortController();
    setProfileStatus('loading');
    setProfileError('');
    fetchWithWakeRetry(`${BACKEND_URL}/api/profile`, {
      headers: { Authorization: `Bearer ${authToken}` }
    }, { signal: controller.signal, onSlow: () => setProfileStatus('slow') }).then(async r => {
      if (r.status === 401) {
        const err = new Error('Your session has expired. Please log in again.');
        err.sessionExpired = true;
        throw err;
      }
      if (!r.ok) throw new Error(`Your profile could not be loaded (${r.status}). Please try again.`);
      const data = await r.json().catch(() => null);
      if (!data || typeof data !== 'object') throw new Error('The server returned an invalid profile. Please try again.');
      return data;
    }).then(data => {
      if (controller.signal.aborted) return;
      const resolvedScore = data.rank_score || 1;
      setBackendRankScore(resolvedScore);
      setBackendRankTitle(getRankTitle(resolvedScore));
      setIsFeaturedContributor(Boolean(data.featuredOnInstagram) || (data.socialEngagement || 0) >= 100);
      // The backend returns avatarUrl (profilePictureUrl as fallback); "avatar" is the legacy name
      const serverAvatar = data.avatarUrl || data.profilePictureUrl || data.avatar;
      if (serverAvatar) {
        setAvatarUrl(serverAvatar);
        if (onAvatarUpdate) onAvatarUpdate(serverAvatar);
      }
      if (data.displayName) setDisplayName(data.displayName);
      if (data.location) setUserLocation(data.location);
      const localSlotsStr = (() => { try { return localStorage.getItem(`avatarSlots_${userEmail}`); } catch { return null; } })();
      const loadedSlotUrls = data.avatarSlots || (localSlotsStr ? JSON.parse(localSlotsStr) : null);
      if (loadedSlotUrls && Array.isArray(loadedSlotUrls)) {
        const mappedSlots = loadedSlotUrls.slice(0, 6).map((url) => {
          if (!url) return null;
          return { url, type: /\.(mp4|mov|webm)$/i.test(url) ? 'video' : 'image', file: null };
        });
        while (mappedSlots.length < 6) mappedSlots.push(null);
        setAvatarSlots(mappedSlots);
      }
      if (data.socialLinks) setSocialLinks(prev => ({ ...prev, ...data.socialLinks }));
      if (Array.isArray(data.followers) && data.followers.length > 0) setFollowersList(data.followers);
      if (Array.isArray(data.following) && data.following.length > 0) setFollowingList(data.following);
      setProfileStatus('ready');
    }).catch(err => {
      if (controller.signal.aborted) return;
      console.error('Failed to load profile:', err);
      if (err.sessionExpired) {
        setSessionExpired(true);
        onSessionExpiredRef.current?.();
        return;
      }
      setProfileError(err.message || 'Your profile could not be loaded. Please try again.');
      setProfileStatus('error');
    });
    return () => controller.abort();
  }, [authToken, onAvatarUpdate, userEmail, profileRetry]);

  const handleFollowingToggle = (person) => {
    if (followingList.includes(person)) {
      onUnfollowUser?.(person);
      setFollowingList(prev => prev.filter(p => p !== person));
    } else {
      onFollowUser?.(person);
      setFollowingList(prev => [...prev, person]);
    }
  };

  const getCleanDisplayName = (personIdentifier) => {
    if (!personIdentifier) return 'User';
    if (typeof personIdentifier === 'object') {
      return personIdentifier.displayName || personIdentifier.name || (personIdentifier.email ? personIdentifier.email.split('@')[0] : 'User');
    }
    if (nameByUser[personIdentifier]) return nameByUser[personIdentifier];
    if (personIdentifier.includes('@')) return personIdentifier.split('@')[0];
    return personIdentifier;
  };

  const handleSaveProfileField = async (field, val) => {
    if (!authToken) return;
    setProfileSaveStatus(prev => ({ ...prev, [field]: "saving" }));
    try {
      const response = await fetch(`${BACKEND_URL}/api/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ [field]: val })
      });
      if (response.ok) {
        setProfileSaveStatus(prev => ({ ...prev, [field]: "saved" }));
        setTimeout(() => setProfileSaveStatus(prev => ({ ...prev, [field]: "idle" })), 3000);
      } else {
        setProfileSaveStatus(prev => ({ ...prev, [field]: "error" }));
        setTimeout(() => setProfileSaveStatus(prev => ({ ...prev, [field]: "idle" })), 3000);
      }
    } catch {
      setProfileSaveStatus(prev => ({ ...prev, [field]: "error" }));
      setTimeout(() => setProfileSaveStatus(prev => ({ ...prev, [field]: "idle" })), 3000);
    }
  };

  const handleSocialChange = (key, value) => {
    setSocialLinks(prev => ({ ...prev, [key]: value }));
  };

  const handleSaveSocialLink = async (key, valueOverride) => {
    if (!authToken) return;
    const resolvedValue = typeof valueOverride === "string" ? valueOverride : socialLinks[key];
    if (typeof valueOverride === "string") {
      setSocialLinks(prev => ({ ...prev, [key]: valueOverride }));
    }
    setSocialSaveStatus(prev => ({ ...prev, [key]: "saving" }));
    try {
      const response = await fetch(`${BACKEND_URL}/api/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ socialLinks: { [key]: resolvedValue } })
      });
      if (response.ok) {
        setSocialSaveStatus(prev => ({ ...prev, [key]: "saved" }));
        setTimeout(() => setSocialSaveStatus(prev => ({ ...prev, [key]: "idle" })), 3000);
      } else {
        setSocialSaveStatus(prev => ({ ...prev, [key]: "error" }));
        setTimeout(() => setSocialSaveStatus(prev => ({ ...prev, [key]: "idle" })), 3000);
      }
    } catch {
      setSocialSaveStatus(prev => ({ ...prev, [key]: "error" }));
      setTimeout(() => setSocialSaveStatus(prev => ({ ...prev, [key]: "idle" })), 3000);
    }
  };

  const avatarBatchInputRef = useRef(null);
  const dumaBatchInputRef = useRef(null);

  // --- Post About Anything States ---
  const [postDescription, setCultureResponse] = useState("");
  const [postLocation, setPostLocation] = useState("");
  const [postRating, setPostRating] = useState(null); // optional 1–5 stars, only sent with a location
  const [dumaSlots, setDumaSlots] = useState(Array(6).fill(null)); 
  const [selectedPromptIndex, setSelectedPromptIndex] = useState(null);
  const [postSubmitStatus, setCultureSubmitStatus] = useState("idle");
  const [focusSlot, setFocusSlot] = useState(null); // index of the post photo whose focus is being chosen
  const [postErrorMsg, setCultureErrorMsg] = useState("");

  // Prompts are split by tab. Beauty keeps the original product/beauty prompts
  // (numeric ids, so previously completed prompts still count). Culture ids are
  // prefixed so they never collide with Beauty ids in completed-prompt tracking.
  const PROMPT_TABS = ['Beauty', 'Culture'];
  const promptsByTab = {
    Beauty: [
      { id: 1, text: "Share a photo or video of your results after using The Majorities products. What changed for your hair or skin?" },
      { id: 2, text: "Show us your before-and-after results with The Majorities. Which products were part of your routine?" },
      { id: 3, text: "Walk us through your wash-day routine using The Majorities shampoo, conditioner, or hair oil." },
      { id: 4, text: "What is your favorite way to layer The Majorities skincare products in your daily routine?" },
      { id: 5, text: "Which Majorities product has become your essential, and how do you use it?" },
      { id: 6, text: "Share your routine for dry, damaged, or frizz-prone hair using The Majorities products." },
      { id: 7, text: "Post a photo of your current Majorities set and tell us why you chose each product." },
      { id: 8, text: "What tips would you give someone trying The Majorities products for the first time?" },
      { id: 9, text: "How often do you use The Majorities shampoo, conditioner, hair oil, scrub, toner, or lotion?" },
      { id: 10, text: "Share the results you notice when you stay consistent with your Majorities routine." },
      { id: 11, text: "Team toner or straight to moisturizer?" },
      { id: 12, text: "How many days do you really go between shampooing?" },
      { id: 13, text: "Facial scrubs: love them or leave them?" },
      { id: 14, text: "What’s your emergency fix for a surprise pimple?" },
      { id: 15, text: "How do you instantly hide morning eye bags?" },
      { id: 16, text: "What’s the secret to preventing neck bumps after a fresh haircut?" },
      { id: 17, text: "What is your favorite unconventional use for baby oil?" },
      { id: 18, text: "Hair oil: split-end lifesaver or grease trap?" },
      { id: 19, text: "What is your holy grail daily moisturizing lotion?" },
      { id: 20, text: "What’s the worst DIY skincare trend you’ve ever tried?" },
      { id: 21, text: "Desert island: Shampoo, conditioner, or hair oil?" },
      { id: 22, text: "Drop your best hack for treating razor bumps!" },
      { id: 23, text: "What was the very first skincare product you ever bought?" },
      { id: 24, text: "What is your #1 tip for clearing up stubborn breakouts?" },
      { id: 25, text: "Splurge or save: Which product is always worth the money?" }
    ],
    Culture: [
      ...NEW_CULTURE_PROMPTS, // newest questions first (shared with /culture)
      // Restaurants & bars
      { id: "culture-1", text: "What's the best restaurant or local hidden gem you've eaten at recently? What should we order?" },
      { id: "culture-2", text: "Share your top bar or cocktail lounge recommendation. What's the go-to drink there?" },
      { id: "culture-3", text: "What is your absolute favorite brunch spot, and what makes it a must-visit?" },
      { id: "culture-4", text: "What's the coolest coffee shop or late-night dessert place in your area?" },
      // Vacations & fun places to go
      { id: "culture-5", text: "If you could recommend one vacation destination for a quick weekend getaway, where are we going?" },
      { id: "culture-6", text: "Drop your ultimate dream vacation spot or a past trip that blew your expectations away!" },
      { id: "culture-7", text: "What's a fun local spot or unique activity in your city that tourists usually miss out on?" },
      { id: "culture-8", text: "Share a photo or clip from your favorite travel memory or outdoor adventure." },
      // Shopping & outfits
      { id: "culture-9", text: "Show us your current OOTD (Outfit of the Day) or favorite wardrobe piece right now!" },
      { id: "culture-10", text: "What is your favorite brand or boutique to shop at for quality clothes or accessories?" },
      { id: "culture-11", text: "Drop your best budget fashion or shopping hack. How do you build killer looks for less?" },
      // Movies & TV shows
      { id: "culture-12", text: "What TV show or series are you currently binge-watching that everyone needs to check out?" },
      { id: "culture-13", text: "What is a movie you can watch over and over again without ever getting tired of it?" },
      { id: "culture-14", text: "Recommend an underrated movie or show that doesn't get enough hype!" },
      // Anything goes
      { id: "culture-15", text: "Post Anything! Share whatever is on your mind today—a random thought, life update, or funny hot take." }
    ]
  };
  const [activePromptTab, setActivePromptTab] = useState('Beauty');
  const perspectivePrompts = promptsByTab[activePromptTab];


  const syncAvatarSlotsToBackend = (slotsArray) => {
    const urls = slotsArray.map((slot) => (slot ? slot.url : null));
    try { localStorage.setItem(`avatarSlots_${userEmail}`, JSON.stringify(urls)); } catch {}
    if (!authToken) return;
    fetch(`${BACKEND_URL}/api/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ avatarSlots: urls })
    }).catch(err => console.error('Failed to sync avatar slots:', err));
  };

  // wasEmptySlot must be captured by the caller before the blob preview is placed in the slot
  const uploadFileToBackend = async (file, index, isMain, wasEmptySlot = false) => {
    if (!authToken) return;
    try {
      setAvatarSaveStatus("saving");
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", file.type.startsWith('video/') ? "video" : "avatar");
      const response = await fetch(`${BACKEND_URL}/api/media/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
        body: formData
      });

      if (response.ok) {
        const data = await response.json();
        const cloudUrl = data.storageUrl || data.url || data.secure_url;
        if (cloudUrl) {
          setAvatarSlots((prev) => {
            const next = [...prev];
            if (next[index]) next[index] = { ...next[index], url: cloudUrl };
            syncAvatarSlotsToBackend(next);
            return next;
          });
          if (isMain) {
            setAvatarUrl(cloudUrl);
            if (onAvatarUpdate) onAvatarUpdate(cloudUrl);

            await fetch(`${BACKEND_URL}/api/profile`, {
              method: "PUT",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
              body: JSON.stringify({ avatar: cloudUrl })
            });
          }
          // +50 points per picture added: images only, into an empty slot, once per slot
          if (wasEmptySlot && file.type.startsWith('image/') && onAddPoints && claimAvatarSlotReward(userEmail, index)) {
            onAddPoints(POINTS.PROFILE_PICTURE_UPLOAD);
          }
        }
        setAvatarSaveStatus("saved");
        setTimeout(() => setAvatarSaveStatus("idle"), 3000);
      } else {
        setAvatarSaveStatus("error");
      }
    } catch {
      setAvatarSaveStatus("error");
    }
  };

  const handleAvatarBatchUpload = (e) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const files = Array.from(e.target.files);
    const updatedSlots = [...avatarSlots];
    const newlyFilled = [];
    for (const file of files) {
      if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
        alert('Please upload image or video files only (JPG, PNG, HEIC, WEBP, MP4, MOV).');
        continue;
      }
      if (file.size > 100 * 1024 * 1024) {
        alert('Files must be smaller than 100MB.');
        continue;
      }
      const emptyIdx = updatedSlots.findIndex((slot) => slot === null);
      if (emptyIdx === -1) break;
      const previewObj = {
        url: URL.createObjectURL(file),
        type: file.type.startsWith('video/') ? 'video' : 'image',
        file
      };
      updatedSlots[emptyIdx] = previewObj;
      newlyFilled.push(emptyIdx);
    }
    setAvatarSlots(updatedSlots);

    const hadNoMain = !avatarUrl;
    if (hadNoMain && newlyFilled.length > 0) {
      const firstIdx = newlyFilled[0];
      const first = updatedSlots[firstIdx];
      setAvatarUrl(first.url);
      if (onAvatarUpdate) onAvatarUpdate(first.url);
      uploadFileToBackend(first.file, firstIdx, true, true);
    }
    // Batch uploads only ever fill empty slots
    newlyFilled.forEach((idx) => {
      if (!(hadNoMain && idx === newlyFilled[0])) {
        uploadFileToBackend(updatedSlots[idx].file, idx, false, true);
      }
    });
  };

  const handleAvatarSingleSlotUpload = (index, file) => {
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      alert('Please upload image or video files only (JPG, PNG, HEIC, WEBP, MP4, MOV).');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      alert('Files must be smaller than 100MB.');
      return;
    }
    const wasMain = avatarSlots[index] && avatarSlots[index].url === avatarUrl;
    const wasEmptySlot = !avatarSlots[index]?.url;
    if (avatarSlots[index]?.url?.startsWith('blob:')) URL.revokeObjectURL(avatarSlots[index].url);
    const previewObj = {
      url: URL.createObjectURL(file),
      type: file.type.startsWith('video/') ? 'video' : 'image',
      file
    };
    const updatedSlots = [...avatarSlots];
    updatedSlots[index] = previewObj;
    setAvatarSlots(updatedSlots);

    const shouldBeMain = wasMain || !avatarUrl;
    if (shouldBeMain) {
      setAvatarUrl(previewObj.url);
      if (onAvatarUpdate) onAvatarUpdate(previewObj.url);
    }
    uploadFileToBackend(file, index, shouldBeMain, wasEmptySlot);
  };

  const removeAvatarSlot = (index) => {
    const removedUrl = avatarSlots[index] ? avatarSlots[index].url : null;
    if (removedUrl && removedUrl.startsWith('blob:')) URL.revokeObjectURL(removedUrl);
    const updatedSlots = [...avatarSlots];
    updatedSlots[index] = null;
    setAvatarSlots(updatedSlots);

    if (removedUrl && removedUrl === avatarUrl) {
      const remaining = updatedSlots.find((slot) => slot !== null);
      const nextUrl = remaining ? remaining.url : null;
      setAvatarUrl(nextUrl);
      if (onAvatarUpdate) onAvatarUpdate(nextUrl);
    }
    syncAvatarSlotsToBackend(updatedSlots);
  };

  const handleDumaBatchUpload = (e) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const files = Array.from(e.target.files);
    const updatedSlots = [...dumaSlots];
    files.forEach((file) => {
      const emptyIdx = updatedSlots.findIndex((slot) => slot === null);
      if (emptyIdx === -1) return;
      updatedSlots[emptyIdx] = {
        url: URL.createObjectURL(file),
        type: file.type.startsWith('video/') ? 'video' : 'image',
        file
      };
    });
    setDumaSlots(updatedSlots);
  };

  const handleDumaSingleSlotUpload = (index, file) => {
    if (!file) return;
    if (dumaSlots[index]?.url?.startsWith('blob:')) URL.revokeObjectURL(dumaSlots[index].url);
    const updatedSlots = [...dumaSlots];
    updatedSlots[index] = {
      url: URL.createObjectURL(file),
      type: file.type.startsWith('video/') ? 'video' : 'image',
      file
    };
    setDumaSlots(updatedSlots);
  };

  const removeDumaSlot = (index) => {
    if (dumaSlots[index]?.url?.startsWith('blob:')) URL.revokeObjectURL(dumaSlots[index].url);
    const updatedSlots = [...dumaSlots];
    updatedSlots[index] = null;
    setDumaSlots(updatedSlots);
  };

  const handleCultureSubmit = async (e) => {
    e.preventDefault();
    if (!postDescription.trim()) {
      setCultureErrorMsg("Please write a description for your post.");
      return;
    }
    setCultureErrorMsg("");
    setCultureSubmitStatus("uploading");

    const activePrompt = selectedPromptIndex !== null ? perspectivePrompts[selectedPromptIndex] : null;
    const filledDumaSlots = dumaSlots.filter((slot) => slot !== null);

    try {
      let uploadedMediaUrls = [];

      if (filledDumaSlots.length > 0 && authToken) {
        for (const slot of filledDumaSlots) {
          const file = slot.file;
          const formData = new FormData();
          formData.append("file", file);
          formData.append("type", file.type.startsWith("video/") ? "video" : "image");
          const uploadRes = await fetch(`${BACKEND_URL}/api/media/upload`, {
            method: "POST",
            headers: { Authorization: `Bearer ${authToken}` },
            body: formData
          });
          if (!uploadRes.ok) throw new Error(`One of your photos or videos failed to upload (${uploadRes.status}), so the post was not saved. Please try again.`);
          const uploadData = await uploadRes.json();
          const cloudUrl = uploadData.storageUrl || uploadData.secure_url || uploadData.url;
          // Keep the author's chosen focus point with the photo (see utils/mediaFocus)
          if (cloudUrl) uploadedMediaUrls.push(slot.type === 'image' ? withFocus(cloudUrl, slot.focus) : cloudUrl);
        }
      }

      const savedItem = await submitCulturePost(authToken, {
        prompt: activePrompt ? activePrompt.text : "General Post",
        response: postDescription,
        category: "Culture",
        location: postLocation,
        rating: postLocation.trim() ? postRating : null,
        mediaUrls: uploadedMediaUrls
      });

      if (addDumaItem) {
        // Use the server's copy (real _id) so comments and votes on it are saved too
        addDumaItem({
          submitterDisplayName: displayName,
          submitterAvatar: avatarUrl || null,
          votes: { yes: 0, no: 0, abstain: 0 },
          comments: [],
          ...savedItem,
          id: savedItem._id || savedItem.id
        });
      }

      const pointsEarned = activePrompt ? POINTS.DUMA_PROMPT_POST : POINTS.DUMA_POST;
      if (onAddPoints) onAddPoints(pointsEarned);
      if (userEmail) incrementDumaPostCount(userEmail);
      if (userEmail && activePrompt?.id) markPromptCompleted(userEmail, activePrompt.id);

      setCultureSubmitStatus("saved");
      setDumaSlots(Array(6).fill(null));
      setCultureResponse("");
      setPostRating(null);
      setSelectedPromptIndex(null);
      navigate("/duma");
    } catch (err) {
      setCultureSubmitStatus("error");
      setCultureErrorMsg(err?.message || "Server error processing your post.");
    }
  };

  const renderUserCard = (person) => {
    const personEmail = typeof person === 'string' ? person : (person?.email || person?.username || 'user');
    const isFollowing = followingList.includes(personEmail);
    const resolvedDisplayName = getCleanDisplayName(person);
    const userAvatarUrl = avatarByUser[personEmail] || (typeof person === 'object' && person?.avatar);

    return (
      <div key={personEmail} style={{ border: isFollowing ? '2px solid #222' : '1px solid #ddd', borderRadius: '8px', padding: '10px 14px', backgroundColor: isFollowing ? '#f9f9f9' : '#fff', marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', overflow: 'hidden', backgroundColor: '#eee', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {userAvatarUrl ? (
                /\.(mp4|mov|webm)$/i.test(userAvatarUrl) ? (
                  <video src={normalizeMediaVideoUrl(userAvatarUrl)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} autoPlay loop muted playsInline />
                ) : (
                  <img src={userAvatarUrl} alt={resolvedDisplayName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                )
              ) : (
                <span style={{ fontSize: '14px', fontWeight: '700', color: '#444' }}>{resolvedDisplayName[0]?.toUpperCase() || '?'}</span>
              )}
            </div>

            <div style={{ flex: 1, overflow: 'hidden' }}>
              <div style={{ fontSize: '14px', fontWeight: '700', color: '#222', textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                {resolvedDisplayName}
              </div>
              <div style={{ fontSize: '11px', color: '#888', textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                {personEmail}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <ContentActions contentId={personEmail} contentType="user" authorEmail={personEmail} authorName={resolvedDisplayName} authToken={authToken} userEmail={userEmail} />
            <button
              onClick={() => navigate(messageLink(personEmail, resolvedDisplayName))}
              style={{ border: '1px solid #222', background: '#fff', color: '#222', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '600', padding: '6px 12px' }}
            >
              Message
            </button>
            <button
              onClick={() => handleFollowingToggle(personEmail)}
              style={{ border: '1px solid #ddd', background: isFollowing ? '#eee' : '#fff', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '600', padding: '6px 14px' }}
            >
              {isFollowing ? 'Unfollow' : 'Follow'}
            </button>
          </div>
        </div>

      </div>
    );
  };

  const displayRankScore = backendRankScore || 1;
  const displayRankTitle = backendRankTitle || 'Comrade';
  const pointsToNextRank = getPointsToNextRank(displayRankScore, displayRankTitle);
  const nextRankTitle = getNextRankTitle(displayRankTitle);
  const { currentMin, nextMin, progressPercent } = getRankProgress(displayRankScore, displayRankTitle);
  const percentToNextRank = Math.max(0, 100 - progressPercent);
  const currentRankDescription = getRankDescription(displayRankTitle);

  const pageStyle = { padding: isMobile ? '25px 16px' : '40px 60px', maxWidth: '900px', margin: '0 auto' };
  const primaryButton = { display: 'inline-block', padding: '12px 24px', background: '#111', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '14px', fontWeight: 600, textDecoration: 'none', cursor: 'pointer' };

  // Signed out (or the session just expired): never show an editable placeholder profile.
  if (!authToken) {
    return (
      <div style={pageStyle}>
        <h1 style={{ fontSize: '32px', marginBottom: '8px', fontWeight: '700' }}>Your profile</h1>
        <p role={sessionExpired ? 'alert' : undefined} style={{ color: '#555', marginBottom: '24px' }}>
          {sessionExpired
            ? 'Your session has expired. Please log in again to see your profile.'
            : 'Log in to see your profile, rank and posts.'}
        </p>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <Link to="/login" style={primaryButton}>Log In</Link>
          <Link to="/signup" style={{ ...primaryButton, background: '#fff', color: '#111', border: '1px solid #111' }}>Register</Link>
        </div>
      </div>
    );
  }

  if (profileStatus === 'loading' || profileStatus === 'slow') {
    return (
      <div style={pageStyle}>
        <style>{`.profile-spinner { display:inline-block; width:16px; height:16px; margin-right:6px; border:2px solid #ddd; border-top-color:#222; border-radius:50%; animation:profile-spin .8s linear infinite; vertical-align:middle; } @keyframes profile-spin { to { transform:rotate(360deg); } } @media(prefers-reduced-motion:reduce) { .profile-spinner { animation:none; } }`}</style>
        <div role="status" aria-live="polite" style={{ padding: '24px', textAlign: 'center' }}>
          <span className="profile-spinner" aria-hidden="true" /> Loading your profile…
          {profileStatus === 'slow' && <p style={{ margin: '8px 0 0', color: '#555', fontSize: '14px' }}>The server is waking up — this can take up to a minute after a quiet spell. Thanks for your patience.</p>}
        </div>
      </div>
    );
  }

  if (profileStatus === 'error') {
    return (
      <div style={pageStyle}>
        <div role="alert" style={{ padding: '20px', border: '1px solid #c33', borderRadius: '8px' }}>
          <p style={{ marginTop: 0 }}>We couldn't load your profile. {profileError}</p>
          <button type="button" onClick={() => setProfileRetry(n => n + 1)} style={primaryButton}>Try again</button>
        </div>
      </div>
    );
  }

  return (
    <div style={pageStyle}>
      {focusSlot !== null && dumaSlots[focusSlot] && (
        <FocusPicker
          src={dumaSlots[focusSlot].url}
          value={dumaSlots[focusSlot].focus}
          onClose={() => setFocusSlot(null)}
          onSave={(focus) => {
            setDumaSlots((prev) => prev.map((slot, i) => (i === focusSlot && slot ? { ...slot, focus } : slot)));
            setFocusSlot(null);
          }}
        />
      )}

      {/* 1. WELCOME & RANK PROGRESS */}
      <div style={{ marginBottom: '40px' }}>
        <h1 style={{ fontSize: '32px', marginBottom: '8px', fontWeight: '700' }}>Welcome</h1>
        <button type="button" onClick={() => document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' })}
          style={{ background: 'none', border: 'none', padding: 0, marginBottom: '8px', color: '#666', fontSize: '12px', textDecoration: 'underline', cursor: 'pointer' }}>
          Account settings · Blocked users · Delete account
        </button>
        {displayRankTitle && (
          <div style={{ marginTop: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
              <RankBadge rankTitle={displayRankTitle} />
              {isFeaturedContributor && <span style={{ background: '#f4d35e', color: '#222', borderRadius: '999px', padding: '4px 8px', fontSize: '10px', fontWeight: '800' }}>★ Featured on The Duma</span>}
              <span style={{ fontSize: '13px', color: '#666' }}>{displayRankScore.toLocaleString()} points</span>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#666', marginBottom: '4px' }}>
                <span>RANK PROGRESS</span>
                <span>{progressPercent.toFixed(0)}%</span>
              </div>
              <div style={{ width: '100%', height: '8px', background: '#ececec', borderRadius: '999px', overflow: 'hidden' }}>
                <div style={{ width: `${progressPercent}%`, height: '100%', background: 'linear-gradient(90deg, #222 0%, #d4af37 100%)' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#888', marginTop: '4px' }}>
                <span>{currentMin.toLocaleString()} pts</span>
                <span>{nextMin.toLocaleString()} pts</span>
              </div>
            </div>
            {currentRankDescription && (
              <p style={{ fontSize: '13px', color: '#444', lineHeight: 1.5, margin: '10px 0 0' }}>{currentRankDescription}</p>
            )}
            {nextRankTitle ? (
              <div style={{ fontSize: '11px', color: '#888', marginTop: '10px', padding: '10px 12px', border: '1px solid #eee', borderRadius: '8px', background: '#fafafa' }}>
                <div><strong>{percentToNextRank.toFixed(0)}%</strong> to {nextRankTitle}</div>
                <div><strong>{pointsToNextRank.toLocaleString()}</strong> points needed</div>
              </div>
            ) : (
              <div style={{ fontSize: '11px', color: '#888', marginTop: '10px' }}>You have reached the highest rank in The Majorities.</div>
            )}
            <details style={{ marginTop: '14px' }}>
              <summary style={{ cursor: 'pointer', fontSize: '12px', fontWeight: '600', color: '#222' }}>View all ranks</summary>
              <ol style={{ listStyle: 'none', padding: 0, margin: '10px 0 0', maxHeight: '360px', overflowY: 'auto', border: '1px solid #eee', borderRadius: '8px' }}>
                {RANK_TIERS.map((tier) => {
                  const isCurrent = tier.title === displayRankTitle;
                  const isEarned = displayRankScore >= tier.min;
                  return (
                    <li key={tier.title} style={{ padding: '10px 12px', borderBottom: '1px solid #f0f0f0', background: isCurrent ? '#fff8e1' : '#fff', opacity: isEarned ? 1 : 0.75 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline' }}>
                        <span style={{ fontSize: '12px', fontWeight: isCurrent ? '800' : '600', color: '#222' }}>
                          {isEarned ? '✓ ' : ''}{tier.title}{isCurrent ? ' (you)' : ''}
                        </span>
                        <span style={{ fontSize: '11px', color: '#888', whiteSpace: 'nowrap' }}>{tier.min.toLocaleString()} pts</span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#666', marginTop: '3px', lineHeight: 1.4 }}>{tier.description}</div>
                    </li>
                  );
                })}
              </ol>
            </details>
          </div>
        )}
      </div>

      {/* 2. PROFILE PICTURES (UP TO 6) */}
      <section style={{ marginBottom: '40px' }}>
        <h2 style={{ fontSize: '18px', marginBottom: '6px', fontWeight: '600' }}>Profile Pictures (Up to 6)</h2>
        <p style={{ color: '#888', fontSize: '12px', marginBottom: '16px' }}>
          Batch-upload up to 6 files at once, or click individual terminal slots to set/replace specific pictures or videos.
        </p>

        <div style={{ border: '1px solid #e0e0e0', borderRadius: '16px', padding: '24px', backgroundColor: '#fff' }}>
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            {avatarUrl ? (
              /\.(mp4|mov|webm)$/i.test(avatarUrl) ? (
                <video src={avatarUrl} style={{ width: '110px', height: '110px', borderRadius: '50%', objectFit: 'cover', border: '3px solid #222' }} autoPlay loop muted />
              ) : (
                <img src={avatarUrl} alt="Main Avatar" style={{ width: '110px', height: '110px', borderRadius: '50%', objectFit: 'cover', border: '3px solid #222' }} />
              )
            ) : (
              <div style={{ width: '90px', height: '90px', borderRadius: '50%', backgroundColor: '#eee', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '36px', color: '#888' }}>👤</div>
            )}
          </div>

          <div
            style={{ border: '2px dashed #bbb', borderRadius: '12px', padding: '16px', backgroundColor: '#fafafa', cursor: 'pointer', textAlign: 'center', marginBottom: '20px' }}
            onClick={() => avatarBatchInputRef.current && avatarBatchInputRef.current.click()}
          >
            <span style={{ fontSize: '22px', display: 'block', marginBottom: '4px' }}>📁</span>
            <p style={{ margin: 0, fontSize: '13px', fontWeight: '700', color: '#222' }}>Batch Upload (Auto-fill Slots)</p>
            <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: '#888' }}>Select up to 6 photos/videos from your library at once</p>
          </div>

          <input
            ref={avatarBatchInputRef}
            type="file"
            accept="image/*, image/heic, video/*, video/mp4, video/quicktime"
            multiple
            onChange={handleAvatarBatchUpload}
            style={{ display: 'none' }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '12px' }}>
            {avatarSlots.map((slot, idx) => (
              <div
                key={idx}
                style={{
                  border: slot && avatarUrl === slot.url ? '3px solid #d4af37' : '2px dashed #ddd',
                  borderRadius: '12px',
                  height: '110px',
                  position: 'relative',
                  backgroundColor: '#fdfdfd',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justify: 'center',
                  overflow: 'hidden'
                }}
              >
                {slot ? (
                  <>
                    {slot.type === 'video' ? (
                      <video src={slot.url} controls style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <img src={slot.url} alt={`Slot ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}

                    <button
                      type="button"
                      onClick={() => { setAvatarUrl(slot.url); if (onAvatarUpdate) onAvatarUpdate(slot.url); }}
                      style={{ position: 'absolute', bottom: '4px', left: '4px', background: 'rgba(0,0,0,0.7)', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '9px', padding: '2px 5px', cursor: 'pointer', fontWeight: 'bold' }}
                    >
                      {avatarUrl === slot.url ? '★ MAIN' : 'Set Main'}
                    </button>

                    <button
                      type="button"
                      onClick={() => removeAvatarSlot(idx)}
                      style={{ position: 'absolute', top: '4px', right: '4px', background: 'rgba(231,76,60,0.85)', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', fontSize: '10px', fontWeight: 'bold' }}
                    >
                      ✕
                    </button>
                  </>
                ) : (
                  <label style={{ cursor: 'pointer', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: '18px', color: '#aaa' }}>+</span>
                    <span style={{ fontSize: '10px', color: '#666', fontWeight: '600', marginTop: '2px' }}>Slot #{idx + 1}</span>
                    <input
                      type="file"
                      accept="image/*, image/heic, video/*, video/mp4, video/quicktime"
                      style={{ display: 'none' }}
                      onChange={(e) => e.target.files[0] && handleAvatarSingleSlotUpload(idx, e.target.files[0])}
                    />
                  </label>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. PROFILE DETAILS */}
      <section style={{ marginBottom: '40px' }}>
        <h2 style={{ fontSize: '18px', marginBottom: '16px', fontWeight: '600' }}>Profile Details</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '13px', fontWeight: '600', color: '#222', display: 'block' }}>Account / Display Name</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input type="text" placeholder="How you appear to others" value={displayName} onChange={(e) => setDisplayName(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd', boxSizing: 'border-box' }} />
              <button type="button" onClick={() => handleSaveProfileField("displayName", displayName)} disabled={profileSaveStatus.name === "saving"} style={{ padding: '10px 16px', backgroundColor: profileSaveStatus.name === "saved" ? '#27ae60' : profileSaveStatus.name === "error" ? '#e74c3c' : '#222', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '12px', minWidth: '85px' }}>
                {profileSaveStatus.name === "saving" ? "Saving..." : profileSaveStatus.name === "saved" ? "Saved" : "Save"}
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '13px', fontWeight: '600', color: '#222', display: 'block' }}>Your Location</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <LocationAutocomplete value={userLocation} onChange={setUserLocation} placeholder="City, State, or Country" style={{ padding: '10px', borderRadius: '8px', border: '1px solid #ddd' }} />
              <button type="button" onClick={() => handleSaveProfileField("location", userLocation)} disabled={profileSaveStatus.location === "saving"} style={{ padding: '10px 16px', backgroundColor: profileSaveStatus.location === "saved" ? '#27ae60' : profileSaveStatus.location === "error" ? '#e74c3c' : '#222', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '12px', minWidth: '85px' }}>
                {profileSaveStatus.location === "saving" ? "Saving..." : profileSaveStatus.location === "saved" ? "Saved" : "Save"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SOCIALS */}
      <section style={{ marginBottom: '40px' }}>
        <h2 style={{ fontSize: '18px', marginBottom: '16px', fontWeight: '600' }}>Socials</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px' }}>
          {SOCIAL_FIELDS.map(social => (
            <SocialInputRow
              key={social.key}
              socialKey={social.key}
              label={social.label}
              placeholder={social.placeholder}
              initialValue={socialLinks[social.key]}
              saveStatus={socialSaveStatus[social.key]}
              onChangeGlobal={handleSocialChange}
              onSave={handleSaveSocialLink}
            />
          ))}
        </div>
      </section>

      {/* 5. POST ABOUT ANYTHING */}
      <section style={{ marginBottom: '50px' }}>
        <h2 style={{ fontSize: '18px', marginBottom: '4px', fontWeight: '600' }}>Post About Anything</h2>
        <p style={{ color: '#888', fontSize: '12px', marginBottom: '20px' }}>
          Share your thoughts or photos/videos directly to the Duma (+{POINTS.DUMA_POST} points). Address a product prompt below to earn {POINTS.DUMA_PROMPT_POST} points!
        </p>
        <p style={{ color: '#2d6a4f', fontSize: '12px', fontWeight: '700', marginTop: '-12px', marginBottom: '20px' }}>Share your take here and on Instagram with #TheMajorities.</p>

        {postErrorMsg && <div style={{ color: 'red', fontSize: '13px', marginBottom: '10px' }}>{postErrorMsg}</div>}

        <form onSubmit={handleCultureSubmit} style={{ ...styles.dumaCard, border: '1px solid #e0e0e0', padding: '24px', borderRadius: '16px' }}>
          <label style={{ fontSize: '12px', fontWeight: '700', display: 'block', marginBottom: '8px' }}>Attach Photos or Videos (Up to 6)</label>
          <p style={{ fontSize: '11px', color: '#888', marginBottom: '10px' }}>Batch-upload multiple files at once, or an use individual terminal slot below.</p>

          <div
            style={{ border: '2px dashed #bbb', borderRadius: '12px', padding: '14px', backgroundColor: '#fafafa', cursor: 'pointer', textAlign: 'center', marginBottom: '14px' }}
            onClick={() => dumaBatchInputRef.current && dumaBatchInputRef.current.click()}
          >
            <span style={{ fontSize: '20px', display: 'block', marginBottom: '4px' }}>📁</span>
            <p style={{ margin: 0, fontSize: '13px', fontWeight: '700', color: '#222' }}>Batch Upload (Auto-fill Slots)</p>
          </div>

          <input
            ref={dumaBatchInputRef}
            type="file"
            accept="image/*, image/heic, video/*, video/mp4, video/quicktime, video/webm"
            multiple
            onChange={handleDumaBatchUpload}
            style={{ display: 'none' }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '8px', margin: '12px 0' }}>
            {dumaSlots.map((slot, idx) => (
              <div
                key={idx}
                style={{
                  border: '1px solid #ddd',
                  borderRadius: '6px',
                  height: '90px',
                  position: 'relative',
                  backgroundColor: '#fdfdfd',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justify: 'center',
                  overflow: 'hidden'
                }}
              >
                {slot ? (
                  <>
                    {slot.type === 'image' ? (
                      <>
                        <img src={slot.url} alt={`Post media ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: focusPosition(slot.focus) }} />
                        <button type="button" style={focusButtonStyle} aria-label={`Set focus for photo ${idx + 1}`} onClick={() => setFocusSlot(idx)}>Focus</button>
                      </>
                    ) : (
                      <video src={slot.url} controls style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}
                    <button
                      type="button"
                      onClick={() => removeDumaSlot(idx)}
                      style={{ position: 'absolute', top: '2px', right: '2px', background: 'rgba(231,76,60,0.85)', color: '#fff', border: 'none', borderRadius: '50%', width: '18px', height: '18px', cursor: 'pointer', fontSize: '9px', fontWeight: 'bold' }}
                    >
                      ✕
                    </button>
                  </>
                ) : (
                  <label style={{ cursor: 'pointer', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: '16px', color: '#aaa' }}>+</span>
                    <span style={{ fontSize: '9px', color: '#666', fontWeight: '600', marginTop: '2px' }}>Slot {idx + 1}</span>
                    <input
                      type="file"
                      accept="image/*, image/heic, video/*, video/mp4, video/quicktime, video/webm"
                      style={{ display: 'none' }}
                      onChange={(e) => e.target.files[0] && handleDumaSingleSlotUpload(idx, e.target.files[0])}
                    />
                  </label>
                )}
              </div>
            ))}
          </div>

          <label style={{ fontSize: '12px', fontWeight: '700', display: 'block', marginTop: '20px', marginBottom: '8px' }}>Location (Optional)</label>
          <LocationAutocomplete allowCurrentLocation value={postLocation} onChange={setPostLocation} placeholder="Tag a location for this post..." style={{ padding: '12px', borderRadius: '8px', border: '1px solid #ddd', marginBottom: '16px' }} />
          {postLocation.trim() && <StarRatingPicker id="profile-post-rating" label="Rate this place (optional)" value={postRating} onChange={setPostRating} />}

          <label style={{ fontSize: '12px', fontWeight: '700', display: 'block', marginTop: '16px', marginBottom: '8px' }}>Write a description *</label>
          <textarea
            required
            placeholder="Write your post details here..."
            style={{ ...styles.input, height: '100px', fontSize: '13px' }}
            value={postDescription}
            onChange={(e) => setCultureResponse(e.target.value)}
          />

          <label style={{ fontSize: '12px', fontWeight: '700', display: 'block', marginTop: '16px', marginBottom: '8px' }}>
            ANSWER PROMPTS FOR EXTRA POINTS
          </label>
          <p style={{ fontSize: '11px', color: '#888', margin: '0 0 10px 0' }}>
            Pick a tab, then select a prompt to attach it to your post and earn {POINTS.DUMA_PROMPT_POST} points.
          </p>

          <div role="tablist" aria-label="Prompt categories" style={{ display: 'flex', gap: '4px', borderBottom: '1px solid #e0e0e0', marginBottom: '10px' }}>
            {PROMPT_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activePromptTab === tab}
                onClick={() => { setActivePromptTab(tab); setSelectedPromptIndex(null); }}
                style={{
                  background: 'none',
                  border: 'none',
                  borderBottom: activePromptTab === tab ? '2px solid #222' : '2px solid transparent',
                  padding: '8px 16px',
                  marginBottom: '-1px',
                  fontSize: '12px',
                  fontWeight: '700',
                  color: activePromptTab === tab ? '#222' : '#888',
                  cursor: 'pointer'
                }}
              >
                {tab}
              </button>
            ))}
          </div>

          <div style={{ maxHeight: '180px', overflowY: 'auto', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '8px', marginBottom: '20px', backgroundColor: '#fafafa' }}>
            {perspectivePrompts.map((prompt, idx) => (
              <div
                key={prompt.id}
                onClick={() => setSelectedPromptIndex(selectedPromptIndex === idx ? null : idx)}
                style={{
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: selectedPromptIndex === idx ? '2px solid #222' : '1px solid #e0e0e0',
                  backgroundColor: '#fff',
                  cursor: 'pointer',
                  marginBottom: '6px',
                  fontSize: '12px',
                  color: '#333'
                }}
              >
                {idx + 1}. {prompt.text}
              </div>
            ))}
          </div>

          <button type="submit" style={{ ...styles.authButton, background: '#222', color: '#fff', padding: '12px' }}>
            {postSubmitStatus === "uploading" ? "Publishing..." : "Submit Post to Duma"}
          </button>
        </form>
      </section>

      {/* 6. COMMUNITY SECTION */}
      <section style={{ marginBottom: '40px' }}>
        <h2 style={{ fontSize: '18px', marginBottom: '16px', fontWeight: '600' }}>Community</h2>
        <div style={{ display: 'grid', gap: '12px' }}>
          
          {/* Followers Accordion */}
          <div style={{ ...styles.dumaCard, marginBottom: 0 }}>
            <button
              type="button"
              onClick={() => setShowFollowers(prev => !prev)}
              style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, fontSize: '16px', fontWeight: '600', color: '#222' }}
            >
              <span>Followers ({followersList.length})</span>
              <span style={{ fontSize: '18px', lineHeight: 1 }}>{showFollowers ? '▾' : '▸'}</span>
            </button>
            {showFollowers && (
              <div style={{ marginTop: '12px', maxHeight: '400px', overflowY: 'auto' }}>
                {followersList.length === 0 ? (
                  <p style={{ color: '#888', fontSize: '13px', margin: 0 }}>No followers yet.</p>
                ) : (
                  followersList.map(person => renderUserCard(person))
                )}
              </div>
            )}
          </div>

          {/* Following Accordion */}
          <div style={{ ...styles.dumaCard, marginBottom: 0 }}>
            <button
              type="button"
              onClick={() => setShowFollowing(prev => !prev)}
              style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, fontSize: '16px', fontWeight: '600', color: '#222' }}
            >
              <span>Following ({followingList.length})</span>
              <span style={{ fontSize: '18px', lineHeight: 1 }}>{showFollowing ? '▾' : '▸'}</span>
            </button>
            {showFollowing && (
              <div style={{ marginTop: '12px', maxHeight: '400px', overflowY: 'auto' }}>
                {followingList.length === 0 ? (
                  <p style={{ color: '#888', fontSize: '13px', margin: 0 }}>You are not following anyone yet.</p>
                ) : (
                  followingList.map(person => renderUserCard(person))
                )}
              </div>
            )}
          </div>

        </div>
      </section>

      {/* 7. YOUR SAVED FORMULAS */}
      <section>
        <h2 style={{ fontSize: '18px', marginBottom: '16px', fontWeight: '600' }}>Your Saved Formulas</h2>
        {savedSets.length === 0 ? (
          <div style={styles.dumaCard}>
            <p style={{ color: '#888', fontSize: '13px', marginBottom: '12px' }}>You haven't saved any custom sets yet. Head home to build your first one!</p>
            <Link to="/" style={{ ...styles.authButton, width: '200px', display: 'inline-block', textDecoration: 'none', textAlign: 'center', boxSizing: 'border-box' }}>Start Building</Link>
          </div>
        ) : (
          savedSets.map((set, index) => (
            <div key={index} style={styles.dumaCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <h4 style={{ margin: 0 }}>Formula #{savedSets.length - index}</h4>
                <span style={{ fontSize: '12px', color: '#888' }}>{set.date}</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '15px' }}>
                {set.items.map((item, i) => (
                  <div key={i} style={{ fontSize: '12px', padding: '10px', background: '#f9f9f9', borderRadius: '8px' }}>
                    <strong>{item.name}</strong>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </section>

      {/* 8. ACCOUNT — blocked users and account deletion */}
      <AccountSettings authToken={authToken} userEmail={userEmail} onAccountDeleted={() => { if (onAccountDeleted) onAccountDeleted(); navigate('/'); }} />

    </div>
  );
};
