import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { GAME_CONFIG } from "../src/config.js";
import { LEVELS, generateWordQuestion } from "../src/data/word-levels.js";
import { generateLevelMaze, findPath } from "../src/maze-gen.js";
import { createProfile, loadState, setResumeScene, addHallOfFameEntry, STORAGE_KEY } from "../src/storage.js";
import { computeWordRaceState, WRONG_ANSWER_PENALTY_PCT } from "../src/screens/word-chase-screen.js";

function makeMemStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

test("same-origin isolation guard: unique storageKey, cachePrefix, and manifest id", () => {
  assert.equal(GAME_CONFIG.storageKey, "wqe_game_state_v1");
  assert.equal(STORAGE_KEY, "wqe_game_state_v1");
  assert.equal(GAME_CONFIG.cachePrefix, "wqe-pwa-");
  const manifest = JSON.parse(fs.readFileSync(path.resolve("manifest.webmanifest"), "utf8"));
  assert.equal(manifest.id, "/word-quest-escape/");
  const sw = fs.readFileSync(path.resolve("sw.js"), "utf8");
  assert.ok(sw.includes('const CACHE_PREFIX = "wqe-pwa-"'));
});

test("all 7 Word Quest worlds have valid mazes, sprites, 10+ quips, and valid questions", () => {
  assert.equal(LEVELS.length, 7);
  for (const lvl of LEVELS) {
    const maze = generateLevelMaze(lvl, 5511);
    const p = findPath(maze.grid, maze.w, maze.h, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
    assert.ok(p && p.length > 0, `Exit unreachable in ${lvl.id}`);
    for (const m of [...lvl.monsters, lvl.boss]) {
      assert.ok(m.quips.length >= 10);
      assert.ok(m.defeatQuips.length >= 4);
      assert.ok(fs.existsSync(path.resolve(m.sprite)), `Missing sprite ${m.sprite}`);
    }
    for (let i = 0; i < 8; i++) {
      const q = generateWordQuestion(lvl.id);
      assert.ok(q.prompt && q.spoken && q.answer);
      assert.ok(q.choices.includes(q.answer));
      assert.equal(new Set(q.choices).size, q.choices.length);
    }
  }
});

test("profile & Hall of Fame storage", () => {
  const mem = makeMemStorage();
  const { profile } = createProfile("Rosie", "rosie", mem, 777);
  setResumeScene({ screen: "maze", profileId: profile.id, levelId: "cvc" }, mem);
  assert.equal(loadState(mem).resumeScene.screen, "maze");
  addHallOfFameEntry({ name: "Rosie", heroId: "rosie", stars: 25, levelReached: 7, levelName: "Storybook Keep", outcome: "victory" }, mem);
  assert.equal(loadState(mem).hallOfFame[0].stars, 25);
});

test("picture/listening levels do not reveal the answer word in prompt text, while still speaking it", () => {
  for (const id of ["cvc", "blends", "sight"]) {
    for (let i = 0; i < 20; i++) {
      const q = generateWordQuestion(id);
      const wordRe = new RegExp(`\\b${q.answer}\\b`, "i");
      assert.equal(
        wordRe.test(q.prompt),
        false,
        `Prompt "${q.prompt}" should not reveal answer "${q.answer}" in ${id}`
      );
      assert.ok(q.spoken.toLowerCase().includes(q.answer.toLowerCase()), `Spoken TTS should still say "${q.answer}"`);
    }
  }
});

test("wrong answers advance the monster closer and can catch the player", () => {
  const base = computeWordRaceState({ solved: 0, needed: 5, elapsedSec: 2, paceSec: 60, penaltyPct: 0 });
  const after1 = computeWordRaceState({ solved: 0, needed: 5, elapsedSec: 2, paceSec: 60, penaltyPct: WRONG_ANSWER_PENALTY_PCT });
  const after3 = computeWordRaceState({ solved: 0, needed: 5, elapsedSec: 2, paceSec: 60, penaltyPct: WRONG_ANSWER_PENALTY_PCT * 3 });
  assert.ok(after1.rawChaser > base.rawChaser, "1 wrong answer must move monster closer");
  assert.equal(after1.caught, false, "1 wrong answer should not immediately catch player");
  assert.equal(after3.caught, true, "3 wrong answers at start should let the monster catch up");
});

test("level 3 magice rhyme questions use 4-letter Magic-E distractors and sample varied rhymes", () => {
  let checked = 0;
  const rhymeAnswers = new Set();
  for (let i = 0; i < 120; i++) {
    const q = generateWordQuestion("magice");
    if (q.prompt.startsWith("Which word rhymes")) {
      checked++;
      rhymeAnswers.add(q.answer);
      const distractors = q.choices.filter((c) => c !== q.answer);
      assert.equal(distractors.length, 3);
      for (const d of distractors) {
        assert.equal(d.length, 4, `Distractor "${d}" should be a 4-letter Magic-E word`);
      }
    }
  }
  assert.ok(checked >= 15, "Expected at least 15 rhyme questions");
  assert.ok(rhymeAnswers.size > 14, `Expected varied rhymes beyond rhymes[0], got ${rhymeAnswers.size}`);
});
