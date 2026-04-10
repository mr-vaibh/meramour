import type { AllyStatus, Dir, TileKind } from "../game/types.js";

/**
 * Each tile in the logical grid renders as a 2-char wide × 2-row tall
 * sprite. This is the cheapest way to give the world some "resolution"
 * without leaving the terminal.
 *
 * All sprite strings MUST be exactly 2 single-width characters.
 */
export type Sprite = {
  rows: [string, string];
  color?: string;
  bold?: boolean;
  dim?: boolean;
};

export const SPRITE_W = 2;
export const SPRITE_H = 2;

export const TILE_SPRITES: Record<TileKind, Sprite> = {
  floor: {
    rows: [" ·", "· "],
    color: "blackBright",
    dim: true,
  },
  wall: {
    rows: ["██", "██"],
    color: "gray",
  },
  crate: {
    rows: ["┌┐", "└┘"],
    color: "yellow",
    bold: true,
  },
  door: {
    rows: ["▐▌", "▐▌"],
    color: "cyan",
    bold: true,
  },
};

export const TRACER_SPRITE: Sprite = {
  rows: ["••", "••"],
  color: "yellowBright",
  bold: true,
};

export const DOOR_OPEN_SPRITE: Sprite = {
  rows: ["╴ ", " ╶"],
  color: "cyan",
  dim: true,
};

export const EXIT_SPRITE: Sprite = {
  rows: ["EX", "IT"],
  color: "greenBright",
  bold: true,
};

export function allySprite(status: AllyStatus): Sprite {
  switch (status) {
    case "captive":
      return {
        rows: ["☹‼", "╨╨"],
        color: "yellowBright",
        bold: true,
      };
    case "freed":
      return {
        rows: ["☻♥", "╨╨"],
        color: "magentaBright",
        bold: true,
      };
    case "dead":
      return {
        rows: ["☠ ", "╳╳"],
        color: "gray",
        dim: true,
      };
  }
}

/**
 * Player sprite — face on top row pointing in `facing` direction,
 * legs (╨╨) on the bottom row.
 */
export function playerSprite(facing: Dir): Sprite {
  const top: Record<Dir, string> = {
    E: "☻▶",
    W: "◀☻",
    N: "▲☻",
    S: "☻▼",
  };
  return {
    rows: [top[facing], "╨╨"],
    color: "greenBright",
    bold: true,
  };
}

/**
 * Guard sprite — frowny face when patrolling, skull + warning when
 * alerted.
 */
export function enemySprite(facing: Dir, alerted: boolean): Sprite {
  const patrolTop: Record<Dir, string> = {
    E: "☹▸",
    W: "◂☹",
    N: "▴☹",
    S: "☹▾",
  };
  const alertTop: Record<Dir, string> = {
    E: "☠▶",
    W: "◀☠",
    N: "▲☠",
    S: "☠▼",
  };
  return {
    rows: [alerted ? alertTop[facing] : patrolTop[facing], "╨╨"],
    color: alerted ? "redBright" : "red",
    bold: alerted,
  };
}
