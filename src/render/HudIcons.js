export function drawPauseIcon(gfx, cx, cy, colorInt) {
  gfx.fillStyle(colorInt, 1);
  gfx.fillRect(cx - 5, cy - 6, 3.5, 12);
  gfx.fillRect(cx + 1.5, cy - 6, 3.5, 12);
}

export function drawHomeIcon(gfx, cx, cy, colorInt) {
  gfx.fillStyle(colorInt, 1);
  // Roof
  gfx.fillTriangle(cx, cy - 7, cx - 8, cy, cx + 8, cy);
  // House body
  gfx.fillRect(cx - 6, cy, 12, 7);
  // Door cutout effect
  gfx.fillStyle(0x0b1033, 1);
  gfx.fillRect(cx - 2, cy + 2, 4, 5);
}

export function drawFullscreenIcon(gfx, cx, cy, colorInt, isFullscreen = false) {
  gfx.lineStyle(2, colorInt, 1);
  if (!isFullscreen) {
    // Top-left corner outward
    gfx.beginPath();
    gfx.moveTo(cx - 7, cy - 2);
    gfx.lineTo(cx - 7, cy - 7);
    gfx.lineTo(cx - 2, cy - 7);
    // Top-right
    gfx.moveTo(cx + 2, cy - 7);
    gfx.lineTo(cx + 7, cy - 7);
    gfx.lineTo(cx + 7, cy - 2);
    // Bottom-right
    gfx.moveTo(cx + 7, cy + 2);
    gfx.lineTo(cx + 7, cy + 7);
    gfx.lineTo(cx + 2, cy + 7);
    // Bottom-left
    gfx.moveTo(cx - 2, cy + 7);
    gfx.lineTo(cx - 7, cy + 7);
    gfx.lineTo(cx - 7, cy + 2);
    gfx.strokePath();
  } else {
    // Four corners pointing inward (exit fullscreen)
    gfx.beginPath();
    gfx.moveTo(cx - 7, cy - 2);
    gfx.lineTo(cx - 2, cy - 2);
    gfx.lineTo(cx - 2, cy - 7);

    gfx.moveTo(cx + 2, cy - 7);
    gfx.lineTo(cx + 2, cy - 2);
    gfx.lineTo(cx + 7, cy - 2);

    gfx.moveTo(cx + 7, cy + 2);
    gfx.lineTo(cx + 2, cy + 2);
    gfx.lineTo(cx + 2, cy + 7);

    gfx.moveTo(cx - 2, cy + 7);
    gfx.lineTo(cx - 2, cy + 2);
    gfx.lineTo(cx - 7, cy + 2);
    gfx.strokePath();
  }
}
