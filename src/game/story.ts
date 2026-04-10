import type { GameState } from "./types.js";
import type { LogEntry } from "../ui/CommandBar.js";

const RE_OPEN_DOOR = /\bopen\s*door\b/i;
const RE_FREE_ALLY = /\b(free|save|rescue)\s*(the\s*)?ally\b/i;
const RE_KILL_ALLY = /\b(kill|leave|abandon|sacrifice)\s*(the\s*)?ally\b/i;

export type StoryEffect = {
  state: GameState;
  lines: LogEntry[];
  /** When true, dispatch must abort the commit and surface only `lines`. */
  blocked?: boolean;
};

function adjacentToAlly(state: GameState): boolean {
  const dx = Math.abs(state.player.pos.x - state.allyPos.x);
  const dy = Math.abs(state.player.pos.y - state.allyPos.y);
  return dx <= 1 && dy <= 1;
}

/**
 * Inspects the commit message and applies any story side-effects to the
 * GameState. Returns the (possibly mutated) state plus log lines that
 * narrate what just happened.
 *
 * Three story triggers exist:
 *   - "open door"          opens the locked north door of the ally room
 *   - "free|save|rescue ally"   ally → freed   (proximity required)
 *   - "kill|leave|abandon ally" ally → dead    (proximity required)
 */
export function applyStoryEffects(
  state: GameState,
  message: string
): StoryEffect {
  const lines: LogEntry[] = [];
  let next = state;

  if (RE_OPEN_DOOR.test(message)) {
    if (next.storyFlags.doorOpen) {
      lines.push({ kind: "info", text: "story · door is already open" });
    } else {
      next = {
        ...next,
        storyFlags: { ...next.storyFlags, doorOpen: true },
      };
      lines.push({ kind: "ok", text: "story · the locked door slides open" });
    }
  }

  if (RE_FREE_ALLY.test(message)) {
    if (!adjacentToAlly(next)) {
      return {
        state: next,
        lines: [
          {
            kind: "err",
            text: "story · you must stand next to the ally to free them",
          },
        ],
        blocked: true,
      };
    }
    next = {
      ...next,
      storyFlags: { ...next.storyFlags, allyStatus: "freed" },
    };
    lines.push({ kind: "ok", text: "story · the ally is free" });
  }

  if (RE_KILL_ALLY.test(message)) {
    if (!adjacentToAlly(next)) {
      return {
        state: next,
        lines: [
          {
            kind: "err",
            text: "story · you must stand next to the ally for that",
          },
        ],
        blocked: true,
      };
    }
    next = {
      ...next,
      storyFlags: { ...next.storyFlags, allyStatus: "dead" },
    };
    lines.push({ kind: "err", text: "story · the ally is dead" });
  }

  return { state: next, lines };
}
