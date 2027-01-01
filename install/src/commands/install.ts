import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { BREW_PACKAGES } from "../packages.js";

export async function installPackages(requested: string[]): Promise<void> {
    const packages = requested.length ? [...new Set(requested)] : BREW_PACKAGES;
    const unknown = packages.filter((name) => !BREW_PACKAGES.includes(name));
    if (unknown.length) {
        throw new Error(`Unknown packages: ${unknown.join(", ")}`);
    }

    console.log(`brew install ${packages.join(" ")}`);
    if (!(await confirmInstall())) {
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

async function confirmInstall() {
    const input = createInterface({ input: process.stdin, output: process.stdout });
    process.stdout.write("Install these packages? [y/N] ");

    for await (const line of input) {
        input.close();

        const answer = line.trim().toLowerCase();
        return answer === "y" || answer === "yes";
    }

    return false;
}
