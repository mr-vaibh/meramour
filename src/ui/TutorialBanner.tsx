import { Box, Text } from "ink";

type Step = { title: string; hint: string };

export const TUTORIAL_STEPS: Step[] = [
  { title: "move", hint: "press W / A / S / D to walk" },
  { title: "run", hint: "hold SHIFT + WASD to sprint" },
  { title: "shoot", hint: "face the dummy and press SPACE" },
  { title: "terminal", hint: "press : to open the git terminal" },
  {
    title: "commit",
    hint: 'type: git commit -m "open door"  then Enter',
  },
  { title: "exit", hint: "walk to the green EX/IT tile →" },
];

export default function TutorialBanner({ step }: { step: number }) {
  const clamped = Math.min(step, TUTORIAL_STEPS.length - 1);
  const s = TUTORIAL_STEPS[clamped];
  const done = step >= TUTORIAL_STEPS.length;

  return (
    <Box
      borderStyle="round"
      borderColor={done ? "green" : "cyan"}
      paddingX={1}
      justifyContent="space-between"
    >
      <Box>
        <Text color="cyanBright" bold>
          ▍ TRAINING
        </Text>
        <Text color="gray">
          {"  step "}
          <Text color="white" bold>
            {Math.min(step + 1, TUTORIAL_STEPS.length)}
          </Text>
          {" / "}
          {TUTORIAL_STEPS.length}
          {"  ·  "}
        </Text>
        <Text color="magentaBright" bold>
          {done ? "complete" : s.title}
        </Text>
      </Box>
      <Box>
        <Text color="white">{done ? "loading sector-7..." : s.hint}</Text>
        <Text dimColor>{"    exit: press : then "}</Text>
        <Text color="yellowBright" bold>
          mission
        </Text>
      </Box>
    </Box>
  );
}
