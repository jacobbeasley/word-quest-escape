/**
 * Hybrid 8-Bit Sprite & Tile Renderer.
 * Uses Nano Banana transparent PNG sprites for Erica, Shelby, Rosie, William
 * and all 7 World Boss/Mascot monsters, with crisp 8-bit procedural pixel art
 * for regular patrolling monsters and themed tiles!
 */

const imageCache = new Map();

export function assetUrl(url) {
  const v = typeof window !== "undefined" && window.__ASSET_VERSION__;
  if (!v || !url || url.includes("?")) return url;
  return `${url}?v=${v}`;
}

export function loadSpriteImage(url) {
  if (!url || typeof Image === "undefined") return null;
  if (imageCache.has(url)) return imageCache.get(url);
  const img = new Image();
  img.decoding = "async";
  img.src = assetUrl(url);
  imageCache.set(url, img);
  return img;
}

export function preloadSprites(urls) {
  for (const u of urls) loadSpriteImage(u);
}

const DIR_ROW = { down: 0, up: 1, left: 2, right: 3 };
const STRIDE_SEQ = [0, 1, 2, 1];

/**
 * Draws a hero sprite onto a Canvas 2D context using its true 3x4 directional
 * running sprite sheet (Down, Up, Left, Right × 3 frames), with crisp fallback.
 */
export function drawHeroSprite(ctx, hero, cx, bottomY, size, opts = {}) {
  const { mode = "idle", time = 0, facing = 1, dir = null } = opts;
  const resolvedDir = dir || (facing < 0 ? "left" : "right");
  const sheetImg = hero.sheet ? loadSpriteImage(hero.sheet) : null;
  const singleImg = loadSpriteImage(hero.sprite);

  const hasSheet = Boolean(sheetImg && sheetImg.complete && sheetImg.naturalWidth >= 192 && sheetImg.naturalHeight >= 256);

  let row = DIR_ROW[resolvedDir] ?? 3;
  let col = 1;
  let bobY = 0;

  if (mode === "run") {
    const idx = Math.floor(time * 11) % STRIDE_SEQ.length;
    col = STRIDE_SEQ[idx];
    bobY = col === 1 ? -1 : -3;
  } else if (mode === "walk") {
    const idx = Math.floor(time * 7.5) % STRIDE_SEQ.length;
    col = STRIDE_SEQ[idx];
    bobY = col === 1 ? 0 : -2;
  } else if (mode === "cheer") {
    row = 0; // face viewer when cheering!
    col = Math.floor(time * 7) % 2 === 0 ? 0 : 2;
    bobY = -Math.abs(Math.sin(time * 10)) * (size * 0.2);
  } else {
    col = 1;
    bobY = Math.sin(time * 3.5) * (size * 0.02);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Ground shadow
  ctx.fillStyle = "rgba(27, 42, 74, 0.22)";
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - 2, size * 0.34, size * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(cx, bottomY + bobY);

  if (hasSheet) {
    const fw = sheetImg.naturalWidth / 3;
    const fh = sheetImg.naturalHeight / 4;
    ctx.drawImage(sheetImg, col * fw, row * fh, fw, fh, -size / 2, -size, size, size);
  } else if (singleImg && singleImg.complete && singleImg.naturalWidth > 0) {
    const flip = resolvedDir === "left" ? -1 : 1;
    ctx.scale(flip, 1);
    ctx.drawImage(singleImg, -size / 2, -size, size, size);
  } else {
    drawFallbackHero(ctx, hero, size);
  }
  ctx.restore();
}

function drawFallbackHero(ctx, hero, size) {
  const u = size / 16;
  const r = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round((x - 8) * u), Math.round((y - 16) * u), Math.ceil(w * u), Math.ceil(h * u));
  };
  r(4, 2, 8, 4, hero.hair);
  r(5, 5, 6, 4, hero.skin);
  r(6, 6, 1, 1, "#1b2a4a");
  r(9, 6, 1, 1, "#1b2a4a");
  r(4, 9, 8, 4, hero.outfit);
  r(5, 13, 2, 3, hero.shoe);
  r(9, 13, 2, 3, hero.shoe);
}

/**
 * Draws a cute 8-bit monster sprite (Nano Banana PNG if assigned, otherwise bespoke 8-bit pixel monster).
 */
export function drawMonsterSprite(ctx, monster, cx, bottomY, size, opts = {}) {
  const { time = 0, facing = 1, chasing = false, defeated = false } = opts;
  const img = monster.sprite ? loadSpriteImage(monster.sprite) : null;

  const speed = chasing ? 13 : 5;
  const bobY = defeated ? 2 : -Math.abs(Math.sin(time * speed)) * (size * (chasing ? 0.13 : 0.08));
  const tilt = defeated ? -0.18 : Math.sin(time * speed) * (chasing ? 0.09 : 0.04);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "rgba(27, 42, 74, 0.24)";
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - 2, size * 0.36, size * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(cx, bottomY + bobY);
  ctx.rotate(tilt);
  ctx.scale(facing >= 0 ? 1 : -1, defeated ? 0.85 : 1);

  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, -size / 2, -size, size, size);
  } else {
    drawProceduralMonster(ctx, monster, size, time);
  }
  ctx.restore();
}

function drawProceduralMonster(ctx, monster, size, time) {
  const u = size / 16;
  const r = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round((x - 8) * u), Math.round((y - 16) * u), Math.ceil(w * u), Math.ceil(h * u));
  };
  const body = monster.color || "#7ae582";
  const acc = monster.accent || "#ffd43b";
  const blink = Math.floor(time * 2.5) % 7 === 0;

  // Outline silhouette
  r(3, 3, 10, 10, "#1b2a4a");
  r(2, 5, 12, 7, "#1b2a4a");
  // Cute ears / horns / crown
  if (monster.isBoss) {
    r(4, 1, 2, 2, "#ffd94a");
    r(7, 0, 2, 3, "#ffd94a");
    r(10, 1, 2, 2, "#ffd94a");
  } else {
    r(3, 2, 3, 2, acc);
    r(10, 2, 3, 2, acc);
  }
  // Chubby body fill
  r(4, 4, 8, 8, body);
  r(3, 6, 10, 5, body);
  // Belly patch
  r(5, 8, 6, 3, acc);
  // Cute eyes
  if (!blink) {
    r(5, 5, 2, 2, "#ffffff");
    r(9, 5, 2, 2, "#ffffff");
    r(6, 5, 1, 2, "#1b2a4a");
    r(10, 5, 1, 2, "#1b2a4a");
  } else {
    r(5, 6, 2, 1, "#1b2a4a");
    r(9, 6, 2, 1, "#1b2a4a");
  }
  // Rosy cheeks & happy silly mouth
  r(4, 7, 1, 1, "#ff8fab");
  r(11, 7, 1, 1, "#ff8fab");
  r(7, 7, 2, 1, "#1b2a4a");
  // Little stubby feet
  const step = Math.sin(time * 12) > 0 ? 1 : 0;
  r(4, 13 + step, 3, 2, "#1b2a4a");
  r(9, 14 - step, 3, 2, "#1b2a4a");
}

/**
 * Draws a crisp 8-bit themed maze tile using the level's bespoke 2x2 PNG tileset
 * ([0,0] floor, [1,0] wall, [0,1] prop wall, [1,1] exit door), with procedural fallback.
 */
export function drawMazeTile(ctx, tileType, px, py, tileSize, palette, x, y, propKind = -1, time = 0, tilesetUrl = null) {
  const s = tileSize;
  const tsImg = tilesetUrl ? loadSpriteImage(tilesetUrl) : null;
  if (tsImg && tsImg.complete && tsImg.naturalWidth >= 64 && tsImg.naturalHeight >= 64) {
    const tw = tsImg.naturalWidth / 2;
    const th = tsImg.naturalHeight / 2;
    ctx.imageSmoothingEnabled = false;
    if (tileType === 1) {
      // Wall or decorative prop wall
      const sx = propKind >= 0 ? 0 : tw;
      const sy = propKind >= 0 ? th : 0;
      ctx.drawImage(tsImg, sx, sy, tw, th, px, py, s, s);
      return;
    }
    if (tileType === 2) {
      // Themed Exit Door with subtle golden glow pulse
      ctx.drawImage(tsImg, tw, th, tw, th, px, py, s, s);
      const pulse = 0.22 + Math.sin(time * 5) * 0.14;
      ctx.fillStyle = `rgba(255, 217, 74, ${pulse.toFixed(2)})`;
      ctx.fillRect(px, py, s, s);
      ctx.fillStyle = "#1b2a4a";
      ctx.fillRect(px + 6, py + s - 13, s - 12, 11);
      ctx.fillStyle = "#ffd94a";
      ctx.font = `bold ${Math.max(8, Math.floor(s * 0.2))}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("EXIT", px + s / 2, py + s - 7);
      return;
    }
    // Walkable floor
    ctx.drawImage(tsImg, 0, 0, tw, th, px, py, s, s);
    if ((x + y) % 2 === 1) {
      ctx.fillStyle = "rgba(0,0,0,0.03)";
      ctx.fillRect(px, py, s, s);
    }
    return;
  }

  if (tileType === 1) {
    // Wall block (3D-ish top-down 8-bit RPG tile)
    const isAlt = (x + y) % 2 === 0;
    ctx.fillStyle = isAlt ? palette.wall : palette.wallAlt;
    ctx.fillRect(px, py, s, s);
    // Top bevel
    ctx.fillStyle = palette.wallTop;
    ctx.fillRect(px + 2, py + 2, s - 4, Math.max(4, Math.floor(s * 0.25)));
    // Crisp dark pixel border
    ctx.strokeStyle = palette.wallStroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
    // Optional cute decorative prop motif embedded in wall
    if (propKind >= 0) {
      ctx.fillStyle = propKind === 0 ? palette.propPrimary : palette.propSecondary;
      ctx.fillRect(px + Math.floor(s * 0.3), py + Math.floor(s * 0.42), Math.floor(s * 0.4), Math.floor(s * 0.36));
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(px + Math.floor(s * 0.38), py + Math.floor(s * 0.5), Math.floor(s * 0.14), Math.floor(s * 0.14));
    }
    return;
  }

  // Walkable floor
  ctx.fillStyle = (x + y) % 2 === 0 ? palette.floor : palette.floorAlt;
  ctx.fillRect(px, py, s, s);
  ctx.fillStyle = "rgba(0,0,0,0.035)";
  ctx.fillRect(px, py + s - 2, s, 2);

  if (tileType === 2) {
    // Glowing RPG Exit Door!
    const pulse = 0.65 + Math.sin(time * 5) * 0.35;
    ctx.fillStyle = `rgba(255, 217, 74, ${0.3 * pulse})`;
    ctx.fillRect(px, py, s, s);
    const pad = Math.floor(s * 0.12);
    ctx.fillStyle = "#7c4d25";
    ctx.fillRect(px + pad, py + pad, s - pad * 2, s - pad * 2);
    ctx.fillStyle = "#ffd94a";
    ctx.fillRect(px + pad + 3, py + pad + 3, s - (pad + 3) * 2, s - (pad + 3) * 2);
    ctx.fillStyle = "#1b2a4a";
    ctx.font = `bold ${Math.max(9, Math.floor(s * 0.24))}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("EXIT", px + s / 2, py + s / 2 + 1);
  }
}

export function drawStarIcon(ctx, cx, cy, r, color = "#ffd94a") {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = "#8c5a14";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
