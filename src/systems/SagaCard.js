import { ECHO_COLORS, FONT_FAMILY, PALETTE, PHYSICS } from '../config.js';
import { LEVELS } from '../core/levels.js';
import { toRoman } from '../core/ChapterManager.js';

export const SAGA_CARD_WIDTH = 1200;
export const SAGA_CARD_HEIGHT = 630;

/**
 * Renders a trophy Saga Card summarizing the player's clear, room silhouette,
 * overlaid echo trajectory trails, and chapter timeline onto a 2D canvas.
 */
export function renderSagaCardToCanvas(canvas, payload) {
  if (!canvas || typeof canvas.getContext !== 'function') return false;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const {
    parsedLevel,
    recordings = [],
    chaptersUsed = recordings.length || 1,
    stars = 1,
    medals = []
  } = payload || {};

  if (!parsedLevel) return false;

  const w = canvas.width || SAGA_CARD_WIDTH;
  const h = canvas.height || SAGA_CARD_HEIGHT;
  const font = FONT_FAMILY || 'monospace';

  // Background deep navy gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, PALETTE.bgDeep);
  grad.addColorStop(1, PALETTE.bgMid);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative grid
  ctx.strokeStyle = 'rgba(45, 226, 230, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < w; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 40; gy < h; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Outer card frame
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Header brand + Level label
  ctx.fillStyle = PALETTE.orange;
  ctx.font = `bold 32px ${font}`;
  ctx.textBaseline = 'top';
  ctx.fillText('ECHO SAGA', 44, 40);

  ctx.fillStyle = PALETTE.white;
  ctx.font = `15px ${font}`;
  const lvlTitle = `LVL ${String(parsedLevel.id).padStart(2, '0')} — ${parsedLevel.name.toUpperCase()}`;
  ctx.fillText(lvlTitle, 44, 86);

  if (parsedLevel.echoPlatforms) {
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `11px ${font}`;
    ctx.fillText('ACT II • HARD-LIGHT VAULT', 44, 112);
  }

  // Right header: Stars + Chapters summary
  ctx.textAlign = 'right';
  const starStr = `${'★'.repeat(stars)}${'☆'.repeat(Math.max(0, 3 - stars))}`;
  ctx.fillStyle = PALETTE.orange;
  ctx.font = `28px ${font}`;
  ctx.fillText(starStr, w - 44, 42);

  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `13px ${font}`;
  ctx.fillText(`${chaptersUsed} CHAPTERS (PAR ${parsedLevel.par})`, w - 44, 84);

  if (Array.isArray(medals) && medals.length > 0) {
    ctx.fillStyle = PALETTE.grassTop;
    ctx.font = `11px ${font}`;
    ctx.fillText(medals.join(' • ').toUpperCase(), w - 44, 108);
  }
  ctx.textAlign = 'left';

  // Mini room silhouette + overlaid echo trajectory trails
  const mapX = 44;
  const mapY = 142;
  const mapW = w - 88;
  const mapH = 340;
  const scaleX = mapW / 1280;
  const scaleY = mapH / 720;

  ctx.fillStyle = '#070b24';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeStyle = 'rgba(45, 226, 230, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(mapX, mapY, mapW, mapH);

  // Solid tiles from raw level rows if available
  const rawLevel = LEVELS.find((l) => l.id === parsedLevel.id);
  const rows = rawLevel?.rows || [];
  ctx.fillStyle = PALETTE.stone;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c] === '#') {
        ctx.fillRect(
          mapX + c * 40 * scaleX,
          mapY + r * 40 * scaleY,
          Math.ceil(40 * scaleX),
          Math.ceil(40 * scaleY)
        );
      } else if (row[c] === '^') {
        ctx.fillStyle = PALETTE.danger;
        ctx.fillRect(
          mapX + (c * 40 + 8) * scaleX,
          mapY + (r * 40 + 24) * scaleY,
          Math.max(2, 24 * scaleX),
          Math.max(2, 16 * scaleY)
        );
        ctx.fillStyle = PALETTE.stone;
      }
    }
  }

  // Exit portal glow circle
  if (parsedLevel.exit) {
    ctx.fillStyle = PALETTE.orange;
    ctx.beginPath();
    ctx.arc(
      mapX + (parsedLevel.exit.x + 20) * scaleX,
      mapY + (parsedLevel.exit.y + 20) * scaleY,
      8,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Trajectory ribbon per recorded chapter
  const halfW = PHYSICS.playerBox.w / 2;
  const halfH = PHYSICS.playerBox.h / 2;
  const pose = { x: 0, y: 0, facing: 1, animState: 0 };

  for (let i = 0; i < recordings.length; i++) {
    const rec = recordings[i];
    if (!rec || rec.length === 0) continue;
    const color = ECHO_COLORS[i % ECHO_COLORS.length];
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let t = 0; t < rec.length; t += 2) {
      rec.poseAt(t, pose);
      const px = mapX + (pose.x + halfW) * scaleX;
      const py = mapY + (pose.y + halfH) * scaleY;
      if (t === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    rec.poseAt(rec.length - 1, pose);
    const endX = mapX + (pose.x + halfW) * scaleX;
    const endY = mapY + (pose.y + halfH) * scaleY;
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // End pose marker dot
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(endX, endY, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bottom chapter timeline bars
  const laneX = 44;
  const laneW = w - 88;
  const laneTop = 502;
  const maxTicks = Math.max(
    1,
    recordings.reduce((m, r) => Math.max(m, r ? r.length : 0), 1)
  );
  const laneCount = Math.max(1, recordings.length);
  const laneH = Math.max(4, Math.min(10, Math.floor(68 / laneCount)));

  for (let i = 0; i < recordings.length; i++) {
    const rec = recordings[i];
    const y = laneTop + i * (laneH + 3);
    const ratio = Math.min(1, (rec ? rec.length : 0) / maxTicks);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(laneX + 42, y, laneW - 42, laneH);
    ctx.fillStyle = ECHO_COLORS[i % ECHO_COLORS.length];
    ctx.fillRect(laneX + 42, y, Math.max(4, Math.round((laneW - 42) * ratio)), laneH);
    ctx.font = `9px ${font}`;
    ctx.fillText(toRoman(i + 1), laneX, y - 1);
  }

  // Footer attribution
  ctx.fillStyle = 'rgba(244, 247, 255, 0.65)';
  ctx.font = `10px ${font}`;
  ctx.fillText('Every attempt becomes a chapter. Every chapter becomes your ally.', 44, h - 38);

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText('Play Echo Saga', w - 44, h - 38);
  ctx.textAlign = 'left';

  return true;
}

export function downloadSagaCard(payload) {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SAGA_CARD_WIDTH;
    canvas.height = SAGA_CARD_HEIGHT;
    const ok = renderSagaCardToCanvas(canvas, payload);
    if (!ok) return false;

    const lvlNum = String(payload?.parsedLevel?.id || 1).padStart(2, '0');
    const filename = `echo-saga-lvl-${lvlNum}.png`;

    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, 'image/png');
      return true;
    }

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}
