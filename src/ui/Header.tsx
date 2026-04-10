import { Box, Text } from "ink";

type Props = {
  mission: string;
  branch: string;
  hp: number;
  shots: number;
  kills: number;
  alerted: boolean;
};

function hpColor(hp: number) {
  if (hp > 60) return "greenBright";
  if (hp > 30) return "yellow";
  return "redBright";
}

function Pill({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <Box marginRight={2}>
      <Text dimColor>{label} </Text>
      <Text color={color} bold>
        {value}
      </Text>
    </Box>
  );
}

export default function Header({
  mission,
  branch,
  hp,
  shots,
  kills,
  alerted,
}: Props) {
  return (
    <Box
      borderStyle="round"
      borderColor={alerted ? "redBright" : "greenBright"}
      paddingX={1}
      justifyContent="space-between"
    >
      <Box>
        <Text color="magentaBright" bold>
          ♥ MERAMOUR
        </Text>
        <Text color="gray"> :: </Text>
        <Text color="cyan">SECTOR-7</Text>
      </Box>

      <Box>
        <Pill label="mission" value={mission} color="white" />
        <Pill label="branch" value={branch} color="magentaBright" />
        <Pill label="hp" value={String(hp)} color={hpColor(hp)} />
        <Pill label="shots" value={String(shots)} color="white" />
        <Pill label="kills" value={String(kills)} color="white" />
        {alerted ? (
          <Text color="redBright" bold>
            !! DETECTED !!
          </Text>
        ) : (
          <Text color="green">◉ stealth</Text>
        )}
      </Box>
    </Box>
  );
}
