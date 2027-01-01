import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { CONFIGS, configIssues, type Config } from "../configs";
import { resolveConfigs } from "../destinations";
import { providerIssues } from "../packages";

type DoctorOptions = {
  root?: string;
  configs?: Record<string, Config>;
};

export function doctor(options: DoctorOptions = {}): string[] {
  const { root = join(__dirname, "../.."), configs = CONFIGS } = options;
  const issues = [...configIssues(configs), ...providerIssues()];
  issues.push(...resolveConfigs(configs, { root }).issues);

  const sources = Object.values(configs).flatMap(config => config.sources);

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
