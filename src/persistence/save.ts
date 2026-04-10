import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { GameState } from "../game/types.js";
import type { LogEntry } from "../ui/CommandBar.js";
import type { PendingMerge } from "../git/dispatch.js";
import type { Commit, CommitId, Repo } from "../git/types.js";

/**
 * On-disk save file layout. Versioned so we can evolve the schema
 * without corrupting old saves.
 */
const SAVE_VERSION = 1;

export const SAVE_DIR = join(homedir(), ".meramour");
export const SAVE_PATH = join(SAVE_DIR, "save.json");

export type Level = "tutorial" | "sector7";

/**
 * The full in-memory game session. Mirrors the shape in App.tsx but
 * declared here so the save module has no React dependency.
 */
export type PersistedSession = {
  level: Level;
  tutorialStep: number;
  state: GameState;
  repo: Repo;
  log: LogEntry[];
  pendingMerge: PendingMerge | null;
};

type SerializedRepo = {
  head: string;
  commits: [CommitId, Commit][];
  branches: [string, CommitId][];
};

type SerializedSession = Omit<PersistedSession, "repo"> & {
  repo: SerializedRepo;
};

type SaveFile = {
  version: number;
  savedAt: string;
  session: SerializedSession;
};

function serializeRepo(repo: Repo): SerializedRepo {
  return {
    head: repo.head,
    commits: Array.from(repo.commits.entries()),
    branches: Array.from(repo.branches.entries()),
  };
}

function deserializeRepo(sr: SerializedRepo): Repo {
  return {
    head: sr.head,
    commits: new Map(sr.commits),
    branches: new Map(sr.branches),
  };
}

export function hasSave(): boolean {
  return existsSync(SAVE_PATH);
}

export function saveToDisk(session: PersistedSession): void {
  if (!existsSync(SAVE_DIR)) {
    mkdirSync(SAVE_DIR, { recursive: true });
  }
  const serialized: SerializedSession = {
    ...session,
    repo: serializeRepo(session.repo),
  };
  const file: SaveFile = {
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
    session: serialized,
  };
  writeFileSync(SAVE_PATH, JSON.stringify(file, null, 2), "utf8");
}

export type LoadResult =
  | { ok: true; session: PersistedSession; savedAt: string }
  | { ok: false; error: string };

export function loadFromDisk(): LoadResult {
  if (!existsSync(SAVE_PATH)) {
    return { ok: false, error: "no save file found" };
  }
  try {
    const raw = readFileSync(SAVE_PATH, "utf8");
    const parsed = JSON.parse(raw) as SaveFile;
    if (parsed.version !== SAVE_VERSION) {
      return {
        ok: false,
        error: `save format v${parsed.version} not compatible with v${SAVE_VERSION}`,
      };
    }
    const s = parsed.session;
    const session: PersistedSession = {
      level: s.level,
      tutorialStep: s.tutorialStep,
      state: s.state,
      log: s.log,
      pendingMerge: s.pendingMerge,
      repo: deserializeRepo(s.repo),
    };
    return { ok: true, session, savedAt: parsed.savedAt };
  } catch (err) {
    return {
      ok: false,
      error: `failed to read save: ${(err as Error).message}`,
    };
  }
}

export function deleteSave(): boolean {
  if (!existsSync(SAVE_PATH)) return false;
  rmSync(SAVE_PATH);
  // try to remove the parent dir if empty; ignore failure
  try {
    rmSync(SAVE_DIR, { recursive: false });
  } catch {
    /* dir not empty — that's fine */
  }
  return true;
}

/**
 * Short, human-friendly description of an existing save — used by the
 * boot banner to tell the player what they'd be resuming.
 */
export function describeSave(): string | null {
  const res = loadFromDisk();
  if (!res.ok) return null;
  const s = res.session;
  const when = new Date(res.savedAt).toLocaleString();
  const branch = s.repo.head;
  const commits = s.repo.commits.size;
  return `${s.level} · branch ${branch} · ${commits} commit(s) · saved ${when}`;
}
