import { GAME_CONFIG } from "../config.js";
import { HEROES, FEATURED_HEROES, EXTRA_HEROES, getHero } from "../data/heroes.js";
import { LEVELS, getLevel } from "../data/word-levels.js";
import { gameAudio } from "../audio.js";
import { drawHeroSprite, drawMonsterSprite, assetUrl } from "../sprites.js";
import { createProfile, deleteProfile, selectProfile, MAX_HEARTS } from "../storage.js";
import {
  canShowMobileInstallButton,
  canShowArcadeReturnButton,
  hasNativeInstallPrompt,
  triggerPwaInstall,
  onPwaStateChange
} from "../pwa.js";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderHofRows(entries, limit = 8) {
  if (!entries || entries.length === 0) {
    return `<div class="pixel-panel-soft" style="padding:12px;text-align:center;font-size:12.5px;color:var(--ink-muted);">
      No legends recorded yet!<br/>Finish all 7 worlds to enter the Hall of Fame!
    </div>`;
  }
  const medals = ["🥇", "🥈", "🥉"];
  return entries
    .slice(0, limit)
    .map((e, idx) => {
      const hero = getHero(e.heroId);
      const rank = medals[idx] || `#${idx + 1}`;
      const badgeClass = e.outcome === "victory" ? "hof-badge-win" : "hof-badge-caught";
      const badgeText = e.outcome === "victory" ? "VICTORY" : `LV.${e.levelReached}`;
      return `
        <div class="hof-row${idx === 0 ? " hof-top1" : ""}">
          <div class="hof-rank">${rank}</div>
          <img class="sprite-avatar-sm" src="${assetUrl(hero.sprite)}" alt="${esc(hero.name)}" />
          <div class="hof-info">
            <div class="hof-name">${esc(e.name)}</div>
            <div class="hof-sub">
              <span class="hof-badge ${badgeClass}">${badgeText}</span> · ${esc(e.levelName)}
            </div>
          </div>
          <div class="hof-stars">★ ${e.stars}</div>
        </div>
      `;
    })
    .join("");
}

export function renderProfileScreen(rootEl, ctx) {
  let state = ctx.getState();
  let creating = state.profiles.length === 0;
  let selectedHeroId = "rosie";
  let previewMode = "run";
  let draftName = "";
  let rafId = null;

  gameAudio.playBgm("./assets/music/menu.mp3");

  function drawAnimatedCanvases(ts) {
    const t = ts / 1000;
    const banner = rootEl.querySelector("#titleBannerCanvas");
    if (banner) {
      const bctx = banner.getContext("2d");
      const w = banner.width;
      const h = banner.height;
      bctx.clearRect(0, 0, w, h);
      bctx.fillStyle = "#fff6e8";
      bctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 40) {
        bctx.fillStyle = "#fde6d2";
        bctx.fillRect(x, 0, 20, h - 18);
      }
      bctx.fillStyle = "#e3c598";
      bctx.fillRect(0, h - 18, w, 18);
      bctx.fillStyle = "#c99e6b";
      bctx.fillRect(0, h - 18, w, 3);

      const cycle = ((t * 68) % (w + 140)) - 70;
      const hero = getHero(selectedHeroId);
      const teddy = { sprite: "./assets/sprites/monsters/sleepy-teddy.png", color: "#a86b3e", accent: "#5e9ed6" };
      drawMonsterSprite(bctx, teddy, cycle - 54, h - 12, 46, { time: t, chasing: true });
      drawHeroSprite(bctx, hero, cycle + 26, h - 12, 48, { time: t, mode: "run", dir: "right" });
    }

    const prev = rootEl.querySelector("#heroPreviewCanvas");
    if (prev) {
      const pctx = prev.getContext("2d");
      pctx.clearRect(0, 0, prev.width, prev.height);
      const hero = getHero(selectedHeroId);
      const dirs = ["down", "right", "up", "left"];
      const prevDir = previewMode === "run" || previewMode === "walk" ? dirs[Math.floor(t / 1.4) % 4] : "down";
      drawHeroSprite(pctx, hero, prev.width / 2, prev.height - 12, 68, { time: t, mode: previewMode, dir: prevDir });
    }
    rafId = requestAnimationFrame(drawAnimatedCanvases);
  }

  function render() {
    state = ctx.getState();
    const sfxLabel = state.settings.sfxMuted ? "🔇 SFX" : "🔊 SFX";
    const bgmLabel = state.settings.bgmEnabled ? "🎵 BGM:ON" : "🎵 BGM:OFF";
    const voiceLabel = state.settings.voiceEnabled !== false ? "🗣️ Voice:ON" : "🗣️ Voice:OFF";
    const paceLabel = state.settings.friendlyPace !== false ? "🐢 Friendly Pace:ON" : "⚡ Normal Pace";
    const activeHero = getHero(selectedHeroId);

    const profilesHtml = state.profiles
      .map((p) => {
        const hero = getHero(p.heroId);
        const curLvl = getLevel(p.activeSession?.levelId || LEVELS[0].id);
        const heartsStr = "❤️".repeat(Math.max(0, p.hearts ?? MAX_HEARTS)) || "💔";
        return `
          <div class="profile-card" data-profile-id="${esc(p.id)}">
            <div class="profile-card-info">
              <img class="sprite-avatar" src="${assetUrl(hero.sprite)}" alt="${esc(hero.name)}" />
              <div>
                <div class="profile-name">${esc(p.name)} <span style="font-size:11.5px;color:var(--ink-muted);">(${esc(hero.name)})</span></div>
                <div class="profile-meta">
                  Lv.${curLvl.number} ${esc(curLvl.name)} · ★ ${p.totalStars} · ${heartsStr}
                </div>
              </div>
            </div>
            <div class="hud-group">
              <button type="button" class="btn btn-primary btn-sm" data-action="resume" data-id="${esc(p.id)}">▶ Resume</button>
              <button type="button" class="btn btn-gold btn-sm" data-action="map" data-id="${esc(p.id)}">🗺 Map</button>
              <button type="button" class="btn btn-sm" data-action="delete" data-id="${esc(p.id)}" title="Delete Profile">🗑</button>
            </div>
          </div>
        `;
      })
      .join("");

    const visibleHeroes = FEATURED_HEROES.some((h) => h.id === selectedHeroId)
      ? FEATURED_HEROES
      : [...FEATURED_HEROES.slice(0, 3), activeHero];

    const createFormHtml = `
      <div class="section-head">
        <h2>${state.profiles.length ? "Create New Explorer" : "Choose Your Hero"}</h2>
        <div class="hud-group">
          <button type="button" class="btn btn-gold btn-sm" id="btnMoreHeroes">✨ More Characters (+${EXTRA_HEROES.length})</button>
          ${state.profiles.length ? `<button type="button" class="btn btn-sm" id="btnCancelCreate">◀ Back</button>` : ""}
        </div>
      </div>
      <div class="name-input-row">
        <label for="playerNameInput">PLAYER NAME:</label>
        <input id="playerNameInput" class="pixel-input" type="text" maxlength="18" placeholder="Enter your name..." value="${esc(draftName || activeHero.name)}" />
      </div>
      <div class="hero-grid" role="radiogroup" aria-label="Choose your hero">
        ${visibleHeroes.map((h) => {
          const on = h.id === selectedHeroId;
          return `
            <button type="button" class="hero-card${on ? " is-selected" : ""}" data-hero="${h.id}" aria-pressed="${on}">
              ${on ? `<span class="hero-card-badge">★ SELECTED</span>` : ""}
              <img src="${assetUrl(h.sprite)}" alt="${esc(h.name)}" />
              <div class="hero-card-name">${esc(h.name)}</div>
              <div class="hero-card-sub">${esc(h.subtitle)}</div>
            </button>
          `;
        }).join("")}
      </div>
      <div class="pixel-panel-soft preview-box">
        <canvas id="heroPreviewCanvas" class="preview-canvas" width="120" height="96"></canvas>
        <div style="flex:1;min-width:170px;">
          <div style="font-family:var(--font-mono);font-weight:900;font-size:13px;margin-bottom:6px;">
            ANIMATION PREVIEW — ${esc(activeHero.name.toUpperCase())}
          </div>
          <div class="hud-group" style="margin-bottom:6px;">
            ${["run", "walk", "idle", "cheer"]
              .map((m) => `<button type="button" class="btn btn-sm${previewMode === m ? " btn-active" : ""}" data-preview="${m}">${m.toUpperCase()}</button>`)
              .join("")}
          </div>
          <div style="font-size:12.5px;color:var(--ink-muted);">${esc(activeHero.description)}</div>
        </div>
      </div>
      <div style="display:flex;justify-content:center;">
        <button type="button" class="btn btn-primary" id="btnStartNewQuest" style="font-size:15px;padding:11px 22px;">
          ★ START ADVENTURE ▶
        </button>
      </div>
    `;

    const listHtml = `
      <div class="section-head">
        <h2>Saved Profiles (${state.profiles.length})</h2>
        <button type="button" class="btn btn-gold btn-sm" id="btnShowCreate">+ New Profile</button>
      </div>
      <div class="profile-card-list">${profilesHtml}</div>
      <div style="margin-top:10px;font-size:12px;color:var(--ink-muted);">
        Every profile saves its own mazes & stars automatically right in this browser!
      </div>
    `;

    rootEl.innerHTML = `
      <div class="hud-bar">
        <div class="hud-group">
          <span class="hud-title">★ ${esc(GAME_CONFIG.title)}</span>
        </div>
        <div class="hud-group">
          <button type="button" class="btn btn-icon" id="btnToggleVoice">${voiceLabel}</button>
          <button type="button" class="btn btn-icon" id="btnTogglePace">${paceLabel}</button>
          <button type="button" class="btn btn-icon" id="btnToggleSfx">${sfxLabel}</button>
          <button type="button" class="btn btn-icon" id="btnToggleBgm">${bgmLabel}</button>
        </div>
      </div>

      <div class="home-grid">
        <div>
          <div class="pixel-panel title-banner">
            <h1 class="game-logo">★ ${esc(GAME_CONFIG.title)} ★</h1>
            <p class="game-tagline">${esc(GAME_CONFIG.tagline)}</p>
            <canvas id="titleBannerCanvas" class="banner-canvas" width="520" height="76"></canvas>
            ${
              canShowMobileInstallButton() || canShowArcadeReturnButton()
                ? `<div style="margin-top:10px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
                     ${canShowMobileInstallButton() ? `<button type="button" class="btn btn-gold btn-sm" id="btnInstallPwa">📲 Install App</button>` : ""}
                     ${canShowArcadeReturnButton() ? `<a class="btn btn-sm" href="/family-quest-arcade/" style="text-decoration:none;">🕹️ All Apps</a>` : ""}
                   </div>`
                : ""
            }
          </div>

          <div class="pixel-panel" style="padding:14px;">
            ${creating ? createFormHtml : listHtml}
          </div>
        </div>

        <aside class="pixel-panel hof-panel" aria-label="Hall of Fame">
          <div class="section-head">
            <h2>🏆 Hall of Fame</h2>
            <button type="button" class="btn btn-sm" id="btnBrowseHof">Browse All</button>
          </div>
          <div style="font-size:12px;color:var(--ink-muted);margin-bottom:8px;">
            Outrun every silly monster across all 7 worlds to collect maximum ★ Stars!
          </div>
          <div class="hof-list">${renderHofRows(state.hallOfFame, 7)}</div>
        </aside>
      </div>
          <footer class="no-print" style="margin-top:16px;padding:10px 12px;text-align:center;font-family:var(--font-mono);font-size:12px;color:var(--ink-muted);">
      Open Source (Apache-2.0) · © 2026 Jacob Beasley ·
      <a href="https://github.com/jacobbeasley/word-quest-escape" target="_blank" rel="noopener" style="color:var(--ink);font-weight:900;">🐙 GitHub Repo</a>
    </footer>
    `;

    bindEvents();
  }

  function bindEvents() {
    rootEl.querySelector("#btnToggleVoice")?.addEventListener("click", () => { ctx.toggleVoice(); render(); });
    rootEl.querySelector("#btnTogglePace")?.addEventListener("click", () => { ctx.toggleFriendlyPace(); render(); });
    rootEl.querySelector("#btnToggleSfx")?.addEventListener("click", () => { ctx.toggleSfx(); render(); });
    rootEl.querySelector("#btnToggleBgm")?.addEventListener("click", () => { ctx.toggleBgm("./assets/music/menu.mp3"); render(); });
    rootEl.querySelector("#btnBrowseHof")?.addEventListener("click", () => { gameAudio.playClick(); ctx.openHallOfFameModal(); });
    rootEl.querySelector("#btnInstallPwa")?.addEventListener("click", async () => {
      gameAudio.playClick();
      if (hasNativeInstallPrompt()) {
        await triggerPwaInstall();
        render();
      } else {
        openIosInstallGuideModal();
      }
    });
    rootEl.querySelector("#btnShowCreate")?.addEventListener("click", () => { gameAudio.playClick(); creating = true; draftName = ""; render(); });
    rootEl.querySelector("#btnCancelCreate")?.addEventListener("click", () => { gameAudio.playBack(); creating = false; render(); });
    rootEl.querySelector("#btnMoreHeroes")?.addEventListener("click", () => { gameAudio.playClick(); openAllHeroesModal(); });

    const nameInput = rootEl.querySelector("#playerNameInput");
    nameInput?.addEventListener("input", () => { draftName = nameInput.value; });

    rootEl.querySelectorAll("[data-hero]").forEach((btn) => {
      btn.addEventListener("click", () => {
        gameAudio.playClick();
        const prevHero = getHero(selectedHeroId);
        selectedHeroId = btn.dataset.hero;
        const nextHero = getHero(selectedHeroId);
        if (!draftName || draftName === prevHero.name) draftName = nextHero.name;
        render();
      });
    });

    rootEl.querySelectorAll("[data-preview]").forEach((btn) => {
      btn.addEventListener("click", () => { gameAudio.playClick(); previewMode = btn.dataset.preview; render(); });
    });

    rootEl.querySelector("#btnStartNewQuest")?.addEventListener("click", () => {
      const inputEl = rootEl.querySelector("#playerNameInput");
      const name = (inputEl ? inputEl.value : draftName) || getHero(selectedHeroId).name;
      gameAudio.playSave();
      const { profile } = createProfile(name, selectedHeroId);
      ctx.refreshState();
      ctx.goMaze(profile.activeSession.levelId);
    });

    rootEl.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        const action = btn.dataset.action;
        if (action === "resume") {
          gameAudio.playClick();
          selectProfile(id);
          ctx.refreshState();
          const prof = ctx.getActiveProfile();
          ctx.goMaze(prof?.activeSession?.levelId || LEVELS[0].id);
        } else if (action === "map") {
          gameAudio.playClick();
          selectProfile(id);
          ctx.refreshState();
          ctx.goWorldMap();
        } else if (action === "delete") {
          gameAudio.playClick();
          const targetProf = ctx.getState().profiles.find((p) => p.id === id);
          if (targetProf) openDeleteConfirmModal(targetProf);
        }
      });
    });
  }

  function openIosInstallGuideModal() {
    const modalRoot = document.getElementById("modalRoot");
    if (!modalRoot) return;
    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="iosInstallBackdrop">
        <div class="modal-card" style="max-width:420px;text-align:center;">
          <h2 style="font-family:var(--font-mono);margin:0 0 8px;">📲 INSTALL AS APP</h2>
          <p style="font-size:13.5px;color:var(--ink-muted);line-height:1.5;margin:0 0 12px;">
            1. Tap the <strong>Share</strong> button in Safari's toolbar.<br/>
            2. Tap <strong>Add to Home Screen</strong>.<br/>
            3. Tap <strong>Add</strong> to play full-screen offline!
          </p>
          <div class="modal-actions" style="justify-content:center;">
            <button type="button" class="btn btn-primary" id="btnCloseIosGuide">Got it!</button>
          </div>
        </div>
      </div>
    `;
    modalRoot.querySelector("#btnCloseIosGuide")?.addEventListener("click", () => { gameAudio.playClick(); modalRoot.innerHTML = ""; });
    modalRoot.querySelector("#iosInstallBackdrop")?.addEventListener("click", (e) => { if (e.target.id === "iosInstallBackdrop") modalRoot.innerHTML = ""; });
  }

  function openDeleteConfirmModal(prof) {
    const modalRoot = document.getElementById("modalRoot");
    if (!modalRoot) return;
    const hero = getHero(prof.heroId);
    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="delConfirmBackdrop">
        <div class="modal-card" style="max-width:440px;text-align:center;">
          <h2 style="font-family:var(--font-mono);color:var(--coral);margin:0 0 8px;">🗑 DELETE PROFILE?</h2>
          <img class="sprite-avatar" src="${assetUrl(hero.sprite)}" alt="${esc(hero.name)}" style="width:60px;height:60px;margin:4px auto 8px;" />
          <p style="font-size:14px;margin:0 0 6px;">Delete <strong>${esc(prof.name)}</strong> (${esc(hero.name)})?</p>
          <p style="font-size:12.5px;color:var(--ink-muted);margin:0 0 14px;">
            This removes saved maze progress and <strong>★ ${prof.totalStars} Stars</strong> from this browser. (Hall of Fame records stay saved!)
          </p>
          <div class="modal-actions" style="justify-content:center;">
            <button type="button" class="btn" id="btnCancelDel">Cancel</button>
            <button type="button" class="btn btn-danger" id="btnConfirmDel">🗑 Yes, Delete</button>
          </div>
        </div>
      </div>
    `;
    const close = () => { modalRoot.innerHTML = ""; };
    modalRoot.querySelector("#btnCancelDel")?.addEventListener("click", () => { gameAudio.playBack(); close(); });
    modalRoot.querySelector("#delConfirmBackdrop")?.addEventListener("click", (e) => { if (e.target.id === "delConfirmBackdrop") close(); });
    modalRoot.querySelector("#btnConfirmDel")?.addEventListener("click", () => {
      gameAudio.playBack();
      close();
      deleteProfile(prof.id);
      ctx.refreshState();
      if (ctx.getState().profiles.length === 0) creating = true;
      render();
    });
  }

  function openAllHeroesModal() {
    const modalRoot = document.getElementById("modalRoot");
    if (!modalRoot) return;
    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="heroPickerBackdrop">
        <div class="modal-card" style="max-width:640px;">
          <div class="section-head">
            <h2>✨ All Playable Characters (${HEROES.length})</h2>
            <button type="button" class="btn btn-sm" id="btnCloseHeroPicker">✕ Close</button>
          </div>
          <div class="hero-grid" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr));">
            ${HEROES.map((h) => {
              const on = h.id === selectedHeroId;
              return `
                <button type="button" class="hero-card${on ? " is-selected" : ""}" data-modal-hero="${h.id}">
                  ${on ? `<span class="hero-card-badge">★ SELECTED</span>` : ""}
                  <img src="${assetUrl(h.sprite)}" alt="${esc(h.name)}" />
                  <div class="hero-card-name">${esc(h.name)}</div>
                  <div class="hero-card-sub">${esc(h.subtitle)}</div>
                </button>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;
    modalRoot.querySelector("#btnCloseHeroPicker")?.addEventListener("click", () => { gameAudio.playBack(); modalRoot.innerHTML = ""; });
    modalRoot.querySelector("#heroPickerBackdrop")?.addEventListener("click", (e) => { if (e.target.id === "heroPickerBackdrop") modalRoot.innerHTML = ""; });
    modalRoot.querySelectorAll("[data-modal-hero]").forEach((btn) => {
      btn.addEventListener("click", () => {
        gameAudio.playClick();
        const prevHero = getHero(selectedHeroId);
        selectedHeroId = btn.dataset.modalHero;
        const nextHero = getHero(selectedHeroId);
        if (!draftName || draftName === prevHero.name) draftName = nextHero.name;
        modalRoot.innerHTML = "";
        render();
      });
    });
  }

  const unsubscribePwa = onPwaStateChange(() => render());
  render();
  rafId = requestAnimationFrame(drawAnimatedCanvases);

  return () => {
    unsubscribePwa();
    if (rafId) cancelAnimationFrame(rafId);
  };
}
