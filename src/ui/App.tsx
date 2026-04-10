import { useEffect, useState } from "react";
import { Box, Text, useApp, useInput, useStdin } from "ink";
import Header from "./Header.js";
import Footer from "./Footer.js";
import WorldView from "./WorldView.js";
import CommandBar, { type LogEntry } from "./CommandBar.js";
import { buildSector7 } from "../game/map.js";
import { buildTutorial } from "../game/tutorial.js";
import type { GameState } from "../game/types.js";
import { movePlayer } from "../game/movement.js";
import { anyAlerted, tickEnemies } from "../game/ai.js";
import { fire, tickTracers } from "../game/combat.js";
import { initRepo } from "../git/repo.js";
import type { Repo } from "../git/types.js";
import {
  dispatch,
  resolveConflict,
  type PendingMerge,
} from "../git/dispatch.js";
import TutorialBanner, { TUTORIAL_STEPS } from "./TutorialBanner.js";
import EndScreen from "./EndScreen.js";
import type { SpeechBubble } from "./WorldView.js";
import { FREED_DIALOGUE } from "./dialogue.js";
import {
  SAVE_PATH,
  deleteSave,
  describeSave,
  loadFromDisk,
  saveToDisk,
} from "../persistence/save.js";

type Mode = "play" | "command";
type MoveFn = (dx: number, dy: number, running: boolean) => void;
type FireFn = () => void;

type Level = "tutorial" | "sector7";

type Session = {
  level: Level;
  tutorialStep: number;
  state: GameState;
  repo: Repo;
  log: LogEntry[];
  pendingMerge: PendingMerge | null;
};

const TUTORIAL_DONE = TUTORIAL_STEPS.length;

function baseBootLines(): LogEntry[] {
  const lines: LogEntry[] = [
    { kind: "ok", text: "── MERAMOUR :: SECTOR-7 — CHAPTER 1 ──" },
    { kind: "info", text: "a rogue faction has corrupted this timeline" },
    { kind: "info", text: "goal: reach the ally room and stabilize reality" },
    { kind: "info", text: "" },
    { kind: "ok", text: "first time playing?  press : then type  tutorial" },
    { kind: "info", text: "already know the drill?  press : then  git help" },
  ];

  const saveDesc = describeSave();
  if (saveDesc) {
    lines.push({ kind: "info", text: "" });
    lines.push({ kind: "ok", text: `save detected: ${saveDesc}` });
    lines.push({ kind: "info", text: "press : then  load  to resume" });
  }

  return lines;
}

/** Default boot — straight into Sector-7, no tutorial. */
function buildMissionSession(): Session {
  const state = buildSector7();
  return {
    level: "sector7",
    tutorialStep: TUTORIAL_DONE,
    state,
    repo: initRepo(state),
    log: baseBootLines(),
    pendingMerge: null,
  };
}

/** Switches the active session to the training sim. */
function loadTutorial(prev: Session): Session {
  const state = buildTutorial();
  return {
    level: "tutorial",
    tutorialStep: 0,
    state,
    repo: initRepo(state),
    log: [
      ...prev.log,
      { kind: "ok", text: "── entering training sim ──" },
      { kind: "info", text: "follow the banner above the world" },
    ],
    pendingMerge: null,
  };
}

/** Switches the active session back to a fresh Sector-7 run. */
function loadSector7(prev: Session): Session {
  const state = buildSector7();
  return {
    level: "sector7",
    tutorialStep: TUTORIAL_DONE,
    state,
    repo: initRepo(state),
    log: [
      ...prev.log,
      { kind: "ok", text: "── loading sector-7 :: chapter 1 ──" },
      { kind: "info", text: "use git commits to reshape reality" },
      {
        kind: "info",
        text: "tip: 'git commit -m \"open door\"' unlocks the ally room",
      },
    ],
    pendingMerge: null,
  };
}

function PlayInput({
  onQuit,
  onMove,
  onFire,
  onEnterCommand,
}: {
  onQuit: () => void;
  onMove: MoveFn;
  onFire: FireFn;
  onEnterCommand: () => void;
}) {
  useInput((input, key) => {
    if (key.escape) {
      onQuit();
      return;
    }
    if (input === ":") {
      onEnterCommand();
      return;
    }
    if (input === "q") {
      onQuit();
      return;
    }
    if (input === " ") {
      onFire();
      return;
    }

    const running = /^[WASD]$/.test(input);
    const k = input.toLowerCase();

    if (k === "w") onMove(0, -1, running);
    else if (k === "s") onMove(0, 1, running);
    else if (k === "a") onMove(-1, 0, running);
    else if (k === "d") onMove(1, 0, running);
  });
  return null;
}

function CommandInput({
  value,
  onChange,
  onSubmit,
  onCancel,
}: {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  useInput((input, key) => {
    if (key.escape) {
      onCancel();
      return;
    }
    if (key.return) {
      onSubmit();
      return;
    }
    if (key.backspace || key.delete) {
      onChange(value.slice(0, -1));
      return;
    }
    if (key.ctrl || key.meta) return;
    if (input && input.length === 1 && input >= " ") {
      onChange(value + input);
    }
  });
  return null;
}

/**
 * Merge-conflict resolver. While this is mounted, all gameplay input is
 * suspended — the only valid keys are 1/2 (or o/t) and Esc.
 */
function ConflictInput({
  onResolve,
  onAbort,
}: {
  onResolve: (choice: "ours" | "theirs") => void;
  onAbort: () => void;
}) {
  useInput((input, key) => {
    if (key.escape) {
      onAbort();
      return;
    }
    const k = input.toLowerCase();
    if (k === "1" || k === "o") onResolve("ours");
    else if (k === "2" || k === "t") onResolve("theirs");
  });
  return null;
}

/**
 * Dialogue mode — space/enter advances a line, esc skips straight to
 * the end screen.
 */
function DialogueInput({
  onAdvance,
  onSkipAll,
}: {
  onAdvance: () => void;
  onSkipAll: () => void;
}) {
  useInput((input, key) => {
    if (key.escape) {
      onSkipAll();
      return;
    }
    const k = input.toLowerCase();
    if (k === "n" || key.return || input === " ") {
      onAdvance();
    }
  });
  return null;
}

/**
 * End-screen input — S saves, P plays again, Q quits.
 */
function EndInput({
  onSave,
  onPlayAgain,
  onQuit,
}: {
  onSave: () => void;
  onPlayAgain: () => void;
  onQuit: () => void;
}) {
  useInput((input) => {
    const k = input.toLowerCase();
    if (k === "s") onSave();
    else if (k === "p") onPlayAgain();
    else if (k === "q") onQuit();
  });
  return null;
}

const TICK_MS = 380;


export default function App() {
  const { exit } = useApp();
  const { isRawModeSupported } = useStdin();

  const [session, setSession] = useState<Session>(buildMissionSession);
  const [mode, setMode] = useState<Mode>("play");
  const [cmdInput, setCmdInput] = useState("");

  // Dialogue + end-screen state. These are UI-only; they don't get
  // persisted or snapshotted into git commits.
  const [dialogueIdx, setDialogueIdx] = useState<number | null>(null);
  const [showEnd, setShowEnd] = useState(false);
  const [endSaved, setEndSaved] = useState(false);

  const handleMove: MoveFn = (dx, dy, running) => {
    setSession((s) => {
      const prev = s.state;
      const newState = tickTracers(
        tickEnemies(movePlayer(prev, dx, dy, running))
      );
      const moved =
        newState.player.pos.x !== prev.player.pos.x ||
        newState.player.pos.y !== prev.player.pos.y;

      let next: Session = { ...s, state: newState };

      if (s.level === "tutorial") {
        if (s.tutorialStep === 0 && moved) {
          next = { ...next, tutorialStep: 1 };
        } else if (s.tutorialStep === 1 && running && moved) {
          next = { ...next, tutorialStep: 2 };
        }

        const exit = newState.exitPos;
        if (
          exit &&
          newState.player.pos.x === exit.x &&
          newState.player.pos.y === exit.y &&
          next.tutorialStep >= 5
        ) {
          return loadSector7(next);
        }
      }

      return next;
    });
  };

  const handleFire: FireFn = () => {
    setSession((s) => {
      const newState = tickEnemies(fire(s.state));
      let next: Session = { ...s, state: newState };
      if (s.level === "tutorial" && s.tutorialStep === 2) {
        next = { ...next, tutorialStep: 3 };
      }
      return next;
    });
  };

  const enterCommandMode = () => {
    setMode("command");
    setSession((s) => {
      if (s.level === "tutorial" && s.tutorialStep === 3) {
        return { ...s, tutorialStep: 4 };
      }
      return s;
    });
  };

  // Trigger the reunion dialogue when the ally is freed.
  useEffect(() => {
    if (showEnd) return;
    if (dialogueIdx !== null) return;
    if (session.state.storyFlags.allyStatus === "freed") {
      setDialogueIdx(0);
    }
  }, [session.state.storyFlags.allyStatus, dialogueIdx, showEnd]);

  // (Dialogue does not auto-advance — player drives it with N / Space /
  // Enter. After the last line, another advance press takes them to the
  // end screen.)

  // Background tick — guards keep patrolling, tracers fade.
  useEffect(() => {
    const id = setInterval(() => {
      setSession((s) => ({
        ...s,
        state: tickTracers(tickEnemies(s.state)),
      }));
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);

  const submitCommand = () => {
    const cmd = cmdInput.trim();
    setCmdInput("");
    setMode("play");
    if (!cmd) return;

    // Level-switching + persistence commands are intercepted before the
    // git parser sees them, so they behave like first-class CLI commands.
    const lower = cmd.toLowerCase();
    if (lower === "tutorial" || lower === "training") {
      setSession((s) => loadTutorial(s));
      return;
    }
    if (lower === "mission" || lower === "sector7" || lower === "sector-7") {
      setSession((s) => loadSector7(s));
      return;
    }
    if (lower === "restart") {
      setSession((s) =>
        s.level === "tutorial" ? loadTutorial(s) : loadSector7(s)
      );
      return;
    }
    if (lower === "save") {
      setSession((s) => {
        try {
          saveToDisk({
            level: s.level,
            tutorialStep: s.tutorialStep,
            state: s.state,
            repo: s.repo,
            log: s.log,
            pendingMerge: s.pendingMerge,
          });
          return {
            ...s,
            log: [
              ...s.log,
              { kind: "input", text: cmd },
              { kind: "ok", text: `saved → ${SAVE_PATH}` },
              {
                kind: "info",
                text: `level=${s.level} · branch=${s.repo.head} · ${s.repo.commits.size} commit(s)`,
              },
            ],
          };
        } catch (err) {
          return {
            ...s,
            log: [
              ...s.log,
              { kind: "input", text: cmd },
              { kind: "err", text: `save failed: ${(err as Error).message}` },
            ],
          };
        }
      });
      return;
    }
    if (lower === "load") {
      setSession((s) => {
        const result = loadFromDisk();
        if (!result.ok) {
          return {
            ...s,
            log: [
              ...s.log,
              { kind: "input", text: cmd },
              { kind: "err", text: result.error },
            ],
          };
        }
        return {
          ...result.session,
          log: [
            ...result.session.log,
            { kind: "input", text: cmd },
            {
              kind: "ok",
              text: `loaded save from ${new Date(result.savedAt).toLocaleString()}`,
            },
          ],
        };
      });
      return;
    }
    if (lower === "new-game" || lower === "delete-save") {
      setSession((s) => {
        const deleted = deleteSave();
        const fresh = loadSector7(s);
        return {
          ...fresh,
          log: [
            ...fresh.log,
            { kind: "input", text: cmd },
            deleted
              ? { kind: "ok", text: "save deleted — starting fresh" }
              : { kind: "info", text: "no save file to delete" },
          ],
        };
      });
      return;
    }

    setSession((s) => {
      const result = dispatch(cmd, s.state, s.repo);
      let tutorialStep = s.tutorialStep;
      if (
        s.level === "tutorial" &&
        tutorialStep === 4 &&
        !s.state.storyFlags.doorOpen &&
        result.state.storyFlags.doorOpen
      ) {
        tutorialStep = 5;
      }
      return {
        ...s,
        state: result.state,
        repo: result.repo,
        log: [...s.log, { kind: "input", text: cmd }, ...result.lines],
        pendingMerge: result.pendingMerge ?? null,
        tutorialStep,
      };
    });
  };

  const cancelCommand = () => {
    setCmdInput("");
    setMode("play");
  };

  const resolveMergeConflict = (choice: "ours" | "theirs") => {
    setSession((s) => {
      if (!s.pendingMerge) return s;
      const result = resolveConflict(s.repo, s.state, s.pendingMerge, choice);
      return {
        ...s,
        state: result.state,
        repo: result.repo,
        log: [...s.log, ...result.lines],
        pendingMerge: result.pendingMerge ?? null,
      };
    });
  };

  const abortMergeConflict = () => {
    setSession((s) => ({
      ...s,
      pendingMerge: null,
      log: [...s.log, { kind: "err", text: "merge aborted" }],
    }));
  };

  const alerted = anyAlerted(session.state);

  const inConflict = !!session.pendingMerge;
  const inDialogue = dialogueIdx !== null;

  // Build the bubble list for the current dialogue line so WorldView
  // can paint comic-style speech bubbles over the speaker.
  const bubbles: SpeechBubble[] | undefined = inDialogue
    ? (() => {
        const line = FREED_DIALOGUE[dialogueIdx!];
        const isAgent = line.speaker === "agent";
        const pos = isAgent
          ? session.state.player.pos
          : session.state.allyPos;
        return [
          {
            pos,
            text: line.text,
            color: isAgent ? "greenBright" : "magentaBright",
          },
        ];
      })()
    : undefined;

  // ------- dialogue handlers -------
  const advanceDialogue = () => {
    setDialogueIdx((i) => {
      if (i === null) return null;
      if (i >= FREED_DIALOGUE.length - 1) {
        // advance past last line → trigger end screen
        setShowEnd(true);
        return null;
      }
      return i + 1;
    });
  };

  const skipDialogue = () => {
    setDialogueIdx(null);
    setShowEnd(true);
  };

  // ------- end-screen handlers -------
  const handleEndSave = () => {
    try {
      saveToDisk({
        level: session.level,
        tutorialStep: session.tutorialStep,
        state: session.state,
        repo: session.repo,
        log: session.log,
        pendingMerge: session.pendingMerge,
      });
      setEndSaved(true);
    } catch {
      // non-fatal — just don't flip the saved indicator
    }
  };

  const handleEndPlayAgain = () => {
    setShowEnd(false);
    setEndSaved(false);
    setDialogueIdx(null);
    setSession(buildMissionSession());
  };

  // ------- end screen: replaces the whole render -------
  if (showEnd) {
    return (
      <Box flexDirection="column">
        {isRawModeSupported && (
          <EndInput
            onSave={handleEndSave}
            onPlayAgain={handleEndPlayAgain}
            onQuit={exit}
          />
        )}
        <EndScreen
          stats={{
            shots: session.state.shotsFired,
            kills: session.state.kills,
            commits: session.repo.commits.size,
            branches: session.repo.branches.size,
          }}
          saved={endSaved}
        />
      </Box>
    );
  }

  return (
    <Box flexDirection="column">
      {isRawModeSupported && inDialogue && (
        <DialogueInput
          onAdvance={advanceDialogue}
          onSkipAll={skipDialogue}
        />
      )}
      {isRawModeSupported && !inDialogue && inConflict && (
        <ConflictInput
          onResolve={resolveMergeConflict}
          onAbort={abortMergeConflict}
        />
      )}
      {isRawModeSupported && !inDialogue && !inConflict && mode === "play" && (
        <PlayInput
          onQuit={exit}
          onMove={handleMove}
          onFire={handleFire}
          onEnterCommand={enterCommandMode}
        />
      )}
      {isRawModeSupported && !inDialogue && !inConflict && mode === "command" && (
        <CommandInput
          value={cmdInput}
          onChange={setCmdInput}
          onSubmit={submitCommand}
          onCancel={cancelCommand}
        />
      )}

      <Header
        mission={
          session.level === "tutorial" ? "training sim" : "sector-7 :: ch.1"
        }
        branch={session.repo.head}
        hp={session.state.player.hp}
        shots={session.state.shotsFired}
        kills={session.state.kills}
        alerted={alerted}
      />

      {session.level === "tutorial" && (
        <TutorialBanner step={session.tutorialStep} />
      )}

      {inDialogue && dialogueIdx !== null && (
        <Box
          borderStyle="round"
          borderColor="magentaBright"
          paddingX={1}
          justifyContent="space-between"
        >
          <Text color="magentaBright" bold>
            ♥  REUNION  ♥
          </Text>
          <Text dimColor>
            {dialogueIdx + 1} / {FREED_DIALOGUE.length}
            {"  ·  press "}
          </Text>
          <Text color="yellowBright" bold>
            N
          </Text>
          <Text dimColor>{" next  ·  "}</Text>
          <Text color="yellowBright" bold>
            esc
          </Text>
          <Text dimColor>{" end"}</Text>
        </Box>
      )}

      <Box
        borderStyle="round"
        borderColor={
          inDialogue ? "magentaBright" : alerted ? "red" : "gray"
        }
        paddingX={1}
        flexDirection="column"
      >
        <WorldView state={session.state} bubbles={bubbles} />
      </Box>

      <CommandBar
        log={session.log}
        mode={mode}
        input={cmdInput}
        pendingMerge={session.pendingMerge}
        headBranch={session.repo.head}
      />

      <Footer>
        <Text dimColor>
          wasd · shift · space · : cmd · q quit  ·  facing{" "}
        </Text>
        <Text color="cyan" bold>
          {session.state.player.facing}
        </Text>
        <Text dimColor>{"  ·  "}</Text>
        <Text color="yellowBright" bold>
          :save
        </Text>
        <Text dimColor>{" · "}</Text>
        <Text color="yellowBright" bold>
          :load
        </Text>
        <Text dimColor>{" · "}</Text>
        <Text color="yellowBright" bold>
          :tutorial
        </Text>
        <Text dimColor>{" · "}</Text>
        <Text color="yellowBright" bold>
          :restart
        </Text>
        <Text dimColor>{"  ·  mode "}</Text>
        <Text color={mode === "command" ? "greenBright" : "white"} bold>
          {mode}
        </Text>
      </Footer>
    </Box>
  );
}
