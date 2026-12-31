import { join } from "node:path";
import { configs } from "../configs";
import { destinationFor, destinationStatus } from "../destinations";

const styles = { bold: 1, dim: 2, red: 31, green: 32, yellow: 33 };

function style(name: keyof typeof styles, text: string) {
  if (!process.stdout.isTTY || process.env.NO_COLOR || process.env.TERM === "dumb") return text;
  return `\x1b[${styles[name]}m${text}\x1b[0m`;
}

function formatStatus(status: string) {
  switch (status) {
    case "linked": return style("green", "✓ linked");
    case "missing": return style("yellow", "○ missing");
    case "conflict": return style("red", "! conflict");
    default: return style("dim", status);
  }
}

export function list(verbose: boolean) {
  const platforms = { darwin: "macOS", linux: "Linux", win32: "Windows" };
  const width = Math.max(...Object.keys(configs).map(name => name.length));
  for (const category of ["essential", "optional", "legacy"]) {
    console.log(style("bold", category[0].toUpperCase() + category.slice(1)));
    for (const [name, config] of Object.entries(configs)) {
      if (config.category !== category) continue;
      const prefix = `  ${name.padEnd(width)}  `;
      const label = config.platform ? style("dim", `(${platforms[config.platform]} only)`) : "";
      if (config.platform && config.platform !== process.platform) {
        console.log(prefix + label);
        if (verbose) for (const source of config.sources) console.log(style("dim", `    ${source}`));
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
