import { LEVELS, getLevel } from "../data/word-levels.js";
import { getHero } from "../data/heroes.js";
import { gameAudio } from "../audio.js";
import { assetUrl } from "../sprites.js";
import { MAX_HEARTS, getOrHydrateMaze } from "../storage.js";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderWorldMapScreen(rootEl, ctx) {
  const profile = ctx.getActiveProfile();
  if (!profile) { ctx.goHome(); return () => {}; }
  let selectedId = profile.activeSession?.levelId || LEVELS[0].id;
  gameAudio.playBgm("./assets/music/menu.mp3");

  function render() {
    const state = ctx.getState();
    const prof = ctx.getActiveProfile();
    if (!prof) return ctx.goHome();
    const hero = getHero(prof.heroId);
    const heartsStr = "❤️".repeat(Math.max(0, prof.hearts ?? MAX_HEARTS)) || "💔";
    const sfxLabel = state.settings.sfxMuted ? "🔇" : "🔊";
    const bgmLabel = state.settings.bgmEnabled ? "🎵ON" : "🎵OFF";
    const voiceLabel = state.settings.voiceEnabled !== false ? "🗣️ON" : "🗣️OFF";

    const selLvl = getLevel(selectedId);
    const selData = prof.levels[selLvl.id];
    const selMaze = getOrHydrateMaze(prof, selLvl.id);
    const cleared = selData?.clearedMonsterIds?.length || 0;
    const totalM = selMaze.monsters.length;
    const earnedTotal = (selData?.monsterStars || 0) + (selData?.levelStars || 0);

    rootEl.innerHTML = `
      <div class="hud-bar">
        <div class="hud-group">
          <button type="button" class="btn btn-sm" id="btnBackProfiles">◀ Profiles</button>
          <img class="sprite-avatar-sm" src="${assetUrl(hero.sprite)}" alt="${esc(hero.name)}" />
          <span class="hud-title">${esc(prof.name)}</span>
        </div>
        <div class="hud-group">
          <span class="hud-pill hud-hearts-pill">${heartsStr}</span>
          <span class="hud-pill hud-star-pill" id="hudStarCounter">★ ${prof.totalStars}</span>
          <button type="button" class="btn btn-icon" id="btnMapVoice">${voiceLabel}</button>
          <button type="button" class="btn btn-icon" id="btnMapSfx">${sfxLabel}</button>
          <button type="button" class="btn btn-icon" id="btnMapBgm">${bgmLabel}</button>
        </div>
      </div>

      <div class="pixel-panel" style="padding:14px;margin-bottom:12px;">
        <div class="section-head">
          <h2>🗺 World Map — 7 Learning Worlds</h2>
          <div class="hud-group">
            ${prof.questFinished ? `<button type="button" class="btn btn-gold btn-sm" id="btnReplayCutscene">🎬 Victory Cutscene</button>` : ""}
            <button type="button" class="btn btn-sm" id="btnBankHof">🏆 Hall of Fame</button>
          </div>
        </div>

        <div class="world-grid">
          ${LEVELS.map((lvl) => {
            const ld = prof.levels[lvl.id];
            const unlocked = Boolean(ld?.unlocked);
            const isSel = lvl.id === selectedId;
            const c = ld?.clearedMonsterIds?.length || 0;
            const t = lvl.monsterCount;
            const lvStars = ld?.levelStars || 0;
            const starStr = unlocked ? "★".repeat(lvStars) + "☆".repeat(3 - lvStars) : "🔒 Locked";
            return `
              <div class="world-card${isSel ? " is-selected" : ""}${unlocked ? "" : " is-locked"}" data-level="${lvl.id}">
                <span class="world-num" style="background:${lvl.palette.badgeBg};">LV.${lvl.number} · ${esc(lvl.badge)}</span>
                <div class="world-name">${esc(lvl.name)}</div>
                <div class="world-meta">${esc(lvl.focus)}</div>
                <div class="world-meta" style="margin-top:6px;font-family:var(--font-mono);font-weight:800;">
                  ${starStr} · ${c}/${t} Monsters
                </div>
              </div>
            `;
          }).join("")}
        </div>

        <div class="pixel-panel-soft" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-family:var(--font-mono);font-weight:900;font-size:16px;">
              LEVEL ${selLvl.number}: ${esc(selLvl.name.toUpperCase())} — ${esc(selLvl.subtitle)}
            </div>
            <div style="font-size:13px;color:var(--ink-muted);margin-top:3px;">
              Focus: <strong>${esc(selLvl.focus)}</strong> · Maze: <strong>${selLvl.mazeW}×${selLvl.mazeH}</strong>
            </div>
            <div style="font-size:12.5px;color:var(--ink-muted);margin-top:3px;">
              Monsters Outrun: <strong>${cleared}/${totalM}</strong> · Level Stars: <strong>★ ${earnedTotal}</strong>
            </div>
          </div>
          <div class="hud-group">
            <button type="button" class="btn btn-primary" id="btnEnterMaze" ${selData?.unlocked ? "" : "disabled"} style="font-size:14px;padding:10px 18px;">
              ▶ ENTER MAZE
            </button>
          </div>
        </div>
      </div>
    `;

    rootEl.querySelector("#btnBackProfiles")?.addEventListener("click", () => { gameAudio.playBack(); ctx.goHome(); });
    rootEl.querySelector("#btnMapVoice")?.addEventListener("click", () => { ctx.toggleVoice(); render(); });
    rootEl.querySelector("#btnMapSfx")?.addEventListener("click", () => { ctx.toggleSfx(); render(); });
    rootEl.querySelector("#btnMapBgm")?.addEventListener("click", () => { ctx.toggleBgm("./assets/music/menu.mp3"); render(); });
    rootEl.querySelector("#btnBankHof")?.addEventListener("click", () => { gameAudio.playClick(); ctx.openHallOfFameModal(); });
    rootEl.querySelector("#btnReplayCutscene")?.addEventListener("click", () => { gameAudio.playClick(); ctx.goCutscene(LEVELS[LEVELS.length - 1]); });
    rootEl.querySelectorAll("[data-level]").forEach((card) => {
      card.addEventListener("click", () => {
        const lid = card.dataset.level;
        if (!prof.levels[lid]?.unlocked) return;
        gameAudio.playClick();
        selectedId = lid;
        render();
      });
    });
    rootEl.querySelector("#btnEnterMaze")?.addEventListener("click", () => {
      if (!selData?.unlocked) return;
      gameAudio.playClick();
      ctx.goMaze(selLvl.id);
    });
  }

  render();
  return () => {};
}
