import type { AllyStatus, GameState } from "../game/types.js";
import type { Commit, CommitId, Repo } from "./types.js";

/**
 * Deep-clones a GameState so a snapshot inside a commit can never be
 * mutated by the live world (or vice versa). Cheap because the world
 * is small.
 */
export function snapshot(s: GameState): GameState {
  return {
    width: s.width,
    height: s.height,
    tiles: s.tiles.map((row) => row.map((t) => ({ ...t }))),
    player: { ...s.player, pos: { ...s.player.pos } },
    enemies: s.enemies.map((e) => ({
      ...e,
      pos: { ...e.pos },
      patrol: e.patrol.map((p) => ({ ...p })),
    })),
    tracers: s.tracers.map((t) => ({
      ...t,
      path: t.path.map((p) => ({ ...p })),
    })),
    shotsFired: s.shotsFired,
    kills: s.kills,
    storyFlags: { ...s.storyFlags },
    allyPos: { ...s.allyPos },
  };
}

let counter = 0;
function nextId(): CommitId {
  counter += 1;
  const rand = Math.random().toString(16).slice(2, 8);
  return `${rand}${counter.toString(16).padStart(2, "0")}`.slice(0, 7);
}

export function initRepo(state: GameState): Repo {
  const id = nextId();
  const root: Commit = {
    id,
    parents: [],
    message: "init :: meramour online",
    timestamp: Date.now(),
    snapshot: snapshot(state),
  };
  return {
    commits: new Map([[id, root]]),
    branches: new Map([["main", id]]),
    head: "main",
  };
}

export function commitState(
  repo: Repo,
  state: GameState,
  message: string
): Repo {
  const parentId = repo.branches.get(repo.head);
  if (!parentId) throw new Error(`HEAD branch missing: ${repo.head}`);

  const id = nextId();
  const c: Commit = {
    id,
    parents: [parentId],
    message,
    timestamp: Date.now(),
    snapshot: snapshot(state),
  };

  const commits = new Map(repo.commits);
  commits.set(id, c);
  const branches = new Map(repo.branches);
  branches.set(repo.head, id);

  return { ...repo, commits, branches };
}

export type BranchResult =
  | { ok: true; repo: Repo }
  | { ok: false; error: string };

export function createBranch(repo: Repo, name: string): BranchResult {
  if (repo.branches.has(name)) {
    return { ok: false, error: `branch '${name}' already exists` };
  }
  const headCommit = repo.branches.get(repo.head);
  if (!headCommit) return { ok: false, error: `HEAD missing` };

  const branches = new Map(repo.branches);
  branches.set(name, headCommit);
  return { ok: true, repo: { ...repo, branches } };
}

export type CheckoutResult =
  | { ok: true; repo: Repo; state: GameState }
  | { ok: false; error: string };

export function checkoutBranch(repo: Repo, name: string): CheckoutResult {
  const tipId = repo.branches.get(name);
  if (!tipId) return { ok: false, error: `branch '${name}' does not exist` };
  const commit = repo.commits.get(tipId);
  if (!commit) return { ok: false, error: `commit ${tipId} missing` };
  return {
    ok: true,
    repo: { ...repo, head: name },
    state: snapshot(commit.snapshot),
  };
}

export type MergeResult =
  | { kind: "ok"; repo: Repo; state: GameState; fastForward: boolean }
  | { kind: "error"; error: string }
  | {
      kind: "conflict";
      otherBranch: string;
      ours: AllyStatus;
      theirs: AllyStatus;
    };

/**
 * Walks ancestry of `id` and returns true if `target` is found.
 */
function isAncestor(repo: Repo, target: CommitId, id: CommitId): boolean {
  const seen = new Set<CommitId>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === target) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    const c = repo.commits.get(cur);
    if (c) stack.push(...c.parents);
  }
  return false;
}

/**
 * Step 7+8 merge:
 *   - if other is ancestor of HEAD → already merged, no-op
 *   - if HEAD is ancestor of other → fast-forward HEAD to other
 *   - if both branches have decided ally_status differently → conflict
 *     (caller must call merge() again with `resolution`)
 *   - otherwise → create a merge commit. Snapshot is whichever side
 *     made a non-default decision (or `theirs` by default).
 */
export function merge(
  repo: Repo,
  otherName: string,
  resolution?: "ours" | "theirs"
): MergeResult {
  if (otherName === repo.head) {
    return { kind: "error", error: `cannot merge '${otherName}' into itself` };
  }
  const otherId = repo.branches.get(otherName);
  if (!otherId) {
    return { kind: "error", error: `branch '${otherName}' does not exist` };
  }
  const headId = repo.branches.get(repo.head);
  if (!headId) return { kind: "error", error: `HEAD missing` };

  if (isAncestor(repo, otherId, headId)) {
    return {
      kind: "error",
      error: `'${otherName}' is already merged into '${repo.head}'`,
    };
  }

  const headCommit = repo.commits.get(headId)!;
  const otherCommit = repo.commits.get(otherId)!;

  // fast-forward
  if (isAncestor(repo, headId, otherId)) {
    const branches = new Map(repo.branches);
    branches.set(repo.head, otherId);
    return {
      kind: "ok",
      repo: { ...repo, branches },
      state: snapshot(otherCommit.snapshot),
      fastForward: true,
    };
  }

  // ===== conflict detection on ally_status =====
  const ours = headCommit.snapshot.storyFlags.allyStatus;
  const theirs = otherCommit.snapshot.storyFlags.allyStatus;

  let chosen: GameState;
  if (ours !== theirs && ours !== "captive" && theirs !== "captive") {
    if (!resolution) {
      return { kind: "conflict", otherBranch: otherName, ours, theirs };
    }
    chosen =
      resolution === "ours"
        ? snapshot(headCommit.snapshot)
        : snapshot(otherCommit.snapshot);
  } else if (ours === "captive" && theirs !== "captive") {
    chosen = snapshot(otherCommit.snapshot);
  } else if (theirs === "captive" && ours !== "captive") {
    chosen = snapshot(headCommit.snapshot);
  } else {
    // both default or identical — take theirs by convention
    chosen = snapshot(otherCommit.snapshot);
  }

  // create the merge commit
  const id = nextId();
  const c: Commit = {
    id,
    parents: [headId, otherId],
    message:
      resolution
        ? `merge '${otherName}' into ${repo.head} (resolved ally_status=${resolution})`
        : `merge branch '${otherName}' into ${repo.head}`,
    timestamp: Date.now(),
    snapshot: snapshot(chosen),
  };
  const commits = new Map(repo.commits);
  commits.set(id, c);
  const branches = new Map(repo.branches);
  branches.set(repo.head, id);

  return {
    kind: "ok",
    repo: { ...repo, commits, branches },
    state: chosen,
    fastForward: false,
  };
}

/**
 * Returns commits reachable from HEAD, newest first.
 */
export function listLog(repo: Repo): Commit[] {
  const headId = repo.branches.get(repo.head);
  if (!headId) return [];
  const seen = new Set<CommitId>();
  const out: Commit[] = [];
  const stack = [headId];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const c = repo.commits.get(id);
    if (!c) continue;
    out.push(c);
    for (const p of c.parents) stack.push(p);
  }
  return out.sort((a, b) => b.timestamp - a.timestamp);
}
