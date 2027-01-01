import { spawnSync } from "node:child_process";

import { detectPackage } from "../detect";
import { PACKAGE_GROUPS, type Provider } from "../packages";
import { confirm } from "../utils/confirm";
import { style } from "../utils/style";

type InstallOptions = {
  all?: boolean;
  dryRun?: boolean;
  groups?: string[];
  yes?: boolean;
  verbose?: boolean;
};

const INSTALL_COMMANDS: Record<Provider, string[]> = {
  brew: ["brew", "install"],
  "brew cask": ["brew", "install", "--cask"],
  npm: ["npm", "install", "--global"],
  pnpm: ["pnpm", "add", "--global"],
  pipx: ["pipx", "install"],
  "go install": ["go", "install"],
};

const GO_MODULES: Record<string, string> = {
  gopls: "golang.org/x/tools/gopls",
  staticcheck: "honnef.co/go/tools/cmd/staticcheck",
};

export async function install(names: string[], options: InstallOptions = {}): Promise<void> {
  const pending = previewInstall(names, options);
  if (options.dryRun || !pending.length) {
    return;
  }

  const approved = await confirm("Install missing packages?", { yes: options.yes });
  if (!approved) {
    console.log("Cancelled. No changes made.");
    return;
  }

  for (const { name, command } of pending) {
    // An earlier installation may have provided this tool as a dependency.
    if (detectPackage(name).path) {
      console.log(style("green", `✓ skip  ${name}`));
      continue;
    }

    const [program, ...args] = command;
    console.log(style("bold", command.join(" ")));

    const result = spawnSync(program, args, { stdio: "inherit" });
    if (result.error) {
      throw new Error(`Cannot run ${program} for ${name}: ${result.error.message}`);
    }

    if (result.status !== 0) {
      throw new Error(`Failed to install ${name} (${result.signal ?? result.status}).`);
    }

    const detected = detectPackage(name);
    if (!detected.path) {
      throw new Error(`${program} finished, but ${detected.command} is missing from PATH. Check PATH before retrying.`);
    }

    console.log(style("green", `✓ installed  ${name}`));
  }
}

function previewInstall(names: string[], options: InstallOptions) {
  const packages = selectPackages(names, options);

  let currentGroup = "";
  const pending: { name: string; command: string[] }[] = [];
  let skip = 0;

  console.log(style("bold", options.dryRun ? "Dry run — no changes" : "Proposed installations"));

  for (const { group, name, provider } of packages) {
    if (group !== currentGroup) {
      console.log(style("bold", `\n${group}`));
      currentGroup = group;
    }

    const { path } = detectPackage(name);
    if (path) {
      const detail = options.verbose ? `  ${path}` : "";
      console.log(`  ${style("green", "✓ skip")}     ${name}${detail}`);
      skip++;
      continue;
    }

    const command = installCommand(provider, name);
    console.log(`  ${style("yellow", "+ install")}  ${name.padEnd(18)}  ${command.join(" ")}`);
    pending.push({ name, command });
  }

  console.log(`\nInstall ${pending.length} · Skip ${skip}`);

  return pending;
}

function selectPackages(names: string[], options: InstallOptions) {
  const { groups = [], all = false } = options;
  const selections = [all, names.length, groups.length].filter(Boolean);
  if (selections.length > 1) {
    throw new Error("Choose package names, --group or --all separately.");
  }

  if (!selections.length) {
    throw new Error("Specify package names, --group <name> or --all.");
  }

  for (const group of groups) {
    if (!Object.hasOwn(PACKAGE_GROUPS, group)) {
      throw new Error(`Unknown package group: ${group}`);
    }
  }

  const selected: { group: string; name: string; provider: Provider }[] = [];

  for (const [group, { packages }] of Object.entries(PACKAGE_GROUPS)) {
    if (groups.length && !groups.includes(group)) {
      continue;
    }

    for (const [provider, entries] of Object.entries(packages)) {
      for (const name of entries) {
        if (!names.length || names.includes(name)) {
          selected.push({ group, name, provider: provider as Provider });
        }
      }
    }
  }

  for (const name of names) {
    if (!selected.some(pkg => pkg.name === name)) {
      throw new Error(`Unknown package: ${name}`);
    }
  }

  return selected;
}

function installCommand(provider: Provider, name: string) {
  if (provider === "go install") {
    const module = GO_MODULES[name];
    if (!module) {
      throw new Error(`Missing Go module for ${name}.`);
    }

    return [...INSTALL_COMMANDS[provider], `${module}@latest`];
  }

  return [...INSTALL_COMMANDS[provider], name];
}
