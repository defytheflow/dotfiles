import { join } from "node:path";
import { configs } from "../configs";
import { destinationFor, destinationStatus } from "../destinations";

export function list(verbose: boolean) {
  const platforms = { darwin: "macOS", linux: "Linux", win32: "Windows" };
  for (const category of ["essential", "optional", "legacy"]) {
    console.log(category);
    for (const [name, config] of Object.entries(configs)) {
      if (config.category !== category) continue;
      const label = config.platform ? ` (${platforms[config.platform]} only)` : "";
      if (config.platform && config.platform !== process.platform) {
        console.log(`  ${name}${label}`);
        if (verbose) for (const source of config.sources) console.log(`    ${source}`);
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
      console.log(`  ${name}${label}  [${[...statuses].join(", ") || "no sources"}]`);
      if (verbose) {
        for (const { source, target, status } of entries) {
          console.log(`    ${source} → ${target ? `${target} [${status}]` : status}`);
        }
      }
    }
    console.log();
  }
}
