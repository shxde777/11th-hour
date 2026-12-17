/**
 * Centralized UI & Narrative String Table (`src/core/i18n.js`, Roadmap S6).
 * Keeps UI copy cleanly outside gameplay logic so future locales drop in safely.
 */

export const STRINGS = Object.freeze({
  en: Object.freeze({
    gameTitle: '11TH HOUR · THE CONQUEROR\'S AWAKENING',
    devicePromptTitle: 'CHOOSE YOUR PLATFORM',
    devicePromptSub: 'Select PC, Controller, or Mobile before entering the realm. Switch anytime from the Home footer.',
    devicePcTitle: 'PC · KEYBOARD & MOUSE',
    devicePcDesc: 'Full keyboard/mouse controls, full-res ASCII & Sandbox studio hotkeys.',
    deviceControllerTitle: 'CONTROLLER · GAMEPAD',
    deviceControllerDesc: 'Plug-and-play Xbox, PlayStation & Steam Deck pad navigation, button prompts & rumble.',
    deviceMobileTitle: 'MOBILE · TOUCH CONTROLS',
    deviceMobileDesc: 'Virtual thumbstick, clustered swipe/tap pad, quick Open-World buttons & 60 FPS cap.',
    coopTitle: 'CO-OP & ONLINE REALMS',
    coopScalingHint: 'More players increase Boss & Monster HP, posture, damage & Echo rewards.',
    chapterComplete: 'CONQUEST COMPLETE · 11 / 11 DOMINIONS CLAIMED',
    epilogueLine1: 'The world was only your first trial.',
    epilogueLine2: 'New coordinates detected beyond Interchange.',
  }),
});

let currentLocale = 'en';

export function setLocale(loc = 'en') {
  if (STRINGS[loc]) currentLocale = loc;
  return currentLocale;
}

export function getLocale() {
  return currentLocale;
}

export function t(key, fallback = '') {
  return STRINGS[currentLocale]?.[key] ?? STRINGS.en[key] ?? fallback ?? key;
}
