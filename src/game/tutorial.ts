import type { Enemy, GameState, Player, Tile, Vec2 } from "./types.js";

/**
 * Tutorial level — small sandbox that teaches every mechanic in order.
 *
 *   spawn    run lane    dummy   door   exit
 *    ᗩ       →→→→→      ☹      ▐▌    EX
 *                                      IT
 */

const W = 34;
const H = 11;

export const TUTORIAL_EXIT: Vec2 = { x: 30, y: 5 };

export function buildTutorial(): GameState {
  const tiles: Tile[][] = Array.from({ length: H }, () =>
    Array.from({ length: W }, () => ({ kind: "floor" as const }))
  );

  const setWall = (x: number, y: number) => {
    tiles[y][x] = { kind: "wall" };
  };
  const setDoor = (x: number, y: number) => {
    tiles[y][x] = { kind: "door" };
  };
  const setCrate = (x: number, y: number) => {
    tiles[y][x] = { kind: "crate" };
  };

  // outer walls
  for (let x = 0; x < W; x++) {
    setWall(x, 0);
    setWall(x, H - 1);
  }
  for (let y = 0; y < H; y++) {
    setWall(0, y);
    setWall(W - 1, y);
  }

  // splitter wall at x=22 with the locked tutorial door at the middle
  for (let y = 1; y <= 9; y++) setWall(22, y);
  setDoor(22, 5);

  // decorative cover near the spawn zone
  setCrate(6, 3);
  setCrate(7, 3);
  setCrate(6, 7);
  setCrate(7, 7);

  const player: Player = {
    id: "player",
    pos: { x: 3, y: 5 },
    hp: 100,
    facing: "E",
  };

  // A stationary dummy target to teach the Shoot step. Passive = AI won't
  // tick it and sound alerts won't wake it up.
  const enemies: Enemy[] = [
    {
      id: "dummy",
      pos: { x: 15, y: 5 },
      alerted: false,
      facing: "W",
      viewRange: 0,
      patrol: [{ x: 15, y: 5 }],
      patrolIdx: 0,
      passive: true,
    },
  ];

  return {
    width: W,
    height: H,
    tiles,
    player,
    enemies,
    tracers: [],
    shotsFired: 0,
    kills: 0,
    storyFlags: { doorOpen: false, allyStatus: "captive" },
    allyPos: { x: -1, y: -1 }, // offscreen — tutorial has no ally
    exitPos: TUTORIAL_EXIT,
  };
}
