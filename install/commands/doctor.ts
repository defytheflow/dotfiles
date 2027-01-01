import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { CONFIGS } from "../configs";

type DoctorOptions = {
  root?: string;
  sources?: string[];
};

export function doctor(options: DoctorOptions = {}): string[] {
  const {
    root = join(__dirname, "../.."),
    sources = Object.values(CONFIGS).flatMap(config => config.sources),
  } = options;

  const issues: string[] = [];

  for (const source of sources) {
    if (!existsSync(join(root, source))) {
      issues.push(`Missing source: ${source}`);
    }
  }

  function checkDirectory(directory: string) {
    for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
      if (entry.name === ".DS_Store") {
        continue;
      }

      const path = `${directory}/${entry.name}`;

      // A registered directory already covers everything inside it.
      if (sources.includes(path)) {
        continue;
      }

      if (entry.isDirectory() && sources.some(source => source.startsWith(path + "/"))) {
        checkDirectory(path);
      } else {
        issues.push(`Unregistered configuration: ${path}`);
      }
    }
  }

  for (const directory of ["home", "xdg_config"]) {
    if (existsSync(join(root, directory))) {
      checkDirectory(directory);
    }
  }

  return issues;
}
