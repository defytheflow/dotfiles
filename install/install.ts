import * as os from "node:os";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import * as util from "node:util";
import { exec as nodeExec } from "node:child_process";
import { configs } from "./configs";
import { checkInventory } from "./doctor";

const exec = util.promisify(nodeExec);

const HOME = os.homedir();
const XDG_CONFIG_HOME = process.env.XDG_CONFIG_HOME || path.join(HOME, ".config");
const DOTFILES_HOME = path.dirname(__dirname);

const MY_HOME = path.join(DOTFILES_HOME, "home");
const MY_XDG_CONFIG_HOME = path.join(DOTFILES_HOME, "xdg_config");

const BREW_PACKAGES = ["bat", "composer", "fastfetch", "fd", "fzf", "git-delta", "gh", "neovim", "pipx", "ripgrep", "tmux", "tree-sitter-cli"];
const NPM_PACKAGES = ["@antfu/ni", "npkill", "pnpm", "prettier", "sql-formatter"];
const PIP_PACKAGES = ["black", "flake8", "isort"];

const commands = ["list", "link", "install", "shell", "setup", "doctor"];

const help = `Usage: bun install/install.ts <command> [targets...] [options]

Requires Bun. No package installation is needed to run this CLI.

Commands:
  list [configs]                 Show configurations by category
  doctor                         Check the configuration inventory

Planned commands:
  link <configs...>              Link selected configurations
  install <packages...>          Install selected tools
  shell                          Configure shell startup
  setup                          Set up the essentials

Options:
  -h, --help          Show this help
  -v, --verbose       Show source paths with list

Planned options:
  -n, --dry-run       Preview changes without applying them
  -y, --yes           Skip confirmation without replacing existing files
      --all           Select all applicable non-legacy items
      --group <name>  Select a package group`;

function listConfigs(verbose: boolean) {
  const platforms = { darwin: "macOS", linux: "Linux", win32: "Windows" };
  for (const category of ["essential", "optional", "legacy"]) {
    console.log(category);
    for (const [name, config] of Object.entries(configs)) {
      if (config.category !== category) continue;
      const label = config.platform ? ` (${platforms[config.platform]} only)` : "";
      console.log(`  ${name}${label}`);
      if (verbose) {
        for (const source of config.sources) console.log(`    ${source}`);
      }
    }
    console.log();
  }
}

function main(args: string[]) {
  const { values, positionals } = util.parseArgs({
    args,
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      "dry-run": { type: "boolean", short: "n" },
      yes: { type: "boolean", short: "y" },
      verbose: { type: "boolean", short: "v" },
      all: { type: "boolean" },
      group: { type: "string" },
    },
  });

  if (args.length === 0 || values.help) {
    console.log(help);
    return;
  }

  const [command, ...targets] = positionals;
  if (!command) throw new Error("Missing command.");
  if (!commands.includes(command)) throw new Error(`Unknown command: ${command}`);
  if (command === "doctor") {
    if (args.length !== 1) throw new Error("Usage: doctor");
    const sources = Object.values(configs).flatMap(config => config.sources);
    const issues = checkInventory(DOTFILES_HOME, sources);
    if (issues.length === 0) {
      console.log("Configuration inventory looks good.");
    } else {
      for (const issue of issues) console.error(issue);
      process.exitCode = 1;
    }
    return;
  }
  if (command === "list") {
    if (targets.length > 1 || (targets.length === 1 && targets[0] !== "configs")) {
      throw new Error("Usage: list [configs] [--verbose]");
    }
    if (values.all || values.yes || values["dry-run"] || values.group !== undefined) {
      throw new Error("Only --verbose and --help are supported with list.");
    }
    return listConfigs(values.verbose ?? false);
  }
  throw new Error(`Command "${command}" is not implemented yet.`);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  console.error("Run bun install/install.ts --help for usage.");
  process.exitCode = 1;
}

// Kept for reference while we migrate each step. Never run this as a fallback.
async function legacyInstall() {
  await createSymlinks();
  await generateShellProfile();
  await installPackages("brew", BREW_PACKAGES, brewInstall);
  await installPackages("npm", NPM_PACKAGES, npmInstall);
  await installPackages("pip", PIP_PACKAGES, pipInstall);
}

const brewInstall: InstallFn = name =>
  `brew ls --versions "${name}" >/dev/null || brew install "${name}"`;

const npmInstall: InstallFn = name =>
  `npm list --global "${name}" >/dev/null || npm install -g "${name}"`;

const pipInstall: InstallFn = name => `command -v "${name}" >/dev/null  || pipx install "${name}"`;

async function linkCodexInstructions() {
  const source = path.join(DOTFILES_HOME, "codex/AGENTS.md");
  const codexHome = process.env.CODEX_HOME || path.join(HOME, ".codex");
  const destination = path.join(codexHome, "AGENTS.md");

  await fs.access(source);
  await fs.mkdir(codexHome, { recursive: true, mode: 0o700 });

  // Never replace personal instructions, including a link to another checkout.
  try {
    await fs.symlink(source, destination);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    const existing = await fs.lstat(destination);
    if (existing.isSymbolicLink() && path.resolve(codexHome, await fs.readlink(destination)) === source) {
      return;
    }
    console.warn(`Keeping existing ${destination}. Review it before linking ${source}.`);
  }
}

async function createSymlinks() {
  await linkCodexInstructions();

  for (const fileOrDirName of (await fs.readdir(MY_XDG_CONFIG_HOME)).sort(sortAlpha)) {
    await symlink(
      path.join(MY_XDG_CONFIG_HOME, fileOrDirName),
      path.join(XDG_CONFIG_HOME, fileOrDirName),
    );
  }

  for (const fileOrDirName of (await fs.readdir(MY_HOME)).sort(sortAlpha)) {
    await symlink(path.join(MY_HOME, fileOrDirName), path.join(HOME, fileOrDirName));
  }

  await symlink(
    path.join(DOTFILES_HOME, "vscode"),
    path.join(HOME, "Library/Application Support/Code/User"),
  );

  function sortAlpha(a: string, b: string) {
    return a.localeCompare(b);
  }
}

async function symlink(targetPath: string, symlinkPath: string) {
  if (targetPath.endsWith(".ipython")) {
    // TODO: figure out how to handle .ipython like case
    try {
      await fs.mkdir(path.join(symlinkPath, "profile_default"), { recursive: true });
    } catch (err) {
      console.error("mkdir err", err);
      return;
    }
    targetPath = path.join(targetPath, "profile_default", "ipython_config.py");
    symlinkPath = path.join(symlinkPath, "profile_default", "ipython_config.py");
  }

  try {
    await fs.unlink(symlinkPath);
  } catch (err) {
    console.error("unlink err", err);
  }

  try {
    await fs.symlink(targetPath, symlinkPath);
    console.log(`symlink ${symlinkPath} -> ${targetPath}`);
  } catch (err) {
    console.error("symlink err", err);
  }
}

async function generateShellProfile() {
  const content = `
export DOTFILES_HOME="${DOTFILES_HOME}";
export ZDOTDIR="$DOTFILES_HOME/shell/zsh";
`;

  try {
    const filePath = path.join(HOME, ".zprofile");
    await fs.writeFile(filePath, content);
    console.log(`writeFile ${filePath}`);
  } catch (err) {
    console.error("writeFile err", err);
  }
}

type InstallFn = (packageName: string) => string;

async function installPackages(provider: string, packages: readonly string[], command: InstallFn) {
  console.log(`Installing ${provider} packages.`);

  await Promise.all(
    packages.map(async function installPackage(package_: string) {
      console.log(`Checking that "${package_}" exists.`);

      const { stdout, stderr } = await exec(command(package_));

      if (stdout) {
        console.log(stdout);
      }

      if (stderr) {
        console.log(stderr);
      }
    }),
  );
}
