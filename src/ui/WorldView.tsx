import { Box, Text } from "ink";
import type { GameState, Vec2 } from "../game/types.js";
import {
  DOOR_OPEN_SPRITE,
  EXIT_SPRITE,
  TILE_SPRITES,
  TRACER_SPRITE,
  allySprite,
  enemySprite,
  playerSprite,
  type Sprite,
} from "./sprites.js";

/**
 * A single rendered cell in the visual buffer. Stored as individual
 * characters so overlay passes (speech bubbles, etc.) can stomp on top
 * of the world painted underneath.
 */
type Cell = {
  ch: string;
  color?: string;
  bold?: boolean;
  dim?: boolean;
};

export type SpeechBubble = {
  /** Entity position in LOGICAL tile coordinates. */
  pos: Vec2;
  text: string;
  color: string;
};

type Props = {
  state: GameState;
  bubbles?: SpeechBubble[];
};

function spriteAt(
  state: GameState,
  x: number,
  y: number,
  tracerCells: Set<string>
): Sprite {
  if (state.player.pos.x === x && state.player.pos.y === y) {
    return playerSprite(state.player.facing);
  }
  for (const e of state.enemies) {
    if (e.pos.x === x && e.pos.y === y) {
      return enemySprite(e.facing, e.alerted);
    }
  }
  if (state.allyPos.x === x && state.allyPos.y === y) {
    return allySprite(state.storyFlags.allyStatus);
  }
  if (state.exitPos && state.exitPos.x === x && state.exitPos.y === y) {
    return EXIT_SPRITE;
  }
  if (tracerCells.has(`${x},${y}`)) return TRACER_SPRITE;
  const tile = state.tiles[y][x];
  if (tile.kind === "door" && state.storyFlags.doorOpen) {
    return DOOR_OPEN_SPRITE;
  }
  return TILE_SPRITES[tile.kind];
}

function blankBuffer(w: number, h: number): Cell[][] {
  const buf: Cell[][] = [];
  for (let y = 0; y < h; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < w; x++) row.push({ ch: " " });
    buf.push(row);
  }
  return buf;
}

function writeCell(
  buf: Cell[][],
  x: number,
  y: number,
  cell: Cell
): void {
  if (y < 0 || y >= buf.length) return;
  if (x < 0 || x >= buf[0].length) return;
  buf[y][x] = cell;
}

function writeStr(
  buf: Cell[][],
  x: number,
  y: number,
  s: string,
  color: string,
  bold: boolean
): void {
  for (let i = 0; i < s.length; i++) {
    writeCell(buf, x + i, y, { ch: s[i], color, bold });
  }
}

/**
 * Draws an opaque comic-style speech bubble above (or below, if there
 * isn't room above) a speaker at `pos`. Every cell the bubble touches
 * completely overrides whatever was painted there — walls, crates,
 * floor, enemies — so the bubble reads cleanly regardless of
 * background.
 */
function drawBubble(buf: Cell[][], bubble: SpeechBubble): void {
  const W = buf[0].length;

  // Visual coordinates of the speaker's 2×2 sprite.
  const sx = bubble.pos.x * 2;
  const sy = bubble.pos.y * 2;
  const speakerTop = sy;
  const speakerBottom = sy + 1;

  // Bubble geometry.
  const text = bubble.text;
  const bubbleW = text.length + 4; // 2 border cols + 1 space padding each side
  const bodyH = 3; // top border · text · bottom border

  // Prefer above the speaker; fall back to below if clipped.
  let bodyTop = speakerTop - 1 - bodyH;
  let tailY = speakerTop - 1;
  let tailUp = false;

  if (bodyTop < 0) {
    bodyTop = speakerBottom + 2;
    tailY = speakerBottom + 1;
    tailUp = true;
  }

  // Center bubble horizontally on the speaker, then clamp.
  let bubbleX = Math.floor(sx + 1 - bubbleW / 2);
  if (bubbleX < 0) bubbleX = 0;
  if (bubbleX + bubbleW > W) bubbleX = W - bubbleW;

  // Fully paint every cell in the bubble footprint — *opaque*.
  const color = bubble.color;
  const tl = "╭";
  const tr = "╮";
  const bl = "╰";
  const br = "╯";
  const h = "─";
  const v = "│";

  // Top border
  writeCell(buf, bubbleX, bodyTop, {
    ch: tl,
    color,
    bold: true,
  });
  for (let i = 1; i < bubbleW - 1; i++) {
    writeCell(buf, bubbleX + i, bodyTop, {
      ch: h,
      color,
      bold: true,
    });
  }
  writeCell(buf, bubbleX + bubbleW - 1, bodyTop, {
    ch: tr,
    color,
    bold: true,
  });

  // Text row — left border · space · text · space · right border
  writeCell(buf, bubbleX, bodyTop + 1, {
    ch: v,
    color,
    bold: true,
  });
  for (let i = 1; i < bubbleW - 1; i++) {
    writeCell(buf, bubbleX + i, bodyTop + 1, { ch: " " });
  }
  writeStr(buf, bubbleX + 2, bodyTop + 1, text, "white", true);
  writeCell(buf, bubbleX + bubbleW - 1, bodyTop + 1, {
    ch: v,
    color,
    bold: true,
  });

  // Bottom border
  writeCell(buf, bubbleX, bodyTop + 2, {
    ch: bl,
    color,
    bold: true,
  });
  for (let i = 1; i < bubbleW - 1; i++) {
    writeCell(buf, bubbleX + i, bodyTop + 2, {
      ch: h,
      color,
      bold: true,
    });
  }
  writeCell(buf, bubbleX + bubbleW - 1, bodyTop + 2, {
    ch: br,
    color,
    bold: true,
  });

  // Tail — single char pointing at the speaker. Clamp to the body so
  // the tail never floats off the edge of the bubble.
  const rawTailX = sx;
  const tailX = Math.max(
    bubbleX + 1,
    Math.min(bubbleX + bubbleW - 2, rawTailX)
  );
  writeCell(buf, tailX, tailY, {
    ch: tailUp ? "▲" : "▼",
    color,
    bold: true,
  });
}

/**
 * Emits one row as a single <Text> containing minimal-count colored
 * spans — adjacent cells with identical styling are merged into one
 * span so Ink has fewer nodes to diff.
 */
function renderRow(row: Cell[], key: number): JSX.Element {
  const spans: JSX.Element[] = [];
  let curColor = row[0].color;
  let curBold = row[0].bold;
  let curDim = row[0].dim;
  let curText = row[0].ch;
  let k = 0;

  const flush = () => {
    spans.push(
      <Text key={k++} color={curColor} bold={curBold} dimColor={curDim}>
        {curText}
      </Text>
    );
  };

  for (let i = 1; i < row.length; i++) {
    const c = row[i];
    if (c.color === curColor && c.bold === curBold && c.dim === curDim) {
      curText += c.ch;
    } else {
      flush();
      curColor = c.color;
      curBold = c.bold;
      curDim = c.dim;
      curText = c.ch;
    }
  }
  flush();

  return <Text key={key}>{spans}</Text>;
}

export default function WorldView({ state, bubbles }: Props) {
  const W = state.width * 2;
  const H = state.height * 2;

  const buf = blankBuffer(W, H);

  const tracerCells = new Set<string>();
  for (const t of state.tracers) {
    for (const p of t.path) tracerCells.add(`${p.x},${p.y}`);
  }

  // Pass 1 — paint the world.
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      const sp = spriteAt(state, x, y, tracerCells);
      const vx = x * 2;
      const vy = y * 2;
      buf[vy][vx] = {
        ch: sp.rows[0][0],
        color: sp.color,
        bold: sp.bold,
        dim: sp.dim,
      };
      buf[vy][vx + 1] = {
        ch: sp.rows[0][1],
        color: sp.color,
        bold: sp.bold,
        dim: sp.dim,
      };
      buf[vy + 1][vx] = {
        ch: sp.rows[1][0],
        color: sp.color,
        bold: sp.bold,
        dim: sp.dim,
      };
      buf[vy + 1][vx + 1] = {
        ch: sp.rows[1][1],
        color: sp.color,
        bold: sp.bold,
        dim: sp.dim,
      };
    }
  }

  // Pass 2 — overlay opaque speech bubbles.
  if (bubbles) {
    for (const b of bubbles) drawBubble(buf, b);
  }

  // Emit.
  const rows: JSX.Element[] = [];
  for (let y = 0; y < H; y++) {
    rows.push(renderRow(buf[y], y));
  }

  return <Box flexDirection="column">{rows}</Box>;
}
