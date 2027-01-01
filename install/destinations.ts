import { lstatSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const HOME = homedir();
const XDG = process.env.XDG_CONFIG_HOME || join(HOME, ".config");

const ROOTS: Record<string, string> = {
  home: HOME,
  xdg_config: XDG,
  codex: process.env.CODEX_HOME || join(HOME, ".codex"),
};

if (process.platform === "darwin") {
  ROOTS.vscode = join(HOME, "Library/Application Support/Code/User");
  ROOTS.xcode = join(HOME, "Library/Developer/Xcode/UserData/FontAndColorThemes");
} else if (process.platform === "linux") {
  ROOTS.vscode = join(XDG, "Code/User");
}

export function destinationFor(source: string): string | undefined {
  if (source === ".profile") {
    return join(HOME, ".profile");
  }

  if (source === "shell/bash/.bashrc") {
    return join(HOME, ".bashrc");
  }

  const [directory, ...parts] = source.split("/");
  const root = ROOTS[directory];

  return root ? join(root, ...parts) : undefined;
}

export function destinationStatus(
  source: string,
  target: string,
): "linked" | "missing" | "conflict" {
  try {
    // lstat sees broken links even when their targets no longer exist.
    if (!lstatSync(target, { throwIfNoEntry: false })) {
      let parent = dirname(target);

      // Avoid adding files through a directory link into another checkout.
      while (parent !== HOME && parent !== dirname(parent)) {
        const entry = lstatSync(parent, { throwIfNoEntry: false });

        if (entry && !entry.isDirectory()) {
          return "conflict";
        }

        parent = dirname(parent);
      }

      return "missing";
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
