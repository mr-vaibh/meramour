import { Box, Text } from "ink";

export type EndStats = {
  shots: number;
  kills: number;
  commits: number;
  branches: number;
};

type Props = {
  stats: EndStats;
  saved: boolean;
};

function StatRow({ label, value }: { label: string; value: number }) {
  return (
    <Box>
      <Box width={18}>
        <Text color="gray">{label}</Text>
      </Box>
      <Text color="white" bold>
        {value}
      </Text>
    </Box>
  );
}

function Key({ children }: { children: string }) {
  return (
    <Text color="yellowBright" bold>
      {children}
    </Text>
  );
}

/**
 * Fullscreen end card. The App wrapper renders ONLY this component when
 * the story resolves, so it fills the terminal.
 */
export default function EndScreen({ stats, saved }: Props) {
  return (
    <Box
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      paddingY={2}
    >
      <Box
        borderStyle="double"
        borderColor="magentaBright"
        paddingX={6}
        paddingY={2}
        flexDirection="column"
        alignItems="center"
      >
        <Text color="yellowBright" bold>
          ★  ★  ★   THE END   ★  ★  ★
        </Text>

        <Box marginTop={1} flexDirection="column" alignItems="center">
          <Text color="magentaBright" bold>
            sector-7 stabilized
          </Text>
          <Text color="magentaBright" bold>
            ally rescued · timeline secured
          </Text>
        </Box>

        <Box marginTop={2} flexDirection="column">
          <StatRow label="shots fired" value={stats.shots} />
          <StatRow label="kills" value={stats.kills} />
          <StatRow label="commits" value={stats.commits} />
          <StatRow label="branches" value={stats.branches} />
        </Box>

        <Box marginTop={2} flexDirection="column" alignItems="flex-start">
          <Box>
            <Text>[<Key>S</Key>] save progress</Text>
            {saved && (
              <Text color="greenBright" bold>
                {"   ✓ saved"}
              </Text>
            )}
          </Box>
          <Text>
            [<Key>P</Key>] play again
          </Text>
          <Text>
            [<Key>Q</Key>] quit
          </Text>
        </Box>
      </Box>

      <Box marginTop={1}>
        <Text dimColor>
          built with node + ink + git · a meramour prototype
        </Text>
      </Box>
    </Box>
  );
}
