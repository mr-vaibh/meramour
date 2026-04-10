import type { AllyStatus, GameState } from "../game/types.js";
import { applyStoryEffects } from "../game/story.js";
import type { LogEntry } from "../ui/CommandBar.js";
import { parse } from "./parser.js";
import {
  checkoutBranch,
  commitState,
  createBranch,
  listLog,
  merge,
} from "./repo.js";
import type { Repo } from "./types.js";

export type PendingMerge = {
  otherBranch: string;
  ours: AllyStatus;
  theirs: AllyStatus;
};

export type DispatchResult = {
  repo: Repo;
  state: GameState;
  lines: LogEntry[];
  pendingMerge?: PendingMerge | null;
};

const HELP_LINES: LogEntry[] = [
  { kind: "info", text: "git status                  current branch + HEAD" },
  { kind: "info", text: "git log                     recent commits" },
  { kind: "info", text: 'git commit -m "msg"        snapshot game state' },
  { kind: "info", text: "git branch                  list branches" },
  { kind: "info", text: "git branch <name>           create branch" },
  { kind: "info", text: "git checkout <name>         switch branch" },
  { kind: "info", text: "git merge <name>            merge branch into HEAD" },
  { kind: "info", text: "" },
  { kind: "info", text: "story commit messages:" },
  { kind: "info", text: '  "open door"               unlocks the ally room' },
  { kind: "info", text: '  "free ally"               (must be adjacent)' },
  { kind: "info", text: '  "kill ally"               (must be adjacent)' },
  { kind: "info", text: "" },
  { kind: "info", text: "level commands (not git):" },
  { kind: "info", text: "  tutorial                  start training sim" },
  { kind: "info", text: "  mission                   load sector-7 fresh" },
  { kind: "info", text: "  restart                   restart current level" },
  { kind: "info", text: "" },
  { kind: "info", text: "save commands (not git):" },
  { kind: "info", text: "  save                      write session to disk" },
  { kind: "info", text: "  load                      restore from disk" },
  { kind: "info", text: "  new-game                  delete save + reset" },
];

export function dispatch(
  input: string,
  state: GameState,
  repo: Repo
): DispatchResult {
  const cmd = parse(input);

  switch (cmd.kind) {
    case "error":
      return { repo, state, lines: [{ kind: "err", text: cmd.message }] };

    case "help":
      return { repo, state, lines: HELP_LINES };

    case "init":
      return {
        repo,
        state,
        lines: [
          {
            kind: "info",
            text: `meramour already initialized · HEAD ${repo.head}`,
          },
        ],
      };

    case "status": {
      const tip = repo.branches.get(repo.head)!;
      return {
        repo,
        state,
        lines: [
          { kind: "ok", text: `on branch ${repo.head}` },
          { kind: "info", text: `HEAD ${tip}` },
          {
            kind: "info",
            text: `${repo.commits.size} commit(s) · ${repo.branches.size} branch(es)`,
          },
          {
            kind: "info",
            text: `door=${state.storyFlags.doorOpen ? "open" : "locked"} · ally=${state.storyFlags.allyStatus}`,
          },
        ],
      };
    }

    case "log": {
      const commits = listLog(repo);
      const tip = repo.branches.get(repo.head)!;
      const lines: LogEntry[] = [
        {
          kind: "ok",
          text: `${commits.length} commit(s) reachable from ${repo.head}`,
        },
      ];
      for (const c of commits.slice(0, 6)) {
        const marker = c.id === tip ? "*" : "·";
        const isMerge = c.parents.length === 2 ? " (merge)" : "";
        lines.push({
          kind: "info",
          text: `${marker} ${c.id}  ${c.message}${isMerge}`,
        });
      }
      return { repo, state, lines };
    }

    case "commit": {
      // 1. apply story side-effects to the live state
      const story = applyStoryEffects(state, cmd.message);
      if (story.blocked) {
        return { repo, state, lines: story.lines };
      }
      // 2. snapshot post-story state into a new commit
      const newRepo = commitState(repo, story.state, cmd.message);
      const newId = newRepo.branches.get(newRepo.head)!;
      return {
        repo: newRepo,
        state: story.state,
        lines: [
          { kind: "ok", text: `[${newRepo.head} ${newId}] ${cmd.message}` },
          ...story.lines,
        ],
      };
    }

    case "branch": {
      if (!cmd.name) {
        const lines: LogEntry[] = [];
        for (const [name] of repo.branches) {
          lines.push({
            kind: "info",
            text: `${name === repo.head ? "*" : " "} ${name}`,
          });
        }
        return { repo, state, lines };
      }
      const result = createBranch(repo, cmd.name);
      if (!result.ok) {
        return { repo, state, lines: [{ kind: "err", text: result.error }] };
      }
      return {
        repo: result.repo,
        state,
        lines: [
          {
            kind: "ok",
            text: `branch '${cmd.name}' created at ${repo.branches.get(repo.head)}`,
          },
        ],
      };
    }

    case "checkout": {
      const result = checkoutBranch(repo, cmd.name);
      if (!result.ok) {
        return { repo, state, lines: [{ kind: "err", text: result.error }] };
      }
      return {
        repo: result.repo,
        state: result.state,
        lines: [
          { kind: "ok", text: `switched to branch '${cmd.name}'` },
          { kind: "info", text: "world state restored from snapshot" },
        ],
      };
    }

    case "merge": {
      const result = merge(repo, cmd.name);
      if (result.kind === "error") {
        return { repo, state, lines: [{ kind: "err", text: result.error }] };
      }
      if (result.kind === "conflict") {
        return {
          repo,
          state,
          lines: [
            { kind: "err", text: `CONFLICT (ally_status)` },
            {
              kind: "err",
              text: `<<<<<<< ${repo.head} ── ally: ${result.ours}`,
            },
            {
              kind: "err",
              text: `>>>>>>> ${cmd.name} ── ally: ${result.theirs}`,
            },
            {
              kind: "info",
              text: "press [1] keep ours · [2] take theirs · [esc] abort",
            },
          ],
          pendingMerge: {
            otherBranch: cmd.name,
            ours: result.ours,
            theirs: result.theirs,
          },
        };
      }
      return {
        repo: result.repo,
        state: result.state,
        lines: [
          {
            kind: "ok",
            text: result.fastForward
              ? `fast-forwarded ${repo.head} → ${cmd.name}`
              : `merged '${cmd.name}' into ${repo.head}`,
          },
        ],
      };
    }
  }
}

/**
 * Re-runs `merge` after the player has chosen a side in the conflict
 * resolver. Returns the same shape as a normal dispatch.
 */
export function resolveConflict(
  repo: Repo,
  state: GameState,
  pending: PendingMerge,
  choice: "ours" | "theirs"
): DispatchResult {
  const result = merge(repo, pending.otherBranch, choice);
  if (result.kind === "error") {
    return {
      repo,
      state,
      lines: [{ kind: "err", text: result.error }],
      pendingMerge: null,
    };
  }
  if (result.kind === "conflict") {
    // shouldn't happen because we passed a resolution, but handle defensively
    return {
      repo,
      state,
      lines: [{ kind: "err", text: "still conflicting — try again" }],
      pendingMerge: pending,
    };
  }
  return {
    repo: result.repo,
    state: result.state,
    lines: [
      {
        kind: "ok",
        text: `resolved · used ${choice} (ally=${
          choice === "ours" ? pending.ours : pending.theirs
        })`,
      },
      {
        kind: "ok",
        text: `merged '${pending.otherBranch}' into ${repo.head}`,
      },
    ],
    pendingMerge: null,
  };
}
