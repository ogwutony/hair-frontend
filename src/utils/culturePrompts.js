// src/utils/culturePrompts.js — Culture questions shared by the /culture composer
// (CultureLabPage) and the Culture tab of "Post About Anything" (ProfilePage).
// Both pages list these first, ahead of their original questions.
// Ids are strings so they never collide with the Beauty prompts' numeric ids in
// completed-prompt tracking (utils/helpers markPromptCompleted). Never reuse an id.
export const NEW_CULTURE_PROMPTS = [
  // Nightlife & going out
  { id: 'culture-16', text: "What's your favorite local bar or lounge, and what makes the vibe worth going back for?" },
  { id: 'culture-17', text: "Where is the best happy hour in your city, and what's the go-to drink or food deal?" },
  { id: 'culture-18', text: "What's the best spot to get dressed up for a night out?" },
  { id: 'culture-19', text: "What's your go-to date night spot, and what makes it great?" },
  // Things to do
  { id: 'culture-20', text: "What's the best mini golf course in your area?" },
  { id: 'culture-21', text: 'Where is the best trail, park, or route to go for a run?' },
  { id: 'culture-22', text: "What's the best entertainment district or hangout area in your city?" },
  { id: 'culture-23', text: "What's the coolest neighborhood or part of your city right now, and why?" },
  { id: 'culture-24', text: "What's your favorite local park to relax, walk, or spend an afternoon?" },
  { id: 'culture-25', text: "What's the best amusement park or theme park worth visiting?" },
];
