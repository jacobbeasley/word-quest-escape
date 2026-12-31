import { GAME_CONFIG } from "./config.js";
import { HEROES, getHero } from "./data/heroes.js";
import { LEVELS, getLevel } from "./data/word-levels.js";
import {
  loadState,
  getActiveProfile,
  selectProfile,
  updateSettings,
  setResumeScene,
  addHallOfFameEntry,
  resetProfileQuest,
  getOrHydrateMaze
} from "./storage.js";
import { gameAudio } from "./audio.js";
import { gameTts } from "./tts.js";
import { preloadSprites, assetUrl } from "./sprites.js";
import { initPwa } from "./pwa.js";
import { renderProfileScreen } from "./screens/profile-screen.js";
import { renderWorldMapScreen } from "./screens/world-map-screen.js";
import { renderMazeScreen } from "./screens/maze-screen.js";
import { renderWordChaseScreen } from "./screens/word-chase-screen.js";
import { renderCutsceneScreen, DAD_SPRITE, MOM_SPRITE } from "./screens/cutscene-screen.js";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const appEl = document.getElementById("app");
const modalRoot = document.getElementById("modalRoot");

let state = loadState();
let currentCleanup = null;

gameAudio.applySettings(state.settings);
gameTts.setEnabled(state.settings.voiceEnabled !== false);
initPwa();
window.addEventListener("pointerdown", () => gameAudio.unlock(), { once: true, passive: true });
window.addEventListener("keydown", () => gameAudio.unlock(), { once: true, passive: true });

preloadSprites([
  DAD_SPRITE,
  MOM_SPRITE,
  ...HEROES.flatMap((h) => [h.sprite, h.sheet].filter(Boolean)),
  ...LEVELS.flatMap((l) => [l.tileset, l.boss?.sprite, ...l.monsters.map((m) => m.sprite)].filter(Boolean))
]);

function showToast(msg) {
  const el = document.createElement("div");
  el.className = "resume-toast";
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add("is-visible"), 30);
  setTimeout(() => {
    el.classList.remove("is-visible");
    setTimeout(() => el.remove(), 350);
  }, 2400);
}

function mount(renderFn, ...args) {
  gameTts.stop();
  if (typeof currentCleanup === "function") {
    currentCleanup();
    currentCleanup = null;
  }
  modalRoot.innerHTML = "";
  currentCleanup = renderFn(appEl, ctx, ...args) || null;
}

function openHallOfFameModal() {
  state = loadState();
  let filter = "all";

  function drawModal() {
    const entries = state.hallOfFame.filter((e) => (filter === "all" ? true : e.outcome === filter));
    const medals = ["🥇", "🥈", "🥉"];
    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="hofBackdrop">
        <div class="modal-card" style="max-width:600px;">
          <div class="section-head">
            <h2>🏆 Hall of Fame (${state.hallOfFame.length})</h2>
            <button type="button" class="btn btn-sm" id="btnCloseHof">✕ Close</button>
          </div>
          <div class="hud-group" style="margin-bottom:10px;">
            <button type="button" class="btn btn-sm${filter === "all" ? " btn-active" : ""}" data-hof-filter="all">All Runs</button>
            <button type="button" class="btn btn-sm${filter === "victory" ? " btn-active" : ""}" data-hof-filter="victory">👑 Victories</button>
            <button type="button" class="btn btn-sm${filter === "caught" ? " btn-active" : ""}" data-hof-filter="caught">🎈 Caught</button>
          </div>
          <div class="hof-list" style="max-height:54dvh;overflow-y:auto;">
            ${
              entries.length === 0
                ? `<div class="pixel-panel-soft" style="padding:16px;text-align:center;color:var(--ink-muted);font-size:13px;">No entries in this category yet!</div>`
                : entries
                    .map((e, idx) => {
                      const hero = getHero(e.heroId);
                      const rank = medals[idx] || `#${idx + 1}`;
                      const badgeClass = e.outcome === "victory" ? "hof-badge-win" : "hof-badge-caught";
                      const badgeLabel = e.outcome === "victory" ? "VICTORY!" : `LV.${e.levelReached}`;
                      const dateStr = e.date ? new Date(e.date).toLocaleDateString() : "";
                      return `
                        <div class="hof-row${idx === 0 ? " hof-top1" : ""}">
                          <div class="hof-rank">${rank}</div>
                          <img class="sprite-avatar-sm" src="${assetUrl(hero.sprite)}" alt="${esc(hero.name)}" />
                          <div class="hof-info">
                            <div class="hof-name">${esc(e.name)}</div>
                            <div class="hof-sub">
                              <span class="hof-badge ${badgeClass}">${badgeLabel}</span>
                              · ${esc(e.levelName)} · ${dateStr}
                            </div>
                          </div>
                          <div class="hof-stars">★ ${e.stars}</div>
                        </div>
                      `;
                    })
                    .join("")
            }
          </div>
        </div>
      </div>
    `;
    modalRoot.querySelector("#btnCloseHof")?.addEventListener("click", () => {
      gameAudio.playBack();
      modalRoot.innerHTML = "";
    });
    modalRoot.querySelector("#hofBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "hofBackdrop") modalRoot.innerHTML = "";
    });
    modalRoot.querySelectorAll("[data-hof-filter]").forEach((b) => {
      b.addEventListener("click", () => {
        gameAudio.playClick();
        filter = b.dataset.hofFilter;
        drawModal();
      });
    });
  }
  drawModal();
}

function openHallOfFameEntryModal(outcome, level) {
  const prof = ctx.getActiveProfile();
  if (!prof) return ctx.goHome();
  const hero = getHero(prof.heroId);
  const isWin = outcome === "victory";

  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card" style="text-align:center;">
        <h2 style="font-family:var(--font-mono);margin:0 0 8px;">
          ${isWin ? "👑 GRAND VICTORY! HALL OF FAME 👑" : "🏆 GREAT TRY! SAVE TO HALL OF FAME"}
        </h2>
        <img class="sprite-avatar" src="${assetUrl(hero.sprite)}" alt="${esc(hero.name)}" style="width:68px;height:68px;margin:4px auto 8px;" />
        <div class="pixel-panel-soft" style="padding:10px;font-family:var(--font-mono);font-size:14px;font-weight:900;margin-bottom:12px;">
          ★ ${prof.totalStars} TOTAL STARS · LV.${level.number} ${esc(level.name.toUpperCase())}
        </div>
        <div class="name-input-row" style="justify-content:center;">
          <label for="hofNameInput">HALL OF FAME NAME:</label>
          <input id="hofNameInput" class="pixel-input" type="text" maxlength="18" value="${esc(prof.name)}" />
        </div>
        <div class="modal-actions" style="justify-content:center;">
          <button type="button" class="btn btn-gold" id="btnSubmitHof" style="font-size:14px;">
            ★ SAVE TO HALL OF FAME
          </button>
        </div>
      </div>
    </div>
  `;

  const submit = () => {
    const nameVal = modalRoot.querySelector("#hofNameInput")?.value || prof.name;
    gameAudio.playSave();
    addHallOfFameEntry({
      name: nameVal,
      heroId: prof.heroId,
      stars: prof.totalStars,
      levelReached: level.number,
      levelName: level.name,
      outcome
    });
    resetProfileQuest(prof.id);
    ctx.refreshState();
    modalRoot.innerHTML = "";
    ctx.goHome();
  };

  modalRoot.querySelector("#btnSubmitHof")?.addEventListener("click", submit);
  modalRoot.querySelector("#hofNameInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submit();
  });
}

const ctx = {
  config: GAME_CONFIG,
  getState: () => state,
  refreshState: () => {
    state = loadState();
    gameAudio.applySettings(state.settings);
    gameTts.setEnabled(state.settings.voiceEnabled !== false);
    return state;
  },
  getActiveProfile: () => getActiveProfile(state),
  toggleSfx: () => {
    state = updateSettings({ sfxMuted: !state.settings.sfxMuted });
    gameAudio.applySettings(state.settings);
    if (!state.settings.sfxMuted) gameAudio.playClick();
    return state;
  },
  toggleBgm: (url) => {
    const next = !state.settings.bgmEnabled;
    state = updateSettings({ bgmEnabled: next });
    gameAudio.applySettings(state.settings);
    if (next && url) gameAudio.playBgm(url);
    return state;
  },
  toggleVoice: () => {
    const next = !(state.settings.voiceEnabled !== false);
    state = updateSettings({ voiceEnabled: next });
    gameTts.setEnabled(next);
    if (next) gameTts.speak("Voice is on!");
    return state;
  },
  toggleFriendlyPace: () => {
    const next = !(state.settings.friendlyPace !== false);
    state = updateSettings({ friendlyPace: next });
    gameAudio.playClick();
    return state;
  },
  goHome: () => {
    state = setResumeScene({ screen: "home" });
    mount(renderProfileScreen);
  },
  goWorldMap: () => {
    const prof = getActiveProfile(state);
    if (!prof) return ctx.goHome();
    state = setResumeScene({ screen: "map", profileId: prof.id });
    mount(renderWorldMapScreen);
  },
  goMaze: (levelId) => {
    const prof = getActiveProfile(state);
    if (!prof) return ctx.goHome();
    const lid = levelId || prof.activeSession?.levelId || LEVELS[0].id;
    state = setResumeScene({ screen: "maze", profileId: prof.id, levelId: lid });
    mount(renderMazeScreen, lid);
  },
  goChase: (levelId, monsterObj, quip) => {
    const prof = getActiveProfile(state);
    if (!prof) return ctx.goHome();
    state = setResumeScene({
      screen: "chase",
      profileId: prof.id,
      levelId,
      monsterUid: monsterObj.uid,
      openingQuip: quip || ""
    });
    mount(renderWordChaseScreen, levelId, monsterObj, quip);
  },
  goCutscene: (completedLevel) => {
    const prof = getActiveProfile(state);
    if (!prof) return ctx.goHome();
    state = setResumeScene({ screen: "cutscene", profileId: prof.id, levelId: completedLevel?.id || LEVELS[LEVELS.length - 1].id });
    mount(renderCutsceneScreen, completedLevel);
  },
  openHallOfFameModal,
  openHallOfFameEntryModal
};

function boot() {
  const rs = state.resumeScene;
  if (!rs || rs.screen === "home" || !rs.profileId) {
    ctx.goHome();
    return;
  }
  const prof = state.profiles.find((p) => p.id === rs.profileId);
  if (!prof) {
    ctx.goHome();
    return;
  }
  state = selectProfile(prof.id);

  if (rs.screen === "map") {
    mount(renderWorldMapScreen);
    showToast("✓ Restored World Map");
    return;
  }
  if (rs.screen === "cutscene") {
    mount(renderCutsceneScreen, getLevel(rs.levelId || LEVELS[LEVELS.length - 1].id));
    showToast("✓ Restored Victory Celebration!");
    return;
  }
  if (rs.screen === "maze" && rs.levelId) {
    mount(renderMazeScreen, rs.levelId);
    showToast("✓ Resumed your maze spot!");
    return;
  }
  if (rs.screen === "chase" && rs.levelId && rs.monsterUid) {
    const lvl = getLevel(rs.levelId);
    const maze = getOrHydrateMaze(prof, rs.levelId);
    const rawM = maze.monsters.find((m) => m.uid === rs.monsterUid);
    if (rawM) {
      const template = rawM.isBoss ? lvl.boss : lvl.monsters.find((t) => t.id === rawM.templateId) || lvl.monsters[0];
      mount(renderWordChaseScreen, rs.levelId, { ...rawM, template }, rs.openingQuip || template.quips[0]);
      showToast("✓ Resumed your chase!");
      return;
    }
    mount(renderMazeScreen, rs.levelId);
    return;
  }
  ctx.goHome();
}

boot();
