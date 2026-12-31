/**
 * Seeded Procedural Maze Generator, BFS Placement & Shortest-Path Finder.
 * Tiles: 0 = floor, 1 = wall, 2 = exit, 3 = decorative prop (solid)
 */

export function mulberry32(seed) {
  let a = (Number(seed) || 1) >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(baseSeed, str) {
  let h = (Number(baseSeed) || 1337) >>> 0;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 2654435761) >>> 0;
  }
  return h || 1;
}

const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0]
];

export function isWalkable(grid, w, h, x, y) {
  if (x < 0 || y < 0 || x >= w || y >= h) return false;
  const t = grid[y * w + x];
  return t === 0 || t === 2;
}

export function bfsDistances(grid, w, h, startX, startY) {
  const dist = new Int32Array(w * h).fill(-1);
  if (!isWalkable(grid, w, h, startX, startY)) return dist;
  const q = [[startX, startY]];
  dist[startY * w + startX] = 0;
  let head = 0;
  while (head < q.length) {
    const [cx, cy] = q[head++];
    const d = dist[cy * w + cx];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (isWalkable(grid, w, h, nx, ny) && dist[ny * w + nx] === -1) {
        dist[ny * w + nx] = d + 1;
        q.push([nx, ny]);
      }
    }
  }
  return dist;
}

export function findPath(grid, w, h, startX, startY, goalX, goalY, maxSteps = w * h) {
  if (startX === goalX && startY === goalY) return [];
  if (!isWalkable(grid, w, h, goalX, goalY)) return null;
  const parent = new Int32Array(w * h).fill(-1);
  const startIdx = startY * w + startX;
  const goalIdx = goalY * w + goalX;
  parent[startIdx] = startIdx;
  const q = [startIdx];
  let head = 0;
  let found = false;

  while (head < q.length && head < w * h) {
    const cur = q[head++];
    if (cur === goalIdx) {
      found = true;
      break;
    }
    const cx = cur % w;
    const cy = (cur / w) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!isWalkable(grid, w, h, nx, ny)) continue;
      const nIdx = ny * w + nx;
      if (parent[nIdx] === -1) {
        parent[nIdx] = cur;
        q.push(nIdx);
      }
    }
  }
  if (!found) return null;

  const path = [];
  let cur = goalIdx;
  while (cur !== startIdx && path.length < maxSteps) {
    path.push({ x: cur % w, y: (cur / w) | 0 });
    cur = parent[cur];
  }
  path.reverse();
  return path;
}

export function generateLevelMaze(levelDef, profileSeed) {
  const w = levelDef.mazeW % 2 === 1 ? levelDef.mazeW : levelDef.mazeW + 1;
  const h = levelDef.mazeH % 2 === 1 ? levelDef.mazeH : levelDef.mazeH + 1;
  const rand = mulberry32(hashSeed(profileSeed, levelDef.id));

  // Start filled with walls (1)
  const grid = new Array(w * h).fill(1);
  const start = { x: 1, y: 1 };
  grid[start.y * w + start.x] = 0;

  // Iterative recursive backtracker
  const stack = [[start.x, start.y]];
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const neighbors = [];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx * 2;
      const ny = cy + dy * 2;
      if (nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && grid[ny * w + nx] === 1) {
        neighbors.push([nx, ny, cx + dx, cy + dy]);
      }
    }
    if (neighbors.length > 0) {
      const pick = neighbors[Math.floor(rand() * neighbors.length)];
      grid[pick[3] * w + pick[2]] = 0;
      grid[pick[1] * w + pick[0]] = 0;
      stack.push([pick[0], pick[1]]);
    } else {
      stack.pop();
    }
  }

  // Braiding pass: open ~18% of interior dead-end walls to create fun RPG loops
  for (let y = 1; y < h - 1; y += 2) {
    for (let x = 1; x < w - 1; x += 2) {
      if (grid[y * w + x] !== 0) continue;
      let openCount = 0;
      const closedWalls = [];
      for (const [dx, dy] of DIRS) {
        const wx = x + dx;
        const wy = y + dy;
        const ox = x + dx * 2;
        const oy = y + dy * 2;
        if (grid[wy * w + wx] === 0) openCount++;
        else if (ox > 0 && oy > 0 && ox < w - 1 && oy < h - 1 && grid[oy * w + ox] === 0) {
          closedWalls.push([wx, wy]);
        }
      }
      if (openCount === 1 && closedWalls.length > 0 && rand() < 0.22) {
        const [wx, wy] = closedWalls[Math.floor(rand() * closedWalls.length)];
        grid[wy * w + wx] = 0;
      }
    }
  }

  // Compute BFS distances from start
  const dist = bfsDistances(grid, w, h, start.x, start.y);
  let exit = { x: w - 2, y: h - 2 };
  let maxDist = -1;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const d = dist[y * w + x];
      if (d > maxDist) {
        maxDist = d;
        exit = { x, y };
      }
    }
  }
  grid[exit.y * w + exit.x] = 2;

  // Place Boss on an open tile adjacent to Exit (or closest high-distance tile)
  const usedTiles = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  let bossTile = null;
  for (const [dx, dy] of DIRS) {
    const bx = exit.x + dx;
    const by = exit.y + dy;
    if (grid[by * w + bx] === 0 && !usedTiles.has(`${bx},${by}`)) {
      bossTile = { x: bx, y: by };
      break;
    }
  }
  if (!bossTile) {
    // Fallback to second farthest tile
    let bestD = -1;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const key = `${x},${y}`;
        if (grid[y * w + x] === 0 && !usedTiles.has(key) && dist[y * w + x] > bestD) {
          bestD = dist[y * w + x];
          bossTile = { x, y };
        }
      }
    }
  }
  usedTiles.add(`${bossTile.x},${bossTile.y}`);

  // Collect candidate tiles for regular monsters spread across distance bands
  const candidates = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const d = dist[y * w + x];
      if (grid[y * w + x] === 0 && d >= 4 && !usedTiles.has(`${x},${y}`)) {
        candidates.push({ x, y, d });
      }
    }
  }
  candidates.sort((a, b) => a.d - b.d);

  const regularCount = Math.max(1, (levelDef.monsterCount || 3) - 1);
  const monsters = [];

  for (let i = 0; i < regularCount; i++) {
    const bandStart = Math.floor((i / regularCount) * candidates.length);
    const bandEnd = Math.max(bandStart + 1, Math.floor(((i + 1) / regularCount) * candidates.length));
    const slice = candidates.slice(bandStart, bandEnd).filter((c) => !usedTiles.has(`${c.x},${c.y}`));
    const chosen = slice.length
      ? slice[Math.floor(rand() * slice.length)]
      : candidates.find((c) => !usedTiles.has(`${c.x},${c.y}`));
    if (!chosen) continue;
    usedTiles.add(`${chosen.x},${chosen.y}`);
    const template = levelDef.monsters[i % levelDef.monsters.length];
    const wpmStep = regularCount > 1 ? Math.round(((levelDef.bossWpm - levelDef.baseWpm) * i) / regularCount) : 0;
    monsters.push({
      uid: `${levelDef.id}_m${i + 1}`,
      templateId: template.id,
      name: template.name,
      isBoss: false,
      wpm: levelDef.baseWpm + wpmStep,
      x: chosen.x,
      y: chosen.y,
      homeX: chosen.x,
      homeY: chosen.y
    });
  }

  // Add Boss guarding exit
  monsters.push({
    uid: `${levelDef.id}_boss`,
    templateId: levelDef.boss.id,
    name: levelDef.boss.name,
    isBoss: true,
    wpm: levelDef.bossWpm,
    x: bossTile.x,
    y: bossTile.y,
    homeX: bossTile.x,
    homeY: bossTile.y
  });

  // Scatter cute decorative floor props (stored separately so they never block reachability)
  const props = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (grid[y * w + x] === 1 && rand() < 0.14) {
        // Mark select wall tiles with themed decorative motifs
        props.push({ x, y, kind: Math.floor(rand() * 3) });
      }
    }
  }

  return {
    levelId: levelDef.id,
    w,
    h,
    grid,
    start,
    exit,
    monsters,
    props
  };
}
