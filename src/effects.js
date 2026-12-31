import { gameAudio } from "./audio.js";

/**
 * Animated Star Accumulation & Confetti Celebration Effects.
 */
export function launchFlyingStar(a, b, c, d, e) {
  let startX, startY, endX, endY, onLand, targetEl = null;
  if (typeof a === "number" && typeof b === "number") {
    startX = a;
    startY = b;
    endX = typeof c === "number" ? c : window.innerWidth - 100;
    endY = typeof d === "number" ? d : 24;
    onLand = typeof e === "function" ? e : typeof c === "function" ? c : null;
  } else {
    onLand = typeof c === "function" ? c : null;
    targetEl = b && typeof b.getBoundingClientRect === "function" ? b : null;
    const destRect = targetEl
      ? b.getBoundingClientRect()
      : { left: window.innerWidth - 120, top: 20, width: 40, height: 24 };
    startX = a ? a.left + a.width / 2 : window.innerWidth / 2;
    startY = a ? a.top + a.height / 2 : window.innerHeight * 0.35;
    endX = destRect.left + destRect.width / 2;
    endY = destRect.top + destRect.height / 2;
  }
  if (typeof document === "undefined") {
    if (onLand) onLand();
    return;
  }

  const star = document.createElement("div");
  star.className = "flying-star";
  star.textContent = "★";
  star.style.left = `${startX}px`;
  star.style.top = `${startY}px`;
  document.body.appendChild(star);

  gameAudio.playStarWhoosh();
  spawnSparkleBurst(startX, startY, 12);

  const duration = 760;
  const startTime = performance.now();
  const ctrlX = (startX + endX) / 2 + (startX > endX ? -70 : 70);
  const ctrlY = Math.min(startY, endY) - 90;

  function step(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const ease = 1 - Math.pow(1 - t, 3);
    const inv = 1 - ease;
    const x = inv * inv * startX + 2 * inv * ease * ctrlX + ease * ease * endX;
    const y = inv * inv * startY + 2 * inv * ease * ctrlY + ease * ease * endY;
    const scale = 1.6 - ease * 0.65;
    star.style.left = `${x}px`;
    star.style.top = `${y}px`;
    star.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(2)}) rotate(${Math.round(ease * 360)}deg)`;
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      star.remove();
      gameAudio.playStarDing();
      spawnSparkleBurst(endX, endY, 10);
      if (targetEl) {
        targetEl.classList.remove("hud-star-pop");
        void targetEl.offsetWidth;
        targetEl.classList.add("hud-star-pop");
      }
      if (onLand) onLand();
    }
  }
  requestAnimationFrame(step);
}

export function spawnSparkleBurst(x, y, count = 16) {
  if (typeof document === "undefined") return;
  const colors = ["#ffd94a", "#ff8fab", "#63b3ed", "#7ae582", "#ffffff"];
  for (let i = 0; i < count; i++) {
    const p = document.createElement("div");
    p.className = "pixel-particle";
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.background = colors[i % colors.length];
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const dist = 36 + Math.random() * 68;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 14;
    p.style.setProperty("--dx", `${dx.toFixed(1)}px`);
    p.style.setProperty("--dy", `${dy.toFixed(1)}px`);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 650);
  }
}

export function launchConfettiShower(count = 42) {
  if (typeof document === "undefined") return;
  const colors = ["#ffd94a", "#ff6b8b", "#4fd1c5", "#63b3ed", "#9f7aea", "#7ae582"];
  for (let i = 0; i < count; i++) {
    const c = document.createElement("div");
    c.className = "pixel-confetti";
    c.style.left = `${Math.random() * 100}vw`;
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = `${(Math.random() * 0.5).toFixed(2)}s`;
    c.style.animationDuration = `${(1.2 + Math.random() * 0.9).toFixed(2)}s`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 2400);
  }
}
