import { STORAGE_KEY } from '../config.js';

export function loadSaveData() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { unlocked: 1, stars: {}, bestChapters: {}, muted: false };
    }
    return JSON.parse(raw);
  } catch {
    return { unlocked: 1, stars: {}, bestChapters: {}, muted: false };
  }
}

export function saveSaveData(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
