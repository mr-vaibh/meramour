import type { Dir, Enemy, GameState, Vec2 } from "./types.js";
import { isBlocked } from "./movement.js";

const DIR_VEC: Record<Dir, Vec2> = {
  N: { x: 0, y: -1 },
  S: { x: 0, y: 1 },
  E: { x: 1, y: 0 },
  W: { x: -1, y: 0 },
};

function dirFrom(from: Vec2, to: Vec2): Dir | null {
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  if (dx === 1) return "E";
  if (dx === -1) return "W";
  if (dy === 1) return "S";
  if (dy === -1) return "N";
  return null;
}

function samePos(a: Vec2, b: Vec2): boolean {
  return a.x === b.x && a.y === b.y;
}

/**
 * Takes one step from `from` toward `to`, preferring whichever axis has
 * the larger remaining distance. Never steps into a wall/crate or onto
 * `avoid` (the player tile). Returns `from` unchanged if no step helps.
 */
function stepToward(
  state: GameState,
  from: Vec2,
  to: Vec2,
  avoid?: Vec2
): Vec2 {
  if (samePos(from, to)) return from;

  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  const distX = Math.abs(to.x - from.x);
  const distY = Math.abs(to.y - from.y);

  const tryAxes: Vec2[] = [];
  if (distX >= distY) {
    if (dx !== 0) tryAxes.push({ x: from.x + dx, y: from.y });
    if (dy !== 0) tryAxes.push({ x: from.x, y: from.y + dy });
  } else {
    if (dy !== 0) tryAxes.push({ x: from.x, y: from.y + dy });
    if (dx !== 0) tryAxes.push({ x: from.x + dx, y: from.y });
  }

  for (const p of tryAxes) {
    if (isBlocked(state, p)) continue;
    if (avoid && samePos(p, avoid)) continue;
    return p;
  }
  return from;
}

/**
 * Line-of-sight check. Casts a ray along the enemy's facing direction
 * up to `viewRange` tiles, stopping at walls/crates. Each step checks a
 * small 3-wide cone (center + two perpendicular neighbors) for the
 * player.
 */
export function canSeePlayer(state: GameState, enemy: Enemy): boolean {
  const v = DIR_VEC[enemy.facing];
  const perp: Vec2 =
    enemy.facing === "N" || enemy.facing === "S"
      ? { x: 1, y: 0 }
      : { x: 0, y: 1 };

  for (let step = 1; step <= enemy.viewRange; step++) {
    const center: Vec2 = {
      x: enemy.pos.x + v.x * step,
      y: enemy.pos.y + v.y * step,
    };
    if (isBlocked(state, center)) break;

    for (let p = -1; p <= 1; p++) {
      const cell: Vec2 = {
        x: center.x + perp.x * p,
        y: center.y + perp.y * p,
      };
      if (samePos(cell, state.player.pos)) return true;
    }
  }
  return false;
}

/**
 * Advances every enemy by one tick:
 *   1. LOS check → toggles alerted flag
 *   2. If alerted → chase player; else → walk toward next patrol waypoint
 *   3. Facing is updated from the actual movement vector
 *   4. On arriving at a waypoint, advance to the next (looping)
 *
 * Returns the same state reference if nothing changed so React can skip
 * rerenders on idle ticks.
 */
export function tickEnemies(state: GameState): GameState {
  let changed = false;

  const enemies = state.enemies.map((e): Enemy => {
    if (e.passive) return e;
    let next = e;

    // 1. vision
    const sees = canSeePlayer(state, next);
    if (sees !== next.alerted) {
      next = { ...next, alerted: sees };
      changed = true;
    }

    // 2. pick a target
    const target: Vec2 = next.alerted
      ? state.player.pos
      : next.patrol[next.patrolIdx] ?? next.pos;

    // 3. step
    const newPos = stepToward(state, next.pos, target, state.player.pos);
    if (!samePos(newPos, next.pos)) {
      const d = dirFrom(next.pos, newPos);
      next = { ...next, pos: newPos, facing: d ?? next.facing };
      changed = true;
    }

    // 4. advance waypoint on arrival
    if (!next.alerted) {
      const wp = next.patrol[next.patrolIdx];
      if (wp && samePos(next.pos, wp)) {
        next = {
          ...next,
          patrolIdx: (next.patrolIdx + 1) % next.patrol.length,
        };
        changed = true;
      }
    }

    return next;
  });

  if (!changed) return state;
  return { ...state, enemies };
}

/** True when any enemy has line of sight on the player. */
export function anyAlerted(state: GameState): boolean {
  return state.enemies.some((e) => e.alerted);
}
