import { accessSync, constants, statSync } from "node:fs";
import { delimiter, resolve } from "node:path";

const COMMANDS: Record<string, string> = {
  "git-delta": "delta",
  ripgrep: "rg",
  neovim: "nvim",
  "tree-sitter-cli": "tree-sitter",
  httpie: "http",
  "@antfu/ni": "ni",
  "npm-check-updates": "ncu",
  typescript: "tsc",
  python: "python3",
  libpq: "psql",
  "mysql-client": "mysql",
};

export function detectPackage(name: string): { command: string; path?: string } {
  const command = COMMANDS[name] ?? name;
  const directories = (process.env.PATH ?? "").split(delimiter);

  for (const directory of directories) {
    if (!directory) {
      continue;
    }

    const path = resolve(directory, command);
    try {
      if (statSync(path, { throwIfNoEntry: false })?.isFile()) {
        accessSync(path, constants.X_OK);
        return { command, path };
      }
    } catch {
      // An inaccessible entry or a broken link should not hide a later match.
    }
  }

  return { command };
}
