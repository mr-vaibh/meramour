import { Box, Text } from "ink";
import type { PendingMerge } from "../git/dispatch.js";

export type LogEntry = {
  text: string;
  kind: "input" | "info" | "ok" | "err";
};

type Props = {
  log: LogEntry[];
  mode: "play" | "command";
  input: string;
  pendingMerge?: PendingMerge | null;
  headBranch: string;
};

function color(kind: LogEntry["kind"]) {
  switch (kind) {
    case "input":
      return "white";
    case "info":
      return "gray";
    case "ok":
      return "greenBright";
    case "err":
      return "redBright";
  }
}

function prefix(kind: LogEntry["kind"]) {
  switch (kind) {
    case "input":
      return "$ ";
    case "info":
      return "· ";
    case "ok":
      return "✓ ";
    case "err":
      return "✗ ";
  }
}

const HISTORY_LINES = 4;

export default function CommandBar({
  log,
  mode,
  input,
  pendingMerge,
  headBranch,
}: Props) {
  const inConflict = !!pendingMerge;
  const recent = log.slice(-HISTORY_LINES);
  const padding = HISTORY_LINES - recent.length;

  return (
    <Box
      borderStyle="round"
      borderColor={
        inConflict ? "redBright" : mode === "command" ? "greenBright" : "gray"
      }
      paddingX={1}
      flexDirection="column"
    >
      <Box flexDirection="column">
        {Array.from({ length: padding }).map((_, i) => (
          <Text key={`pad-${i}`}> </Text>
        ))}
        {recent.map((l, i) => (
          <Text key={i} color={color(l.kind)} dimColor={l.kind === "info"}>
            {prefix(l.kind)}
            {l.text}
          </Text>
        ))}
      </Box>

      <Box marginTop={1}>
        {inConflict ? (
          <Box flexDirection="column">
            <Text color="redBright" bold>
              ⚠ CONFLICT (ally_status)
            </Text>
            <Text color="white">{`<<<<<<< ${headBranch}`}</Text>
            <Text color="greenBright">{`  ally: ${pendingMerge!.ours}`}</Text>
            <Text color="white">=======</Text>
            <Text color="cyanBright">{`  ally: ${pendingMerge!.theirs}`}</Text>
            <Text color="white">{`>>>>>>> ${pendingMerge!.otherBranch}`}</Text>
            <Box marginTop={1}>
              <Text color="yellowBright" bold>
                resolve ▸{" "}
              </Text>
              <Text>
                <Text color="white" bold>
                  [1]
                </Text>{" "}
                keep ours{"  "}
                <Text color="white" bold>
                  [2]
                </Text>{" "}
                take theirs{"  "}
                <Text color="white" bold>
                  [esc]
                </Text>{" "}
                abort
              </Text>
            </Box>
          </Box>
        ) : mode === "command" ? (
          <>
            <Text color="greenBright" bold>
              git ▸{" "}
            </Text>
            <Text>{input}</Text>
            <Text color="greenBright" bold>
              ▌
            </Text>
          </>
        ) : (
          <>
            <Text color="gray">git ▸ </Text>
            <Text dimColor>
              press{" "}
              <Text color="white" bold>
                :
              </Text>{" "}
              to enter a git command (try{" "}
              <Text color="white">git help</Text>)
            </Text>
          </>
        )}
      </Box>
    </Box>
  );
}
