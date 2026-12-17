import { ECHO_SQUARE_EMOJIS } from '../config.js';

export function buildShareText({ levelNumber, levelName, stars, chaptersUsed, par, url }) {
  const starEmojis = '⭐'.repeat(Math.max(0, stars));
  const chapterSquares = ECHO_SQUARE_EMOJIS.slice(0, Math.max(0, chaptersUsed)).join('');
  const pageUrl =
    typeof url === 'string'
      ? url
      : typeof window !== 'undefined' && window.location
        ? window.location.href
        : '';

  return (
    `ECHO SAGA - Level ${levelNumber} "${levelName}"\n` +
    `${starEmojis}  ${chapterSquares} (${chaptersUsed} chapters, par ${par})\n` +
    `${pageUrl}`
  );
}

export function buildEndingShareText({ totalStars, maxStars = 27, totalChapters, totalPar = 26, url }) {
  const pageUrl =
    typeof url === 'string'
      ? url
      : typeof window !== 'undefined' && window.location
        ? window.location.href
        : '';

  return (
    `ECHO SAGA - THE SAGA IS WRITTEN\n` +
    `⭐ ${totalStars}/${maxStars} stars | ${totalChapters} total chapters (par ${totalPar})\n` +
    `${pageUrl}`
  );
}

export async function copyToClipboard(text) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to textarea fallback.
  }

  try {
    if (typeof document === 'undefined' || !document.body) {
      return false;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return Boolean(ok);
  } catch {
    return false;
  }
}
