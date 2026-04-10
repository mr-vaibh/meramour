import type { Dir, GameState, Tracer, Vec2 } from "./types.js";

const DIR_VEC: Record<Dir, Vec2> = {
  N: { x: 0, y: -1 },
  S: { x: 0, y: 1 },
  E: { x: 1, y: 0 },
  W: { x: -1, y: 0 },
};

const SHOT_RANGE = 24;
/** Squared radius — sound alerts every enemy within sqrt(SOUND_R2). */
const SOUND_R2 = 12 * 12;

/**
 * Fires a hitscan bullet from the player along their facing direction.
 *
 * - Stops at the first wall, crate, or enemy
 * - If it hits an enemy, that enemy is removed and `kills` increments
 * - Spawns a short-lived tracer along the path so the player can see
 *   where the bullet went
 * - Plays a "sound" — every enemy within SOUND_R2 becomes alerted,
 *   even without line of sight
 */
export function fire(state: GameState): GameState {
  const v = DIR_VEC[state.player.facing];
  const path: Vec2[] = [];

  let cur: Vec2 = { x: state.player.pos.x, y: state.player.pos.y };
  let hitEnemyId: string | null = null;

  for (let i = 0; i < SHOT_RANGE; i++) {
    cur = { x: cur.x + v.x, y: cur.y + v.y };

    if (
      cur.x < 0 ||
      cur.y < 0 ||
      cur.x >= state.width ||
      cur.y >= state.height
    ) {
      break;
    }

    const t = state.tiles[cur.y][cur.x];
    if (t.kind === "wall" || t.kind === "crate") break;

    path.push({ x: cur.x, y: cur.y });

    const e = state.enemies.find(
      (en) => en.pos.x === cur.x && en.pos.y === cur.y
    );
    if (e) {
      hitEnemyId = e.id;
      break;
    }
  }

  const tracer: Tracer = { path, ttl: 2 };

  // Apply sound alert + remove dead enemy in one pass.
  const px = state.player.pos.x;
  const py = state.player.pos.y;
  const enemies = state.enemies
    .filter((e) => e.id !== hitEnemyId)
    .map((e) => {
      if (e.passive || e.alerted) return e;
      const dx = e.pos.x - px;
      const dy = e.pos.y - py;
      if (dx * dx + dy * dy <= SOUND_R2) {
        return { ...e, alerted: true };
      }
      return e;
    });

  return {
    ...state,
    enemies,
    tracers: [...state.tracers, tracer],
    shotsFired: state.shotsFired + 1,
    kills: state.kills + (hitEnemyId ? 1 : 0),
  };
}

/** Decrements every tracer's ttl and drops the dead ones. */
export function tickTracers(state: GameState): GameState {
  if (state.tracers.length === 0) return state;
  const tracers = state.tracers
    .map((t) => ({ ...t, ttl: t.ttl - 1 }))
    .filter((t) => t.ttl > 0);
  if (tracers.length === state.tracers.length) {
    // ttl decremented but nothing dropped — still need a new state ref so
    // React rerenders the fading tracer; return new tracers array.
    return { ...state, tracers };
  }
  return { ...state, tracers };
}
