import { lstatSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const home = homedir();
const xdg = process.env.XDG_CONFIG_HOME || join(home, ".config");

const roots: Record<string, string> = {
  home,
  xdg_config: xdg,
  codex: process.env.CODEX_HOME || join(home, ".codex"),
};

if (process.platform === "darwin") {
  roots.vscode = join(home, "Library/Application Support/Code/User");
  roots.xcode = join(home, "Library/Developer/Xcode/UserData/FontAndColorThemes");
} else if (process.platform === "linux") {
  roots.vscode = join(xdg, "Code/User");
}

export function destinationFor(source: string) {
  if (source === ".profile") {
    return join(home, ".profile");
  }

  if (source === "shell/bash/.bashrc") {
    return join(home, ".bashrc");
  }

  const [directory, ...parts] = source.split("/");
  const root = roots[directory];

  return root ? join(root, ...parts) : undefined;
}

export function destinationStatus(source: string, target: string) {
  try {
    // lstat sees broken links even when their targets no longer exist.
    if (!lstatSync(target, { throwIfNoEntry: false })) {
      let parent = dirname(target);

      while (parent !== dirname(parent) && !lstatSync(parent, { throwIfNoEntry: false })) {
        parent = dirname(parent);
      }

      return statSync(parent).isDirectory() ? "missing" : "conflict";
    }

    // A linked parent directory can already provide the requested file.
    return realpathSync(target) === realpathSync(source) ? "linked" : "conflict";
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;

    if (code === "ENOENT" || code === "ENOTDIR" || code === "ELOOP") {
      return "conflict";
    }

    throw error;
  }
}
