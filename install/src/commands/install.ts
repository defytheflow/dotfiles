import { spawnSync } from "node:child_process";

import { BREW_PACKAGES } from "../packages";
import { confirm } from "../utils/confirm";

export async function installPackages(requested: string[]): Promise<void> {
    const packages = requested.length ? [...new Set(requested)] : BREW_PACKAGES;
    const unknown = packages.filter((name) => !BREW_PACKAGES.includes(name));
    if (unknown.length) {
        throw new Error(`Unknown packages: ${unknown.join(", ")}`);
    }

    console.log(`brew install ${packages.join(" ")}`);
    if (!(await confirm("Install these packages?"))) {
        console.log("Cancelled.");
        return;
    }

    const result = spawnSync("brew", ["install", ...packages], {
        stdio: "inherit",
        env: { ...process.env, HOMEBREW_NO_INSTALL_UPGRADE: "1" },
    });
    if (result.error) {
        throw result.error;
    }

    process.exitCode = result.status ?? 1;
}
