import type { GameState } from "../game/types.js";

export type CommitId = string;

export type Commit = {
  id: CommitId;
  /** 0 parents = root, 1 = normal, 2 = merge */
  parents: CommitId[];
  message: string;
  timestamp: number;
  /** Frozen, deep-cloned game state at the moment this commit was made. */
  snapshot: GameState;
};

export type Repo = {
  /** All commits, keyed by id. */
  commits: Map<CommitId, Commit>;
  /** branchName → tip commit id */
  branches: Map<string, CommitId>;
  /** Currently checked-out branch name. */
  head: string;
};
