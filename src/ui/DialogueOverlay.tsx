import { Box, Text } from "ink";
import type { DialogueLine } from "./dialogue.js";

type Props = {
  lines: DialogueLine[];
  idx: number;
};

/**
 * A two-way speech-bubble strip. The current line is rendered bright
 * with the speaker's color; the previous line is dimmed so the player
 * can see the back-and-forth flow.
 *
 * Agent R bubbles right-align in green; Ally bubbles left-align in
 * magenta, so it reads like a proper chat exchange.
 */
function Bubble({
  line,
  dim,
}: {
  line: DialogueLine;
  dim?: boolean;
}) {
  const isAgent = line.speaker === "agent";
  const color = isAgent ? "greenBright" : "magentaBright";
  const name = isAgent ? "AGENT R  ♥" : "♥  ALLY";

  return (
    <Box justifyContent={isAgent ? "flex-end" : "flex-start"}>
      <Box
        borderStyle="round"
        borderColor={color}
        paddingX={2}
        flexDirection="column"
      >
        <Text color={color} bold dimColor={dim}>
          {name}
        </Text>
        <Text color={dim ? "gray" : "white"} dimColor={dim}>
          "{line.text}"
        </Text>
      </Box>
    </Box>
  );
}

export default function DialogueOverlay({ lines, idx }: Props) {
  const current = lines[idx];
  const prev = idx > 0 ? lines[idx - 1] : null;

  return (
    <Box
      borderStyle="double"
      borderColor="magentaBright"
      paddingX={2}
      paddingY={1}
      flexDirection="column"
    >
      <Box justifyContent="space-between">
        <Text color="magentaBright" bold>
          ♥  REUNION  ♥
        </Text>
        <Text dimColor>
          {idx + 1} / {lines.length}
          {"  ·  space skip · esc end"}
        </Text>
      </Box>

      <Box marginTop={1} flexDirection="column">
        {prev && <Bubble line={prev} dim />}
        {current && <Bubble line={current} />}
      </Box>
    </Box>
  );
}
