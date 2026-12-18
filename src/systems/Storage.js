import { STORAGE_KEY } from '../config.js';

const DEFAULT_SAVE = {
  unlocked: 1,
  stars: {},
  bestChapters: {},
  medals: {},
  muted: false,
  reduceEffects: false,
  highContrast: false,
  musicOn: true,
  sfxOn: true,
  coldOpenDone: false,
  tips: {}
};

function normalizeMedalsMap(rawMedals) {
  const out = {};
  if (!rawMedals || typeof rawMedals !== 'object') return out;
  for (const key of Object.keys(rawMedals)) {
    const val = rawMedals[key];
    if (val && typeof val === 'object') {
      out[key] = {
        swift: Boolean(val.swift),
        flawless: Boolean(val.flawless)
      };
    }
  }
  return out;
}

export function loadSaveData() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_SAVE, stars: {}, bestChapters: {}, medals: {}, tips: {} };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SAVE, stars: {}, bestChapters: {}, medals: {}, tips: {} };
    }
    const parsed = JSON.parse(raw);
    const stars = parsed.stars && typeof parsed.stars === 'object' ? { ...parsed.stars } : {};
    let unlocked = typeof parsed.unlocked === 'number' ? Math.max(1, parsed.unlocked) : 1;
    // Forward migration: v1.0 saves that cleared Level 6 automatically unlock Act II (Level 7)
    if (Number(stars[6] || 0) > 0 && unlocked < 7) {
      unlocked = 7;
    }
    return {
      unlocked,
      stars,
      bestChapters:
        parsed.bestChapters && typeof parsed.bestChapters === 'object'
          ? { ...parsed.bestChapters }
          : {},
      medals: normalizeMedalsMap(parsed.medals),
      muted: Boolean(parsed.muted),
      reduceEffects: Boolean(parsed.reduceEffects),
      highContrast: Boolean(parsed.highContrast),
      musicOn: parsed.musicOn !== undefined ? Boolean(parsed.musicOn) : true,
      sfxOn: parsed.sfxOn !== undefined ? Boolean(parsed.sfxOn) : true,
      coldOpenDone: Boolean(parsed.coldOpenDone),
      tips: parsed.tips && typeof parsed.tips === 'object' ? { ...parsed.tips } : {}
    };
  } catch {
    return { ...DEFAULT_SAVE, stars: {}, bestChapters: {}, medals: {}, tips: {} };
  }
}

export function saveSaveData(data) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function recordLevelClear(levelId, stars, chaptersUsed, totalLevels = 9, runMedals = null) {
  const data = loadSaveData();
  const prevStars = Number(data.stars[levelId] || 0);
  if (stars > prevStars) {
    data.stars[levelId] = stars;
  }
  const prevBest = data.bestChapters[levelId];
  if (typeof prevBest !== 'number' || chaptersUsed < prevBest) {
    data.bestChapters[levelId] = chaptersUsed;
  }
  if (runMedals && typeof runMedals === 'object') {
    const prevMedals = data.medals[levelId] || { swift: false, flawless: false };
    data.medals[levelId] = {
      swift: Boolean(prevMedals.swift || runMedals.swift),
      flawless: Boolean(prevMedals.flawless || runMedals.flawless)
    };
  }
  if (levelId >= data.unlocked && levelId < totalLevels) {
    data.unlocked = levelId + 1;
  }
  saveSaveData(data);
  return data;
}

export function setMutedPreference(muted) {
  const data = loadSaveData();
  data.muted = Boolean(muted);
  saveSaveData(data);
  return data;
}

export function setReduceEffectsPreference(reduceEffects) {
  const data = loadSaveData();
  data.reduceEffects = Boolean(reduceEffects);
  saveSaveData(data);
  return data;
}

export function setHighContrastPreference(highContrast) {
  const data = loadSaveData();
  data.highContrast = Boolean(highContrast);
  saveSaveData(data);
  return data;
}

export function setMusicEnabledPreference(musicOn) {
  const data = loadSaveData();
  data.musicOn = Boolean(musicOn);
  saveSaveData(data);
  return data;
}

export function setSfxEnabledPreference(sfxOn) {
  const data = loadSaveData();
  data.sfxOn = Boolean(sfxOn);
  saveSaveData(data);
  return data;
}

export function markTipShown(tipKey) {
  const data = loadSaveData();
  data.tips = { ...(data.tips || {}), [tipKey]: true };
  saveSaveData(data);
  return data;
}

export function markColdOpenDone() {
  const data = loadSaveData();
  data.coldOpenDone = true;
  saveSaveData(data);
  return data;
}

export function getContinueLevelIndex(levels) {
  const data = loadSaveData();
  for (let i = 0; i < levels.length; i++) {
    const id = levels[i].id;
    if (id <= data.unlocked && Number(data.stars[id] || 0) === 0) {
      return i;
    }
  }
  return Math.max(0, Math.min(levels.length - 1, data.unlocked - 1));
}
