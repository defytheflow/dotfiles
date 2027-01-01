import { join } from "node:path";

import { CONFIGS } from "../configs";
import { destinationFor, destinationStatus } from "../destinations";
import { PACKAGE_GROUPS } from "../packages";
import { style } from "../utils/style";

type ListOptions = {
  verbose?: boolean;
};

export function listConfigs(options: ListOptions = {}): void {
  const { verbose = false } = options;

  const platforms = { darwin: "macOS", linux: "Linux", win32: "Windows" };
  const width = Math.max(...Object.keys(CONFIGS).map(name => name.length));

  for (const category of ["essential", "optional", "legacy"]) {
    console.log(style("bold", category[0].toUpperCase() + category.slice(1)));

    for (const [name, config] of Object.entries(CONFIGS)) {
      if (config.category !== category) {
        continue;
      }

      const prefix = `  ${name.padEnd(width)}  `;
      const label = config.platform ? style("dim", `(${platforms[config.platform]} only)`) : "";

      if (config.platform && config.platform !== process.platform) {
        console.log(prefix + label);

        if (verbose) {
          for (const source of config.sources) {
            console.log(style("dim", `    ${source}`));
          }
        }

        continue;
      }

      const entries = config.sources.map(source => {
        const target = destinationFor(source);
        const status = target
          ? destinationStatus(join(__dirname, "../..", source), target)
          : name === "zsh" ? "shell command" : "unmapped";

        return { source, target, status };
      });

      const statuses = new Set(entries.map(entry => entry.status));
      const summary = [...statuses].map(formatStatus).join(", ") || "no sources";
      console.log(prefix + summary + (label ? `  ${label}` : ""));

      if (verbose) {
        for (const { source, target, status } of entries) {
          const paths = target ? `${source} → ${target}` : source;
          console.log(`    ${style("dim", paths)}  ${formatStatus(status)}`);
        }
      }
    }

    console.log();
  }
}

export function listPackages(options: ListOptions = {}): void {
  for (const [name, group] of Object.entries(PACKAGE_GROUPS)) {
    const selection = group.default ? "default" : "optional";
    console.log(style("bold", `${name} (${selection})`));

    if (options.verbose) {
      for (const [provider, packages] of Object.entries(group.packages)) {
        console.log(`  ${provider.padEnd(10)}  ${packages.join(", ")}`);
      }
    } else {
      console.log(`  ${Object.values(group.packages).flat().join(", ")}`);
    }

    console.log();
  }
}

function formatStatus(status: string) {
  switch (status) {
    case "linked":
      return style("green", "✓ linked");
    case "missing":
      return style("yellow", "○ missing");
    case "conflict":
      return style("red", "! conflict");
    default:
      return style("dim", status);
  }
}
