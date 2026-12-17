import { STORAGE_KEY } from '../config.js';

const DEFAULT_SAVE = {
  unlocked: 1,
  stars: {},
  bestChapters: {},
  muted: false,
  reduceEffects: false
};

export function loadSaveData() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_SAVE, stars: {}, bestChapters: {} };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SAVE, stars: {}, bestChapters: {} };
    }
    const parsed = JSON.parse(raw);
    return {
      unlocked: typeof parsed.unlocked === 'number' ? Math.max(1, parsed.unlocked) : 1,
      stars: parsed.stars && typeof parsed.stars === 'object' ? { ...parsed.stars } : {},
      bestChapters:
        parsed.bestChapters && typeof parsed.bestChapters === 'object'
          ? { ...parsed.bestChapters }
          : {},
      muted: Boolean(parsed.muted),
      reduceEffects: Boolean(parsed.reduceEffects)
    };
  } catch {
    return { ...DEFAULT_SAVE, stars: {}, bestChapters: {} };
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

export function recordLevelClear(levelId, stars, chaptersUsed, totalLevels = 6) {
  const data = loadSaveData();
  const prevStars = Number(data.stars[levelId] || 0);
  if (stars > prevStars) {
    data.stars[levelId] = stars;
  }
  const prevBest = data.bestChapters[levelId];
  if (typeof prevBest !== 'number' || chaptersUsed < prevBest) {
    data.bestChapters[levelId] = chaptersUsed;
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
