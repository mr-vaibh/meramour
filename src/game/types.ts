/**
 * Core game types. Kept tiny and serializable so the future Git engine
 * (step 7) can snapshot GameState into commits without ceremony.
 */

export type TileKind = "floor" | "wall" | "crate" | "door";

export type Tile = { kind: TileKind };

export type Vec2 = { x: number; y: number };

export type Dir = "N" | "S" | "E" | "W";

export type Player = {
  id: "player";
  pos: Vec2;
  hp: number;
  facing: Dir;
};

/**
 * Hitscan visual trail. The shot itself is resolved instantly (damage,
 * kills, sound alert); the tracer just exists for a couple of ticks so
 * the player can see where the bullet went.
 */
export type Tracer = {
  path: Vec2[];
  ttl: number;
};

export type Enemy = {
  id: string;
  pos: Vec2;
  alerted: boolean;
  facing: Dir;
  viewRange: number;
  patrol: Vec2[];
  patrolIdx: number;
  /** Passive enemies (tutorial dummies) are skipped by AI and sound alerts. */
  passive?: boolean;
};

export type AllyStatus = "captive" | "freed" | "dead";

export type StoryFlags = {
  doorOpen: boolean;
  allyStatus: AllyStatus;
};

export type GameState = {
  width: number;
  height: number;
  /** tiles[y][x] */
  tiles: Tile[][];
  player: Player;
  enemies: Enemy[];
  tracers: Tracer[];
  /** Increments every time the player fires; shown in HUD. */
  shotsFired: number;
  /** Increments every time the player kills an enemy. */
  kills: number;
  /** Story state. Lives in GameState so it snapshots into commits. */
  storyFlags: StoryFlags;
  /** Static position of the captured ally. */
  allyPos: Vec2;
  /** Optional exit tile — used by the tutorial to mark the level-end pad. */
  exitPos?: Vec2;
};
