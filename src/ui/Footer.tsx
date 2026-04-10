import { Box, Text } from "ink";
import type { ReactNode } from "react";

type Props = { children: ReactNode };

export default function Footer({ children }: Props) {
  return (
    <Box paddingX={1}>
      <Text dimColor>{children}</Text>
    </Box>
  );
}
