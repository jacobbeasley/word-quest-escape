import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { HEROES } from "../src/data/heroes.js";
import { LEVELS } from "../src/data/word-levels.js";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const COPY_DIRS = ["styles", "src", "assets"];
const COPY_FILES = ["favicon.svg", "LICENSE", "manifest.webmanifest"];

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out.sort();
}

function computeContentHash() {
  const hash = crypto.createHash("sha256");
  const targets = [
    path.join(ROOT, "index.html"),
    ...COPY_FILES.map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f)),
    ...COPY_DIRS.flatMap((d) => walkFiles(path.join(ROOT, d)))
  ];
  for (const file of targets) {
    hash.update(path.relative(ROOT, file).replace(/\\/g, "/"));
    hash.update(fs.readFileSync(file));
  }
  return hash.digest("hex").slice(0, 8);
}

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) copyRecursive(path.join(src, entry), path.join(dest, entry));
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function build() {
  const version = computeContentHash();
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });
  for (const dir of COPY_DIRS) copyRecursive(path.join(ROOT, dir), path.join(DIST, dir));
  for (const file of COPY_FILES) {
    const src = path.join(ROOT, file);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(DIST, file));
  }

  const distJsFiles = walkFiles(path.join(DIST, "src")).filter((f) => f.endsWith(".js"));
  for (const file of distJsFiles) {
    let code = fs.readFileSync(file, "utf8");
    code = code.replace(/(from\s+["'])(\.\.?\/[^"']+?\.js)(["'])/g, `$1$2?v=${version}$3`);
    fs.writeFileSync(file, code, "utf8");
  }

  let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  html = html.replace(/(href|src)="(\.\/(?:styles|src|favicon)[^"?]+)"/g, `$1="$2?v=${version}"`);
  html = html.replace("</head>", `  <script>window.__ASSET_VERSION__ = "${version}";</script>\n</head>`);
  fs.writeFileSync(path.join(DIST, "index.html"), html, "utf8");

  const jsFiles = distJsFiles.map((f) => `./${path.relative(DIST, f).replace(/\\/g, "/")}?v=${version}`);
  const visualAssets = [
    "./assets/sprites/npcs/dad.png",
    "./assets/sprites/npcs/mom.png",
    ...HEROES.flatMap((h) => [h.sprite, h.sheet].filter(Boolean)),
    ...LEVELS.flatMap((l) => [l.tileset, l.boss?.sprite, ...l.monsters.map((m) => m.sprite)].filter(Boolean))
  ];
  const precacheUrls = Array.from(new Set([
    "./", "./index.html", "./manifest.webmanifest",
    `./favicon.svg?v=${version}`, `./styles/main.css?v=${version}`, `./src/main.js?v=${version}`,
    "./assets/icons/icon-192.png", "./assets/icons/icon-512.png",
    ...jsFiles, ...visualAssets.map((u) => `${u}?v=${version}`)
  ]));

  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8")
    .replace(/__SW_VERSION__/g, version)
    .replace(/__PRECACHE_URLS__/g, JSON.stringify(precacheUrls));
  fs.writeFileSync(path.join(DIST, "sw.js"), sw, "utf8");
  fs.writeFileSync(path.join(DIST, ".nojekyll"), "", "utf8");

  const requiredAssets = [
    "./assets/music/menu.mp3", "./assets/music/chase.mp3", "./assets/music/boss.mp3", "./assets/music/victory.mp3",
    "./assets/icons/icon-192.png", "./assets/icons/icon-512.png",
    ...visualAssets, ...LEVELS.map((l) => l.bgm)
  ];
  const missing = requiredAssets.filter((rel) => !fs.existsSync(path.join(DIST, rel.replace(/^\.\//, ""))));
  if (missing.length > 0) {
    console.error("Missing assets:", missing);
    process.exit(1);
  }
  console.log(`Built abc-123-dash -> dist/ (v=${version}, verified ${requiredAssets.length} assets, precached ${precacheUrls.length} files)`);
}

build();
