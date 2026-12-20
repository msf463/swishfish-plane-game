// SwishFish Maze Wars — Deterministic Flow-Field Pathfinding & Anti-Block Validation
// 4-directional orthogonal grid movement prevents diagonal corner-squeezing (WC3 Line Tower Wars rules).

import { GRID_COLS, GRID_ROWS, TILE } from './constants.js';

export const DIRS = [
  { dc: 0, dr: 1 },  // down (preferred toward goal)
  { dc: -1, dr: 0 }, // left
  { dc: 1, dr: 0 },  // right
  { dc: 0, dr: -1 }, // up
];

export function idxOf(col, row) {
  return row * GRID_COLS + col;
}

export function inBounds(col, row) {
  return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
}

/**
 * Returns true if an attacker can walk through (col, row).
 * Walkable tiles are EMPTY, SPAWN, and GOAL — provided no tower occupies the tile.
 */
export function isWalkable(staticGrid, towerOccupancy, col, row, extraBlockCol = -1, extraBlockRow = -1) {
  if (!inBounds(col, row)) return false;
  if (col === extraBlockCol && row === extraBlockRow) return false;
  const t = staticGrid[row][col];
  if (t === TILE.ROCK || t === TILE.CURRENT) return false;
  if (towerOccupancy[idxOf(col, row)]) return false;
  return true;
}

/**
 * Computes a reverse BFS/Dijkstra distance field from all GOAL tiles.
 * Returns { dist: Int16Array, nextCol: Int8Array, nextRow: Int8Array, goalTiles: Array }.
 * Unreachable tiles have dist = -1.
 */
export function computeFlowField(staticGrid, towerOccupancy, extraBlockCol = -1, extraBlockRow = -1) {
  const total = GRID_COLS * GRID_ROWS;
  const dist = new Int16Array(total);
  dist.fill(-1);

  const nextCol = new Int8Array(total);
  const nextRow = new Int8Array(total);
  nextCol.fill(-1);
  nextRow.fill(-1);

  // Ring queue for fast zero-allocation-churn BFS
  const queue = new Int16Array(total);
  let head = 0;
  let tail = 0;

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (staticGrid[r][c] === TILE.GOAL) {
        const i = idxOf(c, r);
        dist[i] = 0;
        nextCol[i] = c;
        nextRow[i] = r;
        queue[tail++] = i;
      }
    }
  }

  while (head < tail) {
    const cur = queue[head++];
    const cc = cur % GRID_COLS;
    const cr = (cur - cc) / GRID_COLS;
    const nextDist = dist[cur] + 1;

    for (let d = 0; d < 4; d++) {
      const nc = cc + DIRS[d].dc;
      const nr = cr + DIRS[d].dr;
      if (!isWalkable(staticGrid, towerOccupancy, nc, nr, extraBlockCol, extraBlockRow)) continue;
      const ni = idxOf(nc, nr);
      if (dist[ni] === -1) {
        dist[ni] = nextDist;
        nextCol[ni] = cc;
        nextRow[ni] = cr;
        queue[tail++] = ni;
      }
    }
  }

  return { dist, nextCol, nextRow };
}

/**
 * Extracts a clean tile-by-tile path from a starting tile (startCol, startRow) to Goal using the flow field.
 */
export function extractPath(flowField, startCol, startRow) {
  const { dist, nextCol, nextRow } = flowField;
  if (!inBounds(startCol, startRow)) return null;
  let c = startCol;
  let r = startRow;
  let i = idxOf(c, r);
  if (dist[i] < 0) return null;

  const path = [{ col: c, row: r }];
  const maxSteps = GRID_COLS * GRID_ROWS;
  for (let step = 0; step < maxSteps; step++) {
    if (dist[i] === 0) break;
    const nc = nextCol[i];
    const nr = nextRow[i];
    if (nc < 0 || nr < 0 || (nc === c && nr === r)) break;
    c = nc;
    r = nr;
    i = idxOf(c, r);
    path.push({ col: c, row: r });
  }
  return path;
}

/**
 * Builds visual preview paths from representative spawn entrances to Goal.
 * On single-spawn maps returns 1 path (from center spawn); on dual-spawn maps returns 2 paths.
 */
export function extractSpawnPreviewPaths(staticGrid, flowField, spawnGroups) {
  const paths = [];
  for (const group of spawnGroups) {
    if (!group || group.length === 0) continue;
    // Pick the spawn tile in this group with valid path closest to group center
    const mid = group[Math.floor(group.length / 2)];
    const p = extractPath(flowField, mid.col, mid.row);
    if (p) paths.push(p);
  }
  return paths;
}

/**
 * CRITICAL Anti-Block Validator.
 * Validates placing a tower at (col, row):
 *  1. In bounds, EMPTY tile (not obstacle, not spawn, not goal), no existing tower.
 *  2. No active attacker currently inside (col, row) (prevents trapping/teleporting units).
 *  3. After hypothetically blocking (col, row), EVERY spawn tile still reaches Goal.
 *  4. After hypothetically blocking (col, row), EVERY active attacker's tile still reaches Goal.
 *
 * Returns { valid, reason, flowField?, previewPaths?, pathLength? }
 */
export function validateTowerPlacement(staticGrid, towerOccupancy, attackers, spawnTiles, spawnGroups, col, row) {
  if (!inBounds(col, row)) {
    return { valid: false, reason: 'Out of bounds' };
  }
  const tileType = staticGrid[row][col];
  if (tileType === TILE.SPAWN) {
    return { valid: false, reason: 'Cannot build on Spawn Zone!' };
  }
  if (tileType === TILE.GOAL) {
    return { valid: false, reason: 'Cannot build on Goal Line!' };
  }
  if (tileType === TILE.BOOST) {
    return { valid: false, reason: 'Cannot build on Speed Boost!' };
  }
  if (tileType === TILE.HEAL) {
    return { valid: false, reason: 'Cannot build on Healing Spring!' };
  }
  if (tileType !== TILE.EMPTY && tileType !== TILE.POWER) {
    return { valid: false, reason: 'Unbuildable Terrain!' };
  }
  if (towerOccupancy[idxOf(col, row)]) {
    return { valid: false, reason: 'Tile Occupied!' };
  }

  // Prevent placing directly on top of a live attacker
  for (let k = 0; k < attackers.length; k++) {
    const u = attackers[k];
    const uc = Math.floor(u.x);
    const ur = Math.floor(u.y);
    if (uc === col && ur === row) {
      return { valid: false, reason: 'Unit Passing Through!' };
    }
    // Also check unit bounding overlap so a unit half-stepping into the tile isn't wedged
    if (Math.abs(u.x - (col + 0.5)) < 0.52 && Math.abs(u.y - (row + 0.5)) < 0.52) {
      return { valid: false, reason: 'Unit Passing Through!' };
    }
  }

  // Recompute flow field with hypothetical tower placed
  const flowField = computeFlowField(staticGrid, towerOccupancy, col, row);

  // Check ALL spawn tiles can still reach Goal
  let totalSpawnDist = 0;
  for (let s = 0; s < spawnTiles.length; s++) {
    const sp = spawnTiles[s];
    const d = flowField.dist[idxOf(sp.col, sp.row)];
    if (d < 0) {
      return { valid: false, reason: 'Cannot Block Path!' };
    }
    totalSpawnDist += d;
  }

  // Check EVERY active attacker can still reach Goal
  for (let k = 0; k < attackers.length; k++) {
    const u = attackers[k];
    const uc = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(u.x)));
    const ur = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(u.y)));
    if (flowField.dist[idxOf(uc, ur)] < 0) {
      return { valid: false, reason: 'Cannot Trap Units!' };
    }
  }

  const previewPaths = extractSpawnPreviewPaths(staticGrid, flowField, spawnGroups);
  const avgDist = spawnTiles.length > 0 ? Math.round(totalSpawnDist / spawnTiles.length) : 0;

  return {
    valid: true,
    reason: '',
    flowField,
    previewPaths,
    pathLength: avgDist,
  };
}

/**
 * Helper to compute average path length from all spawn tiles to Goal for a given flow field.
 */
export function getAveragePathLength(flowField, spawnTiles) {
  if (!spawnTiles.length) return 0;
  let sum = 0;
  for (let i = 0; i < spawnTiles.length; i++) {
    const d = flowField.dist[idxOf(spawnTiles[i].col, spawnTiles[i].row)];
    if (d < 0) return -1;
    sum += d;
  }
  return Math.round(sum / spawnTiles.length);
}
