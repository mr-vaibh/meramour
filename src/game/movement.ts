import type { Dir, GameState, Vec2 } from "./types.js";

function dirOf(dx: number, dy: number): Dir | null {
  if (dx > 0) return "E";
  if (dx < 0) return "W";
  if (dy > 0) return "S";
  if (dy < 0) return "N";
  return null;
}

/**
 * Returns true if the given tile cannot be entered (wall, crate, or
 * out-of-bounds). Enemies are not treated as blockers here — that's a
 * combat concern for step 5.
 */
export function isBlocked(state: GameState, pos: Vec2): boolean {
  if (pos.x < 0 || pos.y < 0) return true;
  if (pos.x >= state.width || pos.y >= state.height) return true;
  const t = state.tiles[pos.y][pos.x];
  if (t.kind === "wall" || t.kind === "crate") return true;
  if (t.kind === "door" && !state.storyFlags.doorOpen) return true;
  return false;
}

/**
 * Attempts to move the player by (dx, dy). Walking steps 1 tile,
 * running steps up to 2 tiles — but stops early on collision so you
 * can't tunnel through walls.
 *
 * Returns the *same* state reference if nothing moved, so React can
 * skip rerenders cheaply.
 */
export function movePlayer(
  state: GameState,
  dx: number,
  dy: number,
  running: boolean
): GameState {
  const steps = running ? 2 : 1;
  let { x, y } = state.player.pos;

  for (let i = 0; i < steps; i++) {
    const nx = x + dx;
    const ny = y + dy;
    if (isBlocked(state, { x: nx, y: ny })) break;
    x = nx;
    y = ny;
  }

  // Even if we couldn't move (wall), still rotate the player to face the
  // direction they tried to walk — that way shooting works against walls
  // too.
  const facing = dirOf(dx, dy) ?? state.player.facing;

  if (x === state.player.pos.x && y === state.player.pos.y) {
    if (facing === state.player.facing) return state;
    return { ...state, player: { ...state.player, facing } };
  }

  return {
    ...state,
    player: { ...state.player, pos: { x, y }, facing },
  };
}
