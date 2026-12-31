/**
 * PWA installation & Service Worker helper.
 */

let deferredPrompt = null;
let installed = false;
const listeners = new Set();

export function isRunningAsPwa() {
  if (typeof window === "undefined") return false;
  return (
    installed ||
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    window.navigator?.standalone === true
  );
}

export function isMobileDevice() {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const coarse = window.matchMedia?.("(pointer: coarse)").matches;
  return Boolean(coarse || /Android|iPhone|iPad|iPod/i.test(ua) || window.innerWidth <= 840);
}

export function isIosSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
}

export function isLaunchedFromArcade() {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search || "");
    if (params.get("from") === "arcade" || (document.referrer || "").includes("/family-quest-arcade")) {
      window.sessionStorage?.setItem("fqa_from_arcade", "1");
      return true;
    }
    return window.sessionStorage?.getItem("fqa_from_arcade") === "1";
  } catch {
    return false;
  }
}

export function canShowArcadeReturnButton() {
  return !isRunningAsPwa() || isLaunchedFromArcade();
}

export function canShowMobileInstallButton() {
  if (isRunningAsPwa()) return false;
  if (!isMobileDevice()) return false;
  return Boolean(deferredPrompt || isIosSafari());
}

export function hasNativeInstallPrompt() {
  return Boolean(deferredPrompt);
}

export async function triggerPwaInstall() {
  if (!deferredPrompt) return { outcome: "unavailable" };
  deferredPrompt.prompt();
  const choice = await deferredPrompt.userChoice;
  deferredPrompt = null;
  if (choice?.outcome === "accepted") installed = true;
  notify();
  return choice || { outcome: "dismissed" };
}

export function onPwaStateChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}

export function initPwa() {
  if (typeof window === "undefined") return;
  isLaunchedFromArcade();
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
    notify();
  });
  if ("serviceWorker" in navigator && window.location?.protocol?.startsWith("http")) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hadController && !reloading) {
        reloading = true;
        window.location.reload();
      }
    });
    navigator.serviceWorker
      .register("./sw.js", { scope: "./", updateViaCache: "none" })
      .then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") reg.update().catch(() => {});
        });
      })
      .catch(() => {});
  }
}
