import type { Tile, GameState, Player, Enemy } from "./types.js";

/**
 * Chapter 1 :: Sector-7 infiltration.
 *
 * Logical grid is 64×16 tiles. Rendered at 2×2 chars per tile that is
 * 128 chars wide × 32 rows tall on screen.
 *
 *   spawn          guard room A          guard room B
 *   +-----+        +----------------+    +----------+
 *   | ᗩ   |======= |  ᘜ-1   ᘜ-2     |    |   ᘜ-3    |
 *   +--+--+        +-----+----------+    +-----+----+
 *      |                 |                     |
 *   +--+----+      open mid corridor (cover)
 *   |storage|=================+=========+
 *   +-------+                 |  ᘜ-4    |
 *                             |  ally?  |
 *                             +---------+
 */

const W = 64;
const H = 16;

function floor(): Tile {
  return { kind: "floor" };
}

export function buildSector7(): GameState {
  const tiles: Tile[][] = Array.from({ length: H }, () =>
    Array.from({ length: W }, () => floor())
  );

  const setWall = (x: number, y: number) => {
    tiles[y][x] = { kind: "wall" };
  };
  const setCrate = (x: number, y: number) => {
    tiles[y][x] = { kind: "crate" };
  };
  const setFloor = (x: number, y: number) => {
    tiles[y][x] = { kind: "floor" };
  };
  const setDoor = (x: number, y: number) => {
    tiles[y][x] = { kind: "door" };
  };

  // ============ outer walls ============
  for (let x = 0; x < W; x++) {
    setWall(x, 0);
    setWall(x, H - 1);
  }
  for (let y = 0; y < H; y++) {
    setWall(0, y);
    setWall(W - 1, y);
  }

  // ============ spawn room (top-left) ============
  // right wall x=17 (rows 1..7), bottom wall y=7 (cols 1..17)
  for (let y = 1; y <= 7; y++) setWall(17, y);
  for (let x = 1; x <= 17; x++) setWall(x, 7);
  setFloor(17, 4); // east doorway
  setFloor(8, 7); // south doorway
  // crates / cover
  setCrate(5, 3);
  setCrate(6, 3);
  setCrate(5, 4);
  setCrate(6, 4);
  setCrate(12, 5);
  setCrate(13, 5);

  // ============ storage room (bottom-left) ============
  // top wall y=8, right wall x=17
  for (let x = 1; x <= 17; x++) setWall(x, 8);
  for (let y = 9; y <= 14; y++) setWall(17, y);
  setFloor(8, 8); // north doorway (back into spawn)
  setFloor(17, 11); // east doorway
  // crate stacks
  setCrate(4, 10);
  setCrate(5, 10);
  setCrate(4, 11);
  setCrate(5, 11);
  setCrate(13, 11);
  setCrate(14, 11);
  setCrate(13, 12);
  setCrate(14, 12);
  setCrate(8, 13);
  setCrate(9, 13);

  // ============ guard room A (top center-right) ============
  // rectangle x=28..49, y=2..9
  for (let x = 28; x <= 49; x++) {
    setWall(x, 2);
    setWall(x, 9);
  }
  for (let y = 2; y <= 9; y++) {
    setWall(28, y);
    setWall(49, y);
  }
  setFloor(28, 5); // west doorway
  setFloor(35, 9); // south doorway — opens into the open mid-corridor
                    // (not x=38, which sits on the ally room top wall)
  // internal cover
  setCrate(33, 4);
  setCrate(34, 4);
  setCrate(45, 4);
  setCrate(46, 4);
  setCrate(33, 8);
  setCrate(34, 8);

  // ============ guard room B (top-far-right) ============
  // rectangle x=50..62, y=2..7 (right + top use outer wall)
  for (let x = 50; x <= 62; x++) {
    setWall(x, 2);
    setWall(x, 7);
  }
  for (let y = 2; y <= 7; y++) setWall(50, y);
  setFloor(56, 7); // south doorway
  setCrate(54, 4);
  setCrate(55, 4);
  setCrate(60, 5);

  // ============ ally room (bottom-right) ============
  // rectangle x=42..62, y=11..14 (right + bottom use outer)
  // shifted east/south so that row y=10 remains a continuous east-west
  // corridor connecting the spawn side to guard room B and the door.
  for (let x = 42; x <= 62; x++) setWall(x, 11);
  for (let y = 11; y <= 14; y++) setWall(42, y);
  setDoor(50, 11); // story-locked north door — opens via git commit
  // crates flanking the ally cell (inside the smaller ally room)
  setCrate(46, 12);
  setCrate(47, 12);
  setCrate(46, 13);
  setCrate(47, 13);
  setCrate(56, 13);
  setCrate(57, 13);

  // ============ scattered mid-corridor cover ============
  setCrate(22, 6);
  setCrate(23, 6);
  setCrate(24, 11);
  setCrate(25, 11);
  setCrate(31, 11);
  setCrate(32, 11);
  setCrate(20, 13);
  setCrate(21, 13);

  // ============ player ============
  const player: Player = {
    id: "player",
    pos: { x: 3, y: 3 },
    hp: 100,
    facing: "E",
  };

  // ============ enemies ============
  const enemies: Enemy[] = [
    {
      id: "guard-1",
      pos: { x: 30, y: 6 },
      alerted: false,
      facing: "E",
      viewRange: 6,
      patrol: [
        { x: 30, y: 6 },
        { x: 47, y: 6 },
      ],
      patrolIdx: 1,
    },
    {
      id: "guard-2",
      pos: { x: 47, y: 7 },
      alerted: false,
      facing: "W",
      viewRange: 6,
      patrol: [
        { x: 47, y: 7 },
        { x: 30, y: 7 },
      ],
      patrolIdx: 1,
    },
    {
      id: "guard-3",
      pos: { x: 52, y: 5 },
      alerted: false,
      facing: "E",
      viewRange: 5,
      patrol: [
        { x: 52, y: 5 },
        { x: 61, y: 5 },
      ],
      patrolIdx: 1,
    },
    {
      id: "guard-4",
      pos: { x: 22, y: 12 },
      alerted: false,
      facing: "E",
      viewRange: 6,
      patrol: [
        { x: 22, y: 12 },
        { x: 36, y: 12 },
      ],
      patrolIdx: 1,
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
    storyFlags: {
      doorOpen: false,
      allyStatus: "captive",
    },
    allyPos: { x: 54, y: 12 },
  };
}
