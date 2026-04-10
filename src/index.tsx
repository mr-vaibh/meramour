#!/usr/bin/env node
import { render } from "ink";
import App from "./ui/App.js";

/**
 * Switch to the terminal's alternate screen buffer so the game gets a
 * clean, full-screen canvas and the user's previous shell history is
 * restored on quit.
 *
 *   \x1b[?1049h  enter alternate screen
 *   \x1b[2J      clear screen
 *   \x1b[H       cursor home
 *   \x1b[?25l    hide cursor
 */
const ENTER = "\x1b[?1049h\x1b[2J\x1b[H\x1b[?25l";
const LEAVE = "\x1b[?25h\x1b[?1049l";

let restored = false;
function restore() {
  if (restored) return;
  restored = true;
  process.stdout.write(LEAVE);
}

process.stdout.write(ENTER);

const { waitUntilExit } = render(<App />, { exitOnCtrlC: true });

waitUntilExit().then(restore);
process.on("exit", restore);
process.on("SIGINT", () => {
  restore();
  process.exit(0);
});
process.on("SIGTERM", () => {
  restore();
  process.exit(0);
});
