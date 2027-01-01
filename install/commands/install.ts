import { detectPackage } from "../detect";
import { PACKAGE_GROUPS, type Provider } from "../packages";
import { style } from "../utils/style";

type PreviewOptions = {
  all?: boolean;
  groups?: string[];
  verbose?: boolean;
};

const INSTALL_COMMANDS: Record<Provider, string> = {
  brew: "brew install",
  "brew cask": "brew install --cask",
  npm: "npm install --global",
  pnpm: "pnpm add --global",
  pipx: "pipx install",
  "go install": "go install",
};

const GO_MODULES: Record<string, string> = {
  gopls: "golang.org/x/tools/gopls",
  staticcheck: "honnef.co/go/tools/cmd/staticcheck",
};

export function previewInstall(names: string[], options: PreviewOptions = {}): void {
  const packages = selectPackages(names, options);

  let currentGroup = "";
  let install = 0;
  let skip = 0;

  console.log(style("bold", "Dry run — no changes"));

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
    console.log(`  ${style("yellow", "+ install")}  ${name.padEnd(18)}  ${command}`);
    install++;
  }

  console.log(`\nInstall ${install} · Skip ${skip}`);
}

function selectPackages(names: string[], options: PreviewOptions) {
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

    return `${INSTALL_COMMANDS[provider]} ${module}@latest`;
  }

  return `${INSTALL_COMMANDS[provider]} ${name}`;
}
