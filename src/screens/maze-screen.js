import { LEVELS, getLevel } from "../data/word-levels.js";
import { getHero } from "../data/heroes.js";
import { gameAudio } from "../audio.js";
import { gameTts } from "../tts.js";
import { drawHeroSprite, drawMonsterSprite, drawMazeTile, drawStarIcon } from "../sprites.js";
import { findPath, isWalkable } from "../maze-gen.js";
import { updateProfile, getOrHydrateMaze, MAX_HEARTS } from "../storage.js";
import { launchConfettiShower } from "../effects.js";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function computeLevelStars(cleared, total) {
  if (cleared >= total) return 3;
  if (cleared >= Math.ceil(total * 0.5)) return 2;
  return 1;
}

export function renderMazeScreen(rootEl, ctx, levelId) {
  const profile = ctx.getActiveProfile();
  if (!profile) { ctx.goHome(); return () => {}; }
  const level = getLevel(levelId || profile.activeSession?.levelId || LEVELS[0].id);
  const levelState = profile.levels[level.id];
  const maze = getOrHydrateMaze(profile, level.id);
  const hero = getHero(profile.heroId);

  gameAudio.playBgm(level.bgm);

  const player = {
    x: levelState.playerTile?.x ?? maze.start.x,
    y: levelState.playerTile?.y ?? maze.start.y,
    facing: 1,
    dir: "down",
    moving: false
  };
  let lastSavedTile = `${Math.round(player.x)},${Math.round(player.y)}`;
  const clearedSet = new Set(levelState.clearedMonsterIds || []);
  const exploredSet = new Set(levelState.exploredTiles || [`${maze.start.x},${maze.start.y}`]);

  const activeMonsters = maze.monsters
    .filter((m) => !clearedSet.has(m.uid))
    .map((m) => {
      const template = m.isBoss ? level.boss : level.monsters.find((t) => t.id === m.templateId) || level.monsters[0];
      return {
        ...m,
        template,
        fx: m.x,
        fy: m.y,
        targetX: m.x,
        targetY: m.y,
        nextPatrolAt: performance.now() + 1000 + Math.random() * 1400,
        facing: 1
      };
    });

  const propMap = new Map((maze.props || []).map((p) => [`${p.x},${p.y}`, p.kind]));

  const keys = new Set();
  const tappedKeys = new Set();
  let clickPath = [];
  let targetRing = null;
  let pointerDown = false;
  let pointerDragging = false;
  let dragOrigin = null;
  let dragVec = { x: 0, y: 0 };
  let dpadVec = { x: 0, y: 0 };
  let pausedForModal = false;
  let rafId = null;
  let lastTs = performance.now();

  const TILE = 44;
  let camera = { x: player.x * TILE, y: player.y * TILE };

  function revealAround(tx, ty) {
    const r = 4;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r + 1) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (nx >= 0 && ny >= 0 && nx < maze.w && ny < maze.h) exploredSet.add(`${nx},${ny}`);
        }
      }
    }
  }
  revealAround(Math.round(player.x), Math.round(player.y));

  function persistPosition() {
    const tx = Math.round(player.x);
    const ty = Math.round(player.y);
    updateProfile(profile.id, (p) => {
      const lv = p.levels[level.id];
      lv.playerTile = { x: tx, y: ty };
      lv.exploredTiles = Array.from(exploredSet);
      p.activeSession = { levelId: level.id, playerTile: { x: tx, y: ty } };
    });
    ctx.refreshState();
  }

  function buildMarkup() {
    const state = ctx.getState();
    const prof = ctx.getActiveProfile();
    const heartsStr = "❤️".repeat(Math.max(0, prof.hearts ?? MAX_HEARTS)) || "💔";
    const cleared = clearedSet.size;
    const totalM = maze.monsters.length;
    const sfxLabel = state.settings.sfxMuted ? "🔇" : "🔊";
    const bgmLabel = state.settings.bgmEnabled ? "🎵ON" : "🎵OFF";
    const voiceLabel = state.settings.voiceEnabled !== false ? "🗣️ON" : "🗣️OFF";
    const isTouch = typeof window !== "undefined" && (window.innerWidth <= 840 || "ontouchstart" in window);
    const showDpad = state.settings.showDpad === "on" || (state.settings.showDpad === "auto" && isTouch);

    rootEl.innerHTML = `
      <div class="hud-bar">
        <div class="hud-group">
          <button type="button" class="btn btn-sm" id="btnSaveMenu">💾 Menu</button>
          <button type="button" class="btn btn-sm" id="btnOpenMap">🗺 Map</button>
          <span class="hud-title">LV.${level.number} ${esc(level.name.toUpperCase())}</span>
        </div>
        <div class="hud-group">
          <span class="hud-pill">👾 ${cleared}/${totalM}</span>
          <span class="hud-pill hud-hearts-pill">${heartsStr}</span>
          <span class="hud-pill hud-star-pill" id="hudStarCounter">★ ${prof.totalStars}</span>
          <button type="button" class="btn btn-icon" id="btnMazeVoice">${voiceLabel}</button>
          <button type="button" class="btn btn-icon" id="btnMazeSfx">${sfxLabel}</button>
          <button type="button" class="btn btn-icon" id="btnMazeBgm">${bgmLabel}</button>
        </div>
      </div>

      <div class="maze-stage" id="mazeStage">
        <canvas id="mazeCanvas" class="maze-canvas"></canvas>
        <div class="dpad${showDpad ? "" : " is-hidden"}" id="touchDpad" aria-label="Directional Pad">
          <div></div>
          <button type="button" class="dpad-btn" data-dir="0,-1" aria-label="Up">▲</button>
          <div></div>
          <button type="button" class="dpad-btn" data-dir="-1,0" aria-label="Left">◀</button>
          <div style="border-radius:8px;background:rgba(27,42,74,0.2);"></div>
          <button type="button" class="dpad-btn" data-dir="1,0" aria-label="Right">▶</button>
          <div></div>
          <button type="button" class="dpad-btn" data-dir="0,1" aria-label="Down">▼</button>
          <div></div>
        </div>
      </div>

      <div class="pixel-panel-soft maze-footer">
        <span>Move: <strong>Tap, Drag, or Arrows</strong> · Reach the glowing <strong>EXIT</strong>!</span>
        <span style="display:flex;gap:8px;align-items:center;">
          <button type="button" class="btn btn-sm" id="btnToggleDpad">🎮 D-Pad</button>
          <span>Auto-saved ✓</span>
        </span>
      </div>
    `;
  }

  buildMarkup();

  const stageEl = rootEl.querySelector("#mazeStage");
  const canvas = rootEl.querySelector("#mazeCanvas");
  const gctx = canvas.getContext("2d");

  function resizeCanvas() {
    const rect = stageEl.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(320, Math.floor(rect.width * dpr));
    canvas.height = Math.max(260, Math.floor(rect.height * dpr));
    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  const resizeObs = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resizeCanvas) : null;
  if (resizeObs) resizeObs.observe(stageEl);

  rootEl.querySelector("#btnSaveMenu")?.addEventListener("click", () => { persistPosition(); gameAudio.playSave(); ctx.goHome(); });
  rootEl.querySelector("#btnOpenMap")?.addEventListener("click", () => { persistPosition(); gameAudio.playClick(); ctx.goWorldMap(); });
  rootEl.querySelector("#btnMazeVoice")?.addEventListener("click", (e) => {
    const st = ctx.toggleVoice();
    e.currentTarget.textContent = st.settings.voiceEnabled !== false ? "🗣️ON" : "🗣️OFF";
  });
  rootEl.querySelector("#btnMazeSfx")?.addEventListener("click", (e) => {
    const st = ctx.toggleSfx();
    e.currentTarget.textContent = st.settings.sfxMuted ? "🔇" : "🔊";
  });
  rootEl.querySelector("#btnMazeBgm")?.addEventListener("click", (e) => {
    const st = ctx.toggleBgm(level.bgm);
    e.currentTarget.textContent = st.settings.bgmEnabled ? "🎵ON" : "🎵OFF";
  });
  rootEl.querySelector("#btnToggleDpad")?.addEventListener("click", () => {
    gameAudio.playClick();
    rootEl.querySelector("#touchDpad")?.classList.toggle("is-hidden");
  });

  rootEl.querySelectorAll(".dpad-btn").forEach((btn) => {
    const [dx, dy] = btn.dataset.dir.split(",").map(Number);
    const start = (e) => { e.preventDefault(); clickPath = []; targetRing = null; dpadVec = { x: dx, y: dy }; };
    const end = () => { dpadVec = { x: 0, y: 0 }; };
    btn.addEventListener("pointerdown", start);
    btn.addEventListener("pointerup", end);
    btn.addEventListener("pointerleave", end);
    btn.addEventListener("pointercancel", end);
  });

  function onKeyDown(e) {
    if (pausedForModal) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", "W", "A", "S", "D"].includes(e.key)) {
      e.preventDefault();
      const k = e.key.toLowerCase();
      keys.add(k);
      tappedKeys.add(k);
      clickPath = [];
      targetRing = null;
    }
  }
  function onKeyUp(e) { keys.delete(e.key.toLowerCase()); }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  function getCanvasLocal(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function onPointerDown(e) {
    if (pausedForModal || e.target.closest(".dpad")) return;
    pointerDown = true;
    pointerDragging = false;
    dragOrigin = getCanvasLocal(e);
    dragVec = { x: 0, y: 0 };
    canvas.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e) {
    if (!pointerDown || pausedForModal) return;
    const pos = getCanvasLocal(e);
    const dx = pos.x - dragOrigin.x;
    const dy = pos.y - dragOrigin.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 16) {
      pointerDragging = true;
      clickPath = [];
      targetRing = null;
      dragVec = { x: dx / dist, y: dy / dist };
    }
  }
  function onPointerUp(e) {
    if (!pointerDown) return;
    const wasDrag = pointerDragging;
    pointerDown = false;
    pointerDragging = false;
    dragVec = { x: 0, y: 0 };
    if (!wasDrag && !pausedForModal) {
      const pos = getCanvasLocal(e);
      const rect = canvas.getBoundingClientRect();
      const gx = Math.floor((pos.x + camera.x - rect.width / 2) / TILE);
      const gy = Math.floor((pos.y + camera.y - rect.height / 2) / TILE);
      const path = findPath(maze.grid, maze.w, maze.h, Math.round(player.x), Math.round(player.y), gx, gy);
      if (path && path.length > 0) {
        gameAudio.playClick();
        clickPath = path;
        targetRing = { x: gx, y: gy, at: performance.now() };
      } else {
        gameAudio.playBump();
      }
    }
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);

  function canOccupy(nx, ny) {
    const pad = 0.28;
    return [
      [nx - pad, ny - pad],
      [nx + pad, ny - pad],
      [nx - pad, ny + pad],
      [nx + pad, ny + pad]
    ].every(([cx, cy]) => isWalkable(maze.grid, maze.w, maze.h, Math.round(cx), Math.round(cy)));
  }

  function triggerMonsterEncounter(monsterObj) {
    pausedForModal = true;
    keys.clear();
    clickPath = [];
    targetRing = null;
    persistPosition();
    gameAudio.playAlert();

    const tpl = monsterObj.template;
    const quip = tpl.quips[Math.floor(Math.random() * tpl.quips.length)];
    gameTts.speak(quip);

    const modalRoot = document.getElementById("modalRoot");
    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="dialogue-box">
            <canvas id="dlgPortrait" class="dialogue-portrait" width="88" height="88"></canvas>
            <div style="flex:1;">
              <div class="dialogue-speaker">
                ${monsterObj.isBoss ? "👑 BOSS: " : "👾 "}${esc(monsterObj.name)}
              </div>
              <div class="dialogue-text" id="dlgText">"${esc(quip)}"</div>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-primary" id="btnRunAway" style="font-size:15px;">
              🏃 RUN AWAY!
            </button>
          </div>
        </div>
      </div>
    `;

    const pCanvas = modalRoot.querySelector("#dlgPortrait");
    const pCtx = pCanvas.getContext("2d");
    let portraitRaf = null;
    const animatePortrait = (ts) => {
      pCtx.clearRect(0, 0, 88, 88);
      drawMonsterSprite(pCtx, tpl, 44, 78, 66, { time: ts / 1000, chasing: true });
      portraitRaf = requestAnimationFrame(animatePortrait);
    };
    portraitRaf = requestAnimationFrame(animatePortrait);

    const launchChase = () => {
      if (portraitRaf) cancelAnimationFrame(portraitRaf);
      window.removeEventListener("keydown", onDlgKey);
      modalRoot.innerHTML = "";
      gameAudio.playClick();
      ctx.goChase(level.id, monsterObj, quip);
    };
    const onDlgKey = (e) => {
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); launchChase(); }
    };
    window.addEventListener("keydown", onDlgKey);
    modalRoot.querySelector("#btnRunAway").addEventListener("click", launchChase);
  }

  function triggerLevelExit() {
    pausedForModal = true;
    keys.clear();
    clickPath = [];
    gameAudio.playLevelComplete();
    launchConfettiShower(48);

    const clearedCount = clearedSet.size;
    const totalM = maze.monsters.length;
    const bonusStars = computeLevelStars(clearedCount, totalM);
    const isFinalLevel = level.index === LEVELS.length - 1;
    const nextLvl = LEVELS[level.index + 1] || null;

    let updatedProfile = null;
    updateProfile(profile.id, (p) => {
      const lv = p.levels[level.id];
      lv.completed = true;
      lv.levelStars = Math.max(lv.levelStars || 0, bonusStars);
      if (nextLvl && p.levels[nextLvl.id]) {
        p.levels[nextLvl.id].unlocked = true;
        p.activeSession = { levelId: nextLvl.id, playerTile: { ...p.levels[nextLvl.id].maze.start } };
      } else if (isFinalLevel) {
        p.questFinished = true;
      }
      p.hearts = Math.min(MAX_HEARTS, (p.hearts ?? MAX_HEARTS) + 1);
      updatedProfile = p;
    });
    ctx.refreshState();

    if (isFinalLevel) {
      ctx.goCutscene(level);
      return;
    }

    gameTts.speak(`Hooray! You escaped ${level.name}! Ready for ${nextLvl.name}?`);
    const modalRoot = document.getElementById("modalRoot");
    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center;">
          <h2 style="font-family:var(--font-mono);margin:0 0 6px;">🎉 ${esc(level.name.toUpperCase())} ESCAPED! 🎉</h2>
          <div class="big-stars-row">
            <span class="big-star" id="bs1">★</span>
            <span class="big-star" id="bs2">★</span>
            <span class="big-star" id="bs3">★</span>
          </div>
          <p style="font-size:13.5px;color:var(--ink-muted);margin:6px 0 12px;">
            Monsters Outrun: <strong>${clearedCount}/${totalM}</strong> · Total Stars: <strong>★ ${updatedProfile.totalStars}</strong>
          </p>
          <div class="modal-actions" style="justify-content:center;">
            <button type="button" class="btn" id="btnGoMapAfter">🗺 World Map</button>
            <button type="button" class="btn btn-primary" id="btnGoNextWorld" style="font-size:14px;">
              ▶ NEXT: LV.${nextLvl.number} ${esc(nextLvl.name.toUpperCase())}
            </button>
          </div>
        </div>
      </div>
    `;

    for (let i = 1; i <= bonusStars; i++) {
      setTimeout(() => {
        modalRoot.querySelector(`#bs${i}`)?.classList.add("is-lit");
        gameAudio.playStarDing(i);
      }, i * 260);
    }

    modalRoot.querySelector("#btnGoMapAfter")?.addEventListener("click", () => { modalRoot.innerHTML = ""; ctx.goWorldMap(); });
    modalRoot.querySelector("#btnGoNextWorld")?.addEventListener("click", () => { modalRoot.innerHTML = ""; ctx.goMaze(nextLvl.id); });
  }

  function step(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const t = now / 1000;

    if (!pausedForModal) {
      let vx = 0, vy = 0;
      const isDown = (k) => keys.has(k) || tappedKeys.has(k);
      if (isDown("arrowleft") || isDown("a")) vx -= 1;
      if (isDown("arrowright") || isDown("d")) vx += 1;
      if (isDown("arrowup") || isDown("w")) vy -= 1;
      if (isDown("arrowdown") || isDown("s")) vy += 1;
      tappedKeys.clear();

      if (vx === 0 && vy === 0 && (dpadVec.x !== 0 || dpadVec.y !== 0)) { vx = dpadVec.x; vy = dpadVec.y; }
      if (vx === 0 && vy === 0 && pointerDragging) { vx = dragVec.x; vy = dragVec.y; }
      if (vx === 0 && vy === 0 && clickPath.length > 0) {
        const nextTile = clickPath[0];
        const dx = nextTile.x - player.x;
        const dy = nextTile.y - player.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.1) {
          player.x = nextTile.x;
          player.y = nextTile.y;
          clickPath.shift();
          if (clickPath.length === 0) targetRing = null;
        } else {
          vx = dx / d;
          vy = dy / d;
        }
      }

      const len = Math.hypot(vx, vy);
      player.moving = len > 0.05;
      if (player.moving) {
        vx /= len;
        vy /= len;
        if (Math.abs(vx) >= Math.abs(vy)) {
          player.dir = vx >= 0 ? "right" : "left";
          player.facing = vx >= 0 ? 1 : -1;
        } else {
          player.dir = vy >= 0 ? "down" : "up";
        }
        const speed = 5.4;
        const nx = player.x + vx * speed * dt;
        const ny = player.y + vy * speed * dt;
        if (canOccupy(nx, player.y)) player.x = nx;
        if (canOccupy(player.x, ny)) player.y = ny;
        gameAudio.playStep();
        const curKey = `${Math.round(player.x)},${Math.round(player.y)}`;
        if (curKey !== lastSavedTile) {
          lastSavedTile = curKey;
          revealAround(Math.round(player.x), Math.round(player.y));
          persistPosition();
        }
      }

      for (const m of activeMonsters) {
        if (!m.isBoss && now > m.nextPatrolAt) {
          m.nextPatrolAt = now + 1300 + Math.random() * 1400;
          const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)];
          const tx = Math.round(m.fx) + dx;
          const ty = Math.round(m.fy) + dy;
          if (Math.abs(tx - m.homeX) + Math.abs(ty - m.homeY) <= 2 && isWalkable(maze.grid, maze.w, maze.h, tx, ty) && maze.grid[ty * maze.w + tx] !== 2) {
            m.targetX = tx;
            m.targetY = ty;
            if (dx !== 0) m.facing = dx > 0 ? 1 : -1;
          }
        }
        m.fx += (m.targetX - m.fx) * Math.min(1, dt * 4);
        m.fy += (m.targetY - m.fy) * Math.min(1, dt * 4);
        if (Math.hypot(m.fx - player.x, m.fy - player.y) < 0.78) {
          triggerMonsterEncounter(m);
          break;
        }
      }

      if (!pausedForModal && Math.hypot(player.x - maze.exit.x, player.y - maze.exit.y) < 0.58) {
        triggerLevelExit();
      }
    }

    const viewW = canvas.getBoundingClientRect().width;
    const viewH = canvas.getBoundingClientRect().height;
    camera.x += ((player.x + 0.5) * TILE - camera.x) * Math.min(1, dt * 9);
    camera.y += ((player.y + 0.5) * TILE - camera.y) * Math.min(1, dt * 9);

    const worldW = maze.w * TILE;
    const worldH = maze.h * TILE;
    camera.x = worldW > viewW ? Math.max(viewW / 2, Math.min(worldW - viewW / 2, camera.x)) : worldW / 2;
    camera.y = worldH > viewH ? Math.max(viewH / 2, Math.min(worldH - viewH / 2, camera.y)) : worldH / 2;

    renderMazeCanvas(viewW, viewH, t);
    rafId = requestAnimationFrame(step);
  }

  function renderMazeCanvas(viewW, viewH, t) {
    gctx.fillStyle = level.palette.wallStroke;
    gctx.fillRect(0, 0, viewW, viewH);
    const ox = Math.round(viewW / 2 - camera.x);
    const oy = Math.round(viewH / 2 - camera.y);

    const minX = Math.max(0, Math.floor((camera.x - viewW / 2) / TILE) - 1);
    const maxX = Math.min(maze.w - 1, Math.ceil((camera.x + viewW / 2) / TILE) + 1);
    const minY = Math.max(0, Math.floor((camera.y - viewH / 2) / TILE) - 1);
    const maxY = Math.min(maze.h - 1, Math.ceil((camera.y + viewH / 2) / TILE) + 1);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const propKind = propMap.has(`${x},${y}`) ? propMap.get(`${x},${y}`) : -1;
        drawMazeTile(gctx, maze.grid[y * maze.w + x], ox + x * TILE, oy + y * TILE, TILE, level.palette, x, y, propKind, t, level.tileset);
      }
    }

    if (clickPath.length > 0) {
      gctx.fillStyle = "rgba(37, 99, 235, 0.55)";
      for (const pt of clickPath) {
        gctx.beginPath();
        gctx.arc(ox + (pt.x + 0.5) * TILE, oy + (pt.y + 0.5) * TILE, 4, 0, Math.PI * 2);
        gctx.fill();
      }
    }
    if (targetRing) {
      const pulse = 1 + Math.sin(t * 9) * 0.16;
      gctx.strokeStyle = "#2563eb";
      gctx.lineWidth = 3;
      gctx.beginPath();
      gctx.arc(ox + (targetRing.x + 0.5) * TILE, oy + (targetRing.y + 0.5) * TILE, 14 * pulse, 0, Math.PI * 2);
      gctx.stroke();
    }

    for (const m of activeMonsters) {
      const mx = ox + (m.fx + 0.5) * TILE;
      const my = oy + (m.fy + 0.85) * TILE;
      drawMonsterSprite(gctx, m.template, mx, my, m.isBoss ? TILE * 1.15 : TILE * 0.95, { time: t, facing: m.facing });
      if (Math.hypot(m.fx - player.x, m.fy - player.y) < 3.2 || m.isBoss) {
        const bx = mx, by = my - TILE * 1.05;
        gctx.fillStyle = m.isBoss ? "#ffd94a" : "#ffffff";
        gctx.strokeStyle = "#1b2a4a";
        gctx.lineWidth = 2;
        gctx.fillRect(bx - 10, by - 14, 20, 16);
        gctx.strokeRect(bx - 10, by - 14, 20, 16);
        gctx.fillStyle = m.isBoss ? "#9b1c1c" : "#e55365";
        gctx.font = "bold 12px ui-monospace, monospace";
        gctx.textAlign = "center";
        gctx.textBaseline = "middle";
        gctx.fillText(m.isBoss ? "★" : "!", bx, by - 5);
      }
    }

    drawHeroSprite(gctx, hero, ox + (player.x + 0.5) * TILE, oy + (player.y + 0.86) * TILE, TILE * 1.05, {
      mode: player.moving ? "run" : "idle",
      time: t,
      facing: player.facing,
      dir: player.dir
    });

    const scale = viewW < 520 ? 3.5 : 4.5;
    const mw = Math.round(maze.w * scale);
    const mh = Math.round(maze.h * scale);
    const mx = viewW - mw - 12;
    const my = 12;
    gctx.save();
    gctx.fillStyle = "rgba(27, 42, 74, 0.86)";
    gctx.fillRect(mx - 4, my - 4, mw + 8, mh + 8);
    gctx.strokeStyle = "#fffdf7";
    gctx.lineWidth = 2;
    gctx.strokeRect(mx - 4, my - 4, mw + 8, mh + 8);
    for (let y = 0; y < maze.h; y++) {
      for (let x = 0; x < maze.w; x++) {
        if (!exploredSet.has(`${x},${y}`)) continue;
        const tile = maze.grid[y * maze.w + x];
        gctx.fillStyle = tile === 1 ? "#4b5d82" : tile === 2 ? "#ffd94a" : "#fffdf7";
        gctx.fillRect(mx + x * scale, my + y * scale, Math.ceil(scale), Math.ceil(scale));
      }
    }
    for (const m of activeMonsters) {
      if (exploredSet.has(`${Math.round(m.fx)},${Math.round(m.fy)}`)) {
        gctx.fillStyle = m.isBoss ? "#f59e0b" : "#ef4444";
        gctx.fillRect(mx + m.fx * scale - 1, my + m.fy * scale - 1, scale + 2, scale + 2);
      }
    }
    if (exploredSet.has(`${maze.exit.x},${maze.exit.y}`)) {
      drawStarIcon(gctx, mx + (maze.exit.x + 0.5) * scale, my + (maze.exit.y + 0.5) * scale, 4.5);
    }
    gctx.fillStyle = "#3b82f6";
    gctx.fillRect(mx + player.x * scale - 1, my + player.y * scale - 1, scale + 2, scale + 2);
    gctx.restore();
  }

  rafId = requestAnimationFrame(step);

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (resizeObs) resizeObs.disconnect();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerUp);
    persistPosition();
  };
}
