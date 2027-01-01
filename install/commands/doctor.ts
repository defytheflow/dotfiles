import { spawnSync } from "node:child_process";
import { join } from "node:path";

import { CONFIGS, getConfigIssues, type Config } from "../configs";
import { resolveConfigs } from "../destinations";
import { getProviderIssues } from "../packages";

type DoctorOptions = {
    root?: string;
    configs?: Record<string, Config>;
};

const EXCLUDED_DIRECTORIES = ["install/", "legacy/install/"];
const EXCLUDED_FILES = new Set([".gitignore", ".prettierrc.js", "shell/zsh/.zprofile"]);

export function doctor(options: DoctorOptions = {}): string[] {
    const { root = join(__dirname, "../.."), configs = CONFIGS } = options;
    const issues = [...getConfigIssues(configs), ...getProviderIssues()];
    issues.push(...resolveConfigs(configs, { root }).issues);

    const args = ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "--", "."];
    const files = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    if (files.error || files.status !== 0) {
        const reason = files.error?.message ?? files.stderr.trim();
        issues.push(`Cannot check repository coverage with git ls-files: ${reason}`);
        return issues;
    }

    const sources = Object.values(configs).flatMap(config => config.sources);

    for (const path of files.stdout.split("\0")) {
        if (!path || EXCLUDED_FILES.has(path)) {
            continue;
        }

        if (EXCLUDED_DIRECTORIES.some(directory => path.startsWith(directory))) {
            continue;
        }

        // A linked directory covers all files beneath it.
        if (!sources.some(source => path === source || path.startsWith(source + "/"))) {
            issues.push(`Unregistered configuration: ${path}`);
        }
    }

    return issues;
}
