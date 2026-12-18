function readQueryParams() {
  if (typeof window === 'undefined' || !window.location || !window.location.search) {
    return null;
  }
  try {
    return new URLSearchParams(window.location.search);
  } catch {
    return null;
  }
}

export function createFeatureFlags() {
  const params = readQueryParams();
  const flag = (name, defaultVal) => {
    if (!params || !params.has(name)) return defaultVal;
    const raw = params.get(name);
    if (raw === '0' || raw === 'false') return false;
    if (raw === '1' || raw === 'true') return true;
    return defaultVal;
  };

  const qualityRaw = params ? params.get('quality') : null;
  const qualityOverride =
    qualityRaw === 'low' || qualityRaw === 'mid' || qualityRaw === 'high' ? qualityRaw : null;

  return {
    unlockAll: flag('unlock', true),
    coldOpen: flag('coldopen', true),
    lighting: flag('lighting', true),
    backdrops: flag('backdrops', true),
    directorsCut: flag('director', true),
    sagaCode: flag('sagacode', false),
    devTools: flag('dev', false),
    muteOverride: flag('mute', false),
    coldOpenForced: Boolean(params && params.get('coldopen') === '1'),
    qualityOverride
  };
}

export const FEATURES = createFeatureFlags();
