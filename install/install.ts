import * as os from "node:os";
import { lstatSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import * as util from "node:util";
import { exec as nodeExec } from "node:child_process";
const exec = util.promisify(nodeExec);

const HOME = os.homedir();
const CODEX_HOME = process.env.CODEX_HOME || path.join(HOME, ".codex");
const VSCODE_HOME = path.join(HOME, "Library/Application Support/Code/User");
const XDG_CONFIG_HOME = process.env.XDG_CONFIG_HOME || path.join(HOME, ".config");
const DOTFILES_HOME = path.dirname(__dirname);

const MY_HOME = path.join(DOTFILES_HOME, "home");
const MY_VSCODE_HOME = path.join(DOTFILES_HOME, "vscode");
const MY_XDG_CONFIG_HOME = path.join(DOTFILES_HOME, "xdg_config");

const HOME_LINKS = [".inputrc", ".ipython/profile_default/ipython_config.py", ".sqliterc"];
const XDG_CONFIG_LINKS = ["ghostty", "git", "nvim", "pgcli", "tmux"];
const VSCODE_LINKS = ["settings.json", "keybindings.json", "snippets"];

const BREW_PACKAGES = ["bat", "composer", "eza", "fastfetch", "fd", "fzf", "git-delta", "gh", "jq", "neovim", "pipx", "ripgrep", "tmux", "tmuxinator", "tree-sitter-cli"];
const NPM_PACKAGES = ["@antfu/ni", "npkill", "pnpm", "prettier", "sql-formatter"];
const PIP_PACKAGES = ["black", "flake8", "isort"];

const PACKAGE_EXECUTABLES: Record<string, string> = {
  "git-delta": "delta",
  neovim: "nvim",
  ripgrep: "rg",
  "tree-sitter-cli": "tree-sitter",
  "@antfu/ni": "ni",
};

main(process.argv.slice(2)).catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});

async function main(args: string[]) {
  const { positionals } = util.parseArgs({ args, allowPositionals: true });
  const [command] = positionals;
  if (!command) {
    printHelp();
    return;
  }

  if (positionals.length > 1) {
    throw new Error("Expected a single command. Run bun dots for help.");
  }

  switch (command) {
    case "install":
      await installPackages("brew", BREW_PACKAGES, "brew install");
      await installPackages("npm", NPM_PACKAGES, "npm install -g");
      await installPackages("pipx", PIP_PACKAGES, "pipx install");
      return;

    case "link":
      return createSymlinks();

    case "shell":
      return generateShellProfile();

    default:
      throw new Error(`Unknown command: ${command}. Run bun dots for help.`);
  }
}

function printHelp() {
  console.log(`Usage: bun dots <command>

  install   Install packages
  link      Create configuration symlinks
  shell     Create ~/.zprofile`);
}

async function createSymlinks() {
  for (const name of XDG_CONFIG_LINKS) {
    await symlink(path.join(MY_XDG_CONFIG_HOME, name), path.join(XDG_CONFIG_HOME, name));
  }

  for (const name of HOME_LINKS) {
    await symlink(path.join(MY_HOME, name), path.join(HOME, name));
  }

  const codexInstructions = path.join(DOTFILES_HOME, "codex", "AGENTS.md");
  const stats = await fs.lstat(codexInstructions);
  if (!stats.isFile()) {
    throw new Error(`Expected a file at ${codexInstructions}`);
  }

  await symlink(codexInstructions, path.join(CODEX_HOME, "AGENTS.md"));

  const user = lstatSync(VSCODE_HOME, { throwIfNoEntry: false });
  if (user && !user.isDirectory()) {
    console.warn(`Skipping VS Code links. Expected a real directory at ${VSCODE_HOME}`);
    return;
  }

  for (const name of VSCODE_LINKS) {
    await symlink(path.join(MY_VSCODE_HOME, name), path.join(VSCODE_HOME, name));
  }
}

async function symlink(targetPath: string, symlinkPath: string) {
  await fs.mkdir(path.dirname(symlinkPath), { recursive: true });

  try {
    await fs.symlink(targetPath, symlinkPath);
    console.log(`symlink ${symlinkPath} -> ${targetPath}`);
  } catch (err) {
    if (!(err instanceof Error && "code" in err && err.code === "EEXIST")) {
      throw err;
    }

    if (!(await isCorrectSymlink(symlinkPath, targetPath))) {
      console.warn(`Keeping existing path: ${symlinkPath}`);
    }
  }
}

async function isCorrectSymlink(symlinkPath: string, targetPath: string) {
  const stats = await fs.lstat(symlinkPath);
  if (!stats.isSymbolicLink()) {
    return false;
  }

  const target = await fs.readlink(symlinkPath);
  return path.resolve(path.dirname(symlinkPath), target) === targetPath;
}

async function generateShellProfile() {
  const filePath = path.join(HOME, ".zprofile");
  const content = `
export DOTFILES_HOME="${DOTFILES_HOME}";
export ZDOTDIR="$DOTFILES_HOME/shell/zsh";
`;

  try {
    await fs.writeFile(filePath, content, { flag: "wx" });
    console.log(`writeFile ${filePath}`);
  } catch (err) {
    if (!(err instanceof Error && "code" in err && err.code === "EEXIST")) {
      throw err;
    }

    if (!(await hasMatchingContent(filePath, content))) {
      console.warn(`Keeping existing path: ${filePath}`);
    }
  }
}

async function hasMatchingContent(filePath: string, content: string) {
  const stats = await fs.lstat(filePath);
  return stats.isFile() && (await fs.readFile(filePath, "utf8")) === content;
}

async function installPackages(provider: string, packages: readonly string[], installCommand: string) {
  console.log(`Installing ${provider} packages.`);

  for (const packageName of packages) {
    const executable = PACKAGE_EXECUTABLES[packageName] ?? packageName;
    console.log(`Checking for "${executable}" on PATH.`);

    const { stdout, stderr } = await exec(
      `command -v "${executable}" >/dev/null || ${installCommand} "${packageName}"`,
    );

    if (stdout) {
      console.log(stdout);
    }

    if (stderr) {
      console.log(stderr);
    }
  }
}
