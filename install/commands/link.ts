import { existsSync } from "node:fs";
import { join } from "node:path";

import { CONFIGS } from "../configs";
import { destinationFor, destinationStatus } from "../destinations";
import { style } from "../utils/style";

type LinkOptions = {
  all?: boolean;
  verbose?: boolean;
};

export function previewLinks(names: string[], options: LinkOptions = {}): void {
  const { all = false, verbose = false } = options;

  if (all && names.length) {
    throw new Error("Choose named configurations or --all.");
  }

  if (all) {
    names = Object.keys(CONFIGS).filter(name => {
      const { category, platform } = CONFIGS[name];
      return name !== "zsh" && category !== "legacy" && (!platform || platform === process.platform);
    });
  }

  if (!names.length) {
    throw new Error("Choose configurations from list or use --all.");
  }

  const actions = {
    missing: style("yellow", "+ create"),
    linked: style("green", "✓ skip"),
    conflict: style("red", "! preserve"),
  };

  const counts = { missing: 0, linked: 0, conflict: 0 };
  const lines: string[] = [];

  for (const name of new Set(names)) {
    if (!Object.hasOwn(CONFIGS, name)) {
      throw new Error(`Unknown configuration: ${name}`);
    }

    if (name === "zsh") {
      throw new Error("Zsh is handled separately by the planned shell command.");
    }

    const { sources, platform } = CONFIGS[name];

    if (platform && platform !== process.platform) {
      throw new Error(`${name} requires ${platform}.`);
    }

    if (!sources.length) {
      throw new Error(`No sources found for ${name}.`);
    }

    for (const source of sources) {
      const absolute = join(__dirname, "../..", source);

      if (!existsSync(absolute)) {
        throw new Error(`Missing source: ${source}`);
      }

      const target = destinationFor(source);

      if (!target) {
        throw new Error(`No destination for ${source}.`);
      }

      const status = destinationStatus(absolute, target);
      counts[status]++;

      const paths = verbose || status === "missing" ? `${source} → ${target}` : target;
      lines.push(`  ${actions[status]}  ${paths}`);
    }
  }

  console.log(style("bold", "Dry run — no changes"));

  for (const line of lines) {
    console.log(line);
  }

  console.log(`\nCreate ${counts.missing} · Skip ${counts.linked} · Preserve ${counts.conflict}`);
}
