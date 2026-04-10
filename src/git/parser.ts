export type ParsedCmd =
  | { kind: "init" }
  | { kind: "status" }
  | { kind: "log" }
  | { kind: "help" }
  | { kind: "commit"; message: string }
  | { kind: "branch"; name?: string }
  | { kind: "checkout"; name: string }
  | { kind: "merge"; name: string }
  | { kind: "error"; message: string };

/**
 * Whitespace-tokenizer that respects double-quoted strings so commit
 * messages can contain spaces.
 */
function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < input.length) {
    while (i < input.length && input[i] === " ") i++;
    if (i >= input.length) break;

    if (input[i] === '"') {
      i++;
      let buf = "";
      while (i < input.length && input[i] !== '"') buf += input[i++];
      if (i < input.length && input[i] === '"') i++;
      tokens.push(buf);
    } else {
      let buf = "";
      while (i < input.length && input[i] !== " ") buf += input[i++];
      tokens.push(buf);
    }
  }
  return tokens;
}

export function parse(input: string): ParsedCmd {
  const tokens = tokenize(input.trim());
  if (tokens.length === 0) return { kind: "error", message: "empty command" };

  if (tokens[0] !== "git") {
    return {
      kind: "error",
      message: `unknown command '${tokens[0]}' — try 'git help'`,
    };
  }

  const sub = tokens[1];
  switch (sub) {
    case undefined:
      return { kind: "error", message: "usage: git <subcommand>" };
    case "init":
      return { kind: "init" };
    case "status":
      return { kind: "status" };
    case "log":
      return { kind: "log" };
    case "help":
      return { kind: "help" };
    case "commit": {
      if (tokens[2] !== "-m") {
        return { kind: "error", message: 'usage: git commit -m "message"' };
      }
      const msg = tokens[3];
      if (!msg) {
        return { kind: "error", message: "commit message required" };
      }
      return { kind: "commit", message: msg };
    }
    case "branch": {
      if (tokens.length === 2) return { kind: "branch" };
      return { kind: "branch", name: tokens[2] };
    }
    case "checkout": {
      if (!tokens[2]) {
        return { kind: "error", message: "usage: git checkout <branch>" };
      }
      return { kind: "checkout", name: tokens[2] };
    }
    case "merge": {
      if (!tokens[2]) {
        return { kind: "error", message: "usage: git merge <branch>" };
      }
      return { kind: "merge", name: tokens[2] };
    }
    default:
      return {
        kind: "error",
        message: `unknown subcommand 'git ${sub}' — try 'git help'`,
      };
  }
}
