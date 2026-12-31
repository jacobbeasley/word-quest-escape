import { GAME_CONFIG } from "./config.js";
import { LEVELS } from "./data/word-levels.js";
import { generateLevelMaze } from "./maze-gen.js";

export const STORAGE_KEY = GAME_CONFIG.storageKey;
export const MAX_HEARTS = 3;

function getStore(customStorage) {
  if (customStorage) return customStorage;
  if (typeof globalThis !== "undefined" && globalThis.localStorage) return globalThis.localStorage;
  return null;
}

export function defaultState() {
  return {
    version: 1,
    activeProfileId: null,
    resumeScene: { screen: "home" },
    settings: {
      sfxMuted: false,
      bgmEnabled: false,
      voiceEnabled: GAME_CONFIG.defaultVoiceEnabled,
      friendlyPace: GAME_CONFIG.defaultFriendlyPace,
      showDpad: "auto"
    },
    profiles: [],
    hallOfFame: []
  };
}

export function loadState(customStorage) {
  const store = getStore(customStorage);
  if (!store) return defaultState();
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    return {
      ...base,
      ...parsed,
      resumeScene: parsed.resumeScene || { screen: "home" },
      settings: { ...base.settings, ...(parsed.settings || {}) },
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      hallOfFame: Array.isArray(parsed.hallOfFame) ? parsed.hallOfFame : []
    };
  } catch {
    return defaultState();
  }
}

export function saveState(state, customStorage) {
  const store = getStore(customStorage);
  if (!store) return state;
  try { store.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  return state;
}

export function setResumeScene(scene, customStorage) {
  const state = loadState(customStorage);
  state.resumeScene = scene || { screen: "home" };
  saveState(state, customStorage);
  return state;
}

export function buildAllProfileMazes(seed) {
  const levels = {};
  LEVELS.forEach((lvl, idx) => {
    const maze = generateLevelMaze(lvl, seed);
    levels[lvl.id] = {
      unlocked: idx === 0,
      completed: false,
      levelStars: 0,
      monsterStars: 0,
      bestAcc: 0,
      clearedMonsterIds: [],
      exploredTiles: [`${maze.start.x},${maze.start.y}`],
      playerTile: { ...maze.start },
      maze
    };
  });
  return levels;
}

export function getOrHydrateMaze(profile, levelId) {
  const lvl = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
  const lv = profile.levels?.[lvl.id];
  if (lv && lv.maze && Array.isArray(lv.maze.grid)) return lv.maze;
  return generateLevelMaze(lvl, profile.seed);
}

export function recomputeProfileTotals(profile) {
  let totalStars = 0;
  let highestLevel = 1;
  LEVELS.forEach((lvl, idx) => {
    const lv = profile.levels?.[lvl.id];
    if (!lv) return;
    totalStars += Number(lv.monsterStars || 0) + Number(lv.levelStars || 0);
    if (lv.unlocked) highestLevel = Math.max(highestLevel, idx + 1);
  });
  profile.totalStars = totalStars;
  profile.highestLevel = highestLevel;
  return profile;
}

export function createProfile(name, heroId, customStorage, explicitSeed = null) {
  const state = loadState(customStorage);
  const cleanName = String(name || "Runner").trim().slice(0, 18) || "Runner";
  const seed = explicitSeed ?? Math.floor(Math.random() * 90000000 + 100000);
  const levels = buildAllProfileMazes(seed);
  const firstMaze = levels[LEVELS[0].id].maze;
  const profile = {
    id: `prof_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    name: cleanName,
    heroId: heroId || "leona",
    seed,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    hearts: MAX_HEARTS,
    totalStars: 0,
    highestLevel: 1,
    questFinished: false,
    activeSession: { levelId: LEVELS[0].id, playerTile: { ...firstMaze.start } },
    levels
  };
  state.profiles.unshift(profile);
  state.activeProfileId = profile.id;
  saveState(state, customStorage);
  return { state, profile };
}

export function getActiveProfile(state) {
  return state?.profiles?.find((p) => p.id === state.activeProfileId) || null;
}

export function selectProfile(profileId, customStorage) {
  const state = loadState(customStorage);
  if (state.profiles.some((p) => p.id === profileId)) {
    state.activeProfileId = profileId;
    saveState(state, customStorage);
  }
  return state;
}

export function deleteProfile(profileId, customStorage) {
  const state = loadState(customStorage);
  state.profiles = state.profiles.filter((p) => p.id !== profileId);
  if (state.activeProfileId === profileId) state.activeProfileId = state.profiles[0]?.id || null;
  if (state.resumeScene?.profileId === profileId) state.resumeScene = { screen: "home" };
  saveState(state, customStorage);
  return state;
}

function appendFamilyStarEvent(profile, prevStars, gameId, activity, customStorage) {
  const delta = Number(profile.totalStars || 0) - Number(prevStars || 0);
  if (delta <= 0) return;
  const ts = new Date().toISOString();
  if (!Array.isArray(profile.starHistory)) profile.starHistory = [];
  profile.starHistory.push({ ts, delta, totalAfter: profile.totalStars, activity: activity || "Quest Milestone" });
  if (profile.starHistory.length > 150) profile.starHistory = profile.starHistory.slice(-150);
  const store = customStorage || (typeof globalThis !== "undefined" ? globalThis.localStorage : null);
  if (!store) return;
  try {
    const raw = store.getItem("fqa_star_ledger_v1");
    const parsed = raw ? JSON.parse(raw) : [];
    const arr = Array.isArray(parsed) ? parsed : [];
    arr.push({
      ts,
      player: profile.name || "Player",
      heroId: profile.heroId || "erica",
      gameId,
      delta,
      totalAfter: profile.totalStars,
      activity: activity || "Quest Milestone"
    });
    store.setItem("fqa_star_ledger_v1", JSON.stringify(arr.slice(-600)));
  } catch {}
}

export function updateProfile(profileId, updater, customStorage) {
  const state = loadState(customStorage);
  const profile = state.profiles.find((p) => p.id === profileId);
  if (!profile) return { state, profile: null };
  const prevStars = Number(profile.totalStars || 0);
  updater(profile, state);
  profile.updatedAt = new Date().toISOString();
  recomputeProfileTotals(profile);
  const act = profile.activeSession?.levelId ? `World: ${profile.activeSession.levelId}` : "Maze Quest";
  appendFamilyStarEvent(profile, prevStars, "word-quest-escape", act, customStorage);
  saveState(state, customStorage);
  return { state, profile };
}

export function updateSettings(patch, customStorage) {
  const state = loadState(customStorage);
  state.settings = { ...state.settings, ...patch };
  saveState(state, customStorage);
  return state;
}

export function resetProfileQuest(profileId, customStorage, explicitSeed = null) {
  return updateProfile(profileId, (profile) => {
    const seed = explicitSeed ?? Math.floor(Math.random() * 90000000 + 100000);
    profile.seed = seed;
    profile.hearts = MAX_HEARTS;
    profile.questFinished = false;
    profile.levels = buildAllProfileMazes(seed);
    const firstMaze = profile.levels[LEVELS[0].id].maze;
    profile.activeSession = { levelId: LEVELS[0].id, playerTile: { ...firstMaze.start } };
  }, customStorage);
}

export function addHallOfFameEntry(entry, customStorage) {
  const state = loadState(customStorage);
  const record = {
    id: `hof_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    name: String(entry.name || "Runner").trim().slice(0, 18) || "Runner",
    heroId: entry.heroId || "leona",
    stars: Math.max(0, Number(entry.stars || 0)),
    levelReached: Number(entry.levelReached || 1),
    levelName: String(entry.levelName || "Nursery Blocks"),
    outcome: entry.outcome === "victory" ? "victory" : "caught",
    date: new Date().toISOString()
  };
  state.hallOfFame.push(record);
  state.hallOfFame.sort((a, b) => (b.stars - a.stars) || (b.levelReached - a.levelReached));
  state.hallOfFame = state.hallOfFame.slice(0, 50);
  saveState(state, customStorage);
  return { state, record };
}

export function getHallOfFame(customStorage) {
  return loadState(customStorage).hallOfFame;
}
