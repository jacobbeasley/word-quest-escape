import { getLevel, generateWordQuestion } from "../data/word-levels.js";
import { getHero } from "../data/heroes.js";
import { gameAudio } from "../audio.js";
import { gameTts } from "../tts.js";
import { drawHeroSprite, drawMonsterSprite, drawStarIcon } from "../sprites.js";
import { updateProfile, MAX_HEARTS } from "../storage.js";
import { launchFlyingStar, launchConfettiShower } from "../effects.js";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export const WRONG_ANSWER_PENALTY_PCT = 10;

/**
 * Pure race-state calculator for Word Quest Chase encounters.
 * Wrong answers add `penaltyPct` so the monster visibly surges closer.
 */
export function computeWordRaceState({
  solved = 0,
  needed = 5,
  elapsedSec = 0,
  paceSec = 34,
  penaltyPct = 0,
  finished = false
}) {
  const runnerPct = Math.min(100, (solved / Math.max(1, needed)) * 100);
  const rawChaser = (elapsedSec / Math.max(1, paceSec)) * 100 - 28 + penaltyPct;
  const chaserPct = Math.min(100, Math.max(0, rawChaser));
  const caught = !finished && (elapsedSec > 8 || penaltyPct > 0) && rawChaser >= runnerPct && runnerPct < 100;
  const won = runnerPct >= 100 && !caught;
  return { runnerPct, rawChaser, chaserPct, caught, won };
}

export function renderWordChaseScreen(rootEl, ctx, levelId, monsterObj, openingQuip) {
  const profile = ctx.getActiveProfile();
  if (!profile) { ctx.goHome(); return () => {}; }
  const level = getLevel(levelId);
  const hero = getHero(profile.heroId);
  const tpl = monsterObj.template;

  gameAudio.playBgm(monsterObj.isBoss ? "./assets/music/boss.mp3" : "./assets/music/chase.mp3");

  const needed = level.questionsNeeded || 5;
  let solved = 0;
  let errors = 0;
  let streak = 0;
  let targetPenaltyPct = 0;
  let displayPenaltyPct = 0;
  let lungeUntil = 0;
  let lastFrameTs = 0;
  let startedAt = Date.now();
  let finished = false;
  let caughtState = false;
  let rafId = null;
  let currentQ = generateWordQuestion(level.id);

  function getPaceSec() {
    const friendly = ctx.getState().settings.friendlyPace !== false;
    return (level.paceSec || 34) * (friendly ? 2.4 : 1.35);
  }

  function getRace() {
    const elapsedSec = (Date.now() - startedAt) / 1000;
    const res = computeWordRaceState({
      solved,
      needed,
      elapsedSec,
      paceSec: getPaceSec(),
      penaltyPct: displayPenaltyPct,
      finished
    });
    return { ...res, caught: caughtState || res.caught };
  }

  function buildHtml() {
    const state = ctx.getState();
    const prof = ctx.getActiveProfile();
    const heartsStr = "❤️".repeat(Math.max(0, prof.hearts ?? MAX_HEARTS)) || "💔";
    rootEl.innerHTML = `
      <div class="hud-bar">
        <div class="hud-group">
          <span class="hud-title">${monsterObj.isBoss ? "👑" : "👾"} ${esc(monsterObj.name.toUpperCase())}</span>
        </div>
        <div class="hud-group">
          <span class="hud-pill" id="hudStep">0 / ${needed}</span>
          <span class="hud-pill hud-hearts-pill" id="hudHearts">${heartsStr}</span>
          <span class="hud-pill hud-star-pill" id="hudStarCounter">★ ${prof.totalStars}</span>
          <button type="button" class="btn btn-icon" id="btnVoice">${state.settings.voiceEnabled !== false ? "🗣️ON" : "🗣️OFF"}</button>
          <button type="button" class="btn btn-icon" id="btnSfx">${state.settings.sfxMuted ? "🔇" : "🔊"}</button>
          <button type="button" class="btn btn-icon" id="btnBgm">${state.settings.bgmEnabled ? "🎵ON" : "🎵OFF"}</button>
        </div>
      </div>

      <div class="pixel-panel chase-arena-wrap">
        <canvas id="chaseCanvas" class="chase-canvas" width="840" height="170"></canvas>
      </div>

      <div class="pixel-panel" style="padding:14px;text-align:center;margin-bottom:10px;">
        <div style="display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
          <span id="qVisual" style="font-size:clamp(28px,5vw,40px);"></span>
          <button type="button" class="btn btn-gold btn-sm" id="btnHearAgain">🔊 Hear Again</button>
        </div>
        <div id="qPrompt" style="font-family:var(--font-mono);font-size:clamp(15px,2.8vw,20px);font-weight:900;white-space:pre-line;max-width:640px;margin:0 auto 12px;line-height:1.45;"></div>
        <div id="qChoices" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-width:520px;margin:0 auto;"></div>
        <div id="qFeedback" style="font-family:var(--font-mono);font-size:12px;color:var(--ink-muted);min-height:18px;margin-top:8px;"></div>
      </div>
    `;
  }

  buildHtml();
  const canvas = rootEl.querySelector("#chaseCanvas");
  const gctx = canvas.getContext("2d");
  const hudStep = rootEl.querySelector("#hudStep");
  const hudHearts = rootEl.querySelector("#hudHearts");
  const hudStarCounter = rootEl.querySelector("#hudStarCounter");
  const qPrompt = rootEl.querySelector("#qPrompt");
  const qVisual = rootEl.querySelector("#qVisual");
  const qChoices = rootEl.querySelector("#qChoices");
  const qFeedback = rootEl.querySelector("#qFeedback");

  function renderQuestion() {
    hudStep.textContent = `${solved} / ${needed}`;
    qVisual.textContent = currentQ.visual || "";
    qPrompt.textContent = currentQ.prompt;
    if (qFeedback) qFeedback.textContent = "";
    qChoices.innerHTML = currentQ.choices
      .map(
        (ch) => `<button type="button" class="btn btn-gold" data-choice="${esc(ch)}" style="font-size:clamp(17px,3.2vw,23px);padding:15px 12px;justify-content:center;font-weight:900;">${esc(ch)}</button>`
      )
      .join("");
    qChoices.querySelectorAll("[data-choice]").forEach((btn) => {
      btn.addEventListener("click", () => handleChoice(btn.dataset.choice, btn));
    });
    gameTts.speak(currentQ.spoken || currentQ.prompt);
  }

  function handleChoice(val, btnEl) {
    if (finished) return;
    if (val === currentQ.answer) {
      solved += 1;
      streak += 1;
      gameAudio.playKeyHit(streak);
      if (btnEl) { btnEl.style.background = "var(--teal)"; btnEl.style.color = "#fff"; }
      if (solved >= needed) handleWin();
      else { currentQ = generateWordQuestion(level.id); renderQuestion(); }
    } else {
      errors += 1;
      streak = 0;
      targetPenaltyPct += WRONG_ANSWER_PENALTY_PCT;
      lungeUntil = performance.now() + 450;
      gameAudio.playKeyMiss();
      if (btnEl) {
        btnEl.style.background = "var(--coral)";
        btnEl.style.color = "#fff";
        setTimeout(() => { btnEl.style.background = ""; btnEl.style.color = ""; }, 320);
      }
      if (qFeedback) qFeedback.textContent = `Whoa! ${monsterObj.name} got closer! Try again!`;
      gameTts.speak("Almost! Try another word!");
    }
  }

  rootEl.querySelector("#btnHearAgain")?.addEventListener("click", () => { gameAudio.playClick(); gameTts.speak(currentQ.spoken || currentQ.prompt, { force: true }); });
  rootEl.querySelector("#btnVoice")?.addEventListener("click", (e) => { const st = ctx.toggleVoice(); e.currentTarget.textContent = st.settings.voiceEnabled !== false ? "🗣️ON" : "🗣️OFF"; });
  rootEl.querySelector("#btnSfx")?.addEventListener("click", (e) => { const st = ctx.toggleSfx(); e.currentTarget.textContent = st.settings.sfxMuted ? "🔇" : "🔊"; });
  rootEl.querySelector("#btnBgm")?.addEventListener("click", (e) => { const st = ctx.toggleBgm(monsterObj.isBoss ? "./assets/music/boss.mp3" : "./assets/music/chase.mp3"); e.currentTarget.textContent = st.settings.bgmEnabled ? "🎵ON" : "🎵OFF"; });

  function handleWin() {
    finished = true;
    gameAudio.playEscapeFanfare();
    launchConfettiShower(40);
    const rewardStars = monsterObj.isBoss ? 2 : 1;
    const acc = Math.round((solved / Math.max(1, solved + errors)) * 100);
    let newTotal = profile.totalStars;

    updateProfile(profile.id, (p) => {
      const lv = p.levels[level.id];
      if (!lv.clearedMonsterIds.includes(monsterObj.uid)) {
        lv.clearedMonsterIds.push(monsterObj.uid);
        lv.monsterStars = (lv.monsterStars || 0) + rewardStars;
      }
      lv.bestAcc = Math.max(lv.bestAcc || 0, acc);
      newTotal = p.totalStars + rewardStars;
    });
    ctx.refreshState();

    const cRect = canvas.getBoundingClientRect();
    const sRect = hudStarCounter.getBoundingClientRect();
    for (let i = 0; i < rewardStars; i++) {
      setTimeout(() => {
        launchFlyingStar(cRect.left + cRect.width * 0.8, cRect.top + cRect.height * 0.5, sRect.left + sRect.width / 2, sRect.top + sRect.height / 2, () => {
          hudStarCounter.textContent = `★ ${ctx.getActiveProfile()?.totalStars ?? newTotal}`;
          hudStarCounter.classList.remove("star-pop");
          void hudStarCounter.offsetWidth;
          hudStarCounter.classList.add("star-pop");
        });
      }, i * 180);
    }

    const defeatQuip = tpl.defeatQuips[Math.floor(Math.random() * tpl.defeatQuips.length)];
    gameTts.speak(`You escaped! ${defeatQuip}`);

    const modalRoot = document.getElementById("modalRoot");
    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center;">
          <h2 style="font-family:var(--font-mono);color:var(--teal-dark);margin:0 0 6px;">★ YOU ESCAPED! ★</h2>
          <p style="font-size:13.5px;color:var(--ink-muted);margin:0 0 10px;"><strong>${esc(monsterObj.name)}:</strong> "${esc(defeatQuip)}"</p>
          <div class="pixel-panel-soft" style="padding:10px;font-family:var(--font-mono);font-size:14px;font-weight:900;margin-bottom:12px;">
            ACCURACY: ${acc}% · +${rewardStars} ★ STAR${rewardStars > 1 ? "S" : ""}!
          </div>
          <div class="modal-actions" style="justify-content:center;">
            <button type="button" class="btn btn-primary" id="btnBackToMaze" style="font-size:15px;">▶ BACK TO MAZE</button>
          </div>
        </div>
      </div>
    `;
    const backBtn = modalRoot.querySelector("#btnBackToMaze");
    backBtn?.addEventListener("click", () => { gameAudio.playClick(); modalRoot.innerHTML = ""; ctx.goMaze(level.id); });
    setTimeout(() => backBtn?.focus(), 40);
  }

  function handleCaught() {
    finished = true;
    caughtState = true;
    gameAudio.playCaught();
    let remainingHearts = 0;
    updateProfile(profile.id, (p) => { p.hearts = Math.max(0, (p.hearts ?? MAX_HEARTS) - 1); remainingHearts = p.hearts; });
    ctx.refreshState();
    hudHearts.textContent = "❤️".repeat(remainingHearts) || "💔";

    const gag = `${monsterObj.name} showered you in giant alphabet stickers and giggled!`;
    gameTts.speak(gag);

    const modalRoot = document.getElementById("modalRoot");
    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center;">
          <h2 style="font-family:var(--font-mono);color:var(--coral);margin:0 0 6px;">🎈 SILLY CATCH! 🎈</h2>
          <p style="font-size:13.5px;color:var(--ink-muted);margin:0 0 10px;">${esc(gag)}</p>
          <div class="pixel-panel-soft" style="padding:10px;font-family:var(--font-mono);font-size:14px;font-weight:900;margin-bottom:12px;">
            HEARTS LEFT: ${"❤️".repeat(remainingHearts) || "💔 NONE"}
          </div>
          <div class="modal-actions" style="justify-content:center;">
            ${
              remainingHearts > 0
                ? `<button type="button" class="btn btn-primary" id="btnRetryChase">🔄 TRY AGAIN!</button>
                   <button type="button" class="btn" id="btnFleeMaze">🗺 Back to Maze</button>`
                : `<button type="button" class="btn btn-gold" id="btnEnterHof">🏆 ENTER HALL OF FAME</button>`
            }
          </div>
        </div>
      </div>
    `;
    modalRoot.querySelector("#btnRetryChase")?.addEventListener("click", () => { modalRoot.innerHTML = ""; ctx.goChase(level.id, monsterObj, openingQuip); });
    modalRoot.querySelector("#btnFleeMaze")?.addEventListener("click", () => { modalRoot.innerHTML = ""; ctx.goMaze(level.id); });
    modalRoot.querySelector("#btnEnterHof")?.addEventListener("click", () => { modalRoot.innerHTML = ""; ctx.openHallOfFameEntryModal("caught", level); });
  }

  function drawArena(ts) {
    const t = ts / 1000;
    const dt = lastFrameTs ? Math.min(0.1, (ts - lastFrameTs) / 1000) : 0.016;
    lastFrameTs = ts;
    if (displayPenaltyPct < targetPenaltyPct) {
      displayPenaltyPct = Math.min(targetPenaltyPct, displayPenaltyPct + dt * 32);
    }
    const race = getRace();
    if (!finished && race.caught) handleCaught();

    const W = canvas.width, H = canvas.height, groundY = H - 36;
    gctx.fillStyle = level.palette.floorA;
    gctx.fillRect(0, 0, W, groundY);
    const scroll = (t * 85) % 48;
    gctx.fillStyle = level.palette.floorB;
    for (let x = -48; x < W + 48; x += 48) gctx.fillRect(x - scroll, 0, 22, groundY);
    gctx.fillStyle = level.palette.wallTop;
    gctx.fillRect(0, groundY, W, H - groundY);
    gctx.fillStyle = level.palette.wallStroke;
    gctx.fillRect(0, groundY, W, 3);

    const finishX = W - 76;
    gctx.fillStyle = "#1b2a4a";
    gctx.fillRect(finishX, groundY - 82, 5, 82);
    gctx.fillStyle = "#ffd94a";
    gctx.fillRect(finishX + 5, groundY - 82, 34, 24);
    drawStarIcon(gctx, finishX + 22, groundY - 70, 9);

    const startX = 185;
    const heroX = startX + (finishX - startX - 24) * (race.runnerPct / 100);
    const gap = Math.max(0, race.runnerPct - race.rawChaser);
    const chaserX = Math.max(46, heroX - Math.max(22, gap * 3.8 + 26));

    if (performance.now() < lungeUntil) {
      gctx.fillStyle = "#ef4444";
      for (let i = 0; i < 3; i++) {
        gctx.fillRect(chaserX - 54 - i * 8, groundY - 44 + i * 12, 22, 4);
      }
    }

    if (streak >= 2) {
      ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#a855f7"].forEach((c, i) => {
        gctx.fillStyle = c;
        gctx.fillRect(heroX - 42 - i * 8, groundY - 26 + i * 3, 28, 4);
      });
    }

    drawMonsterSprite(gctx, tpl, chaserX, groundY + 4, monsterObj.isBoss ? 78 : 66, { time: t, chasing: true });
    drawHeroSprite(gctx, hero, heroX, groundY + 4, 68, { time: t, mode: finished && !caughtState ? "cheer" : "run", dir: "right" });
    rafId = requestAnimationFrame(drawArena);
  }

  renderQuestion();
  rafId = requestAnimationFrame(drawArena);
  return () => { if (rafId) cancelAnimationFrame(rafId); };
}
