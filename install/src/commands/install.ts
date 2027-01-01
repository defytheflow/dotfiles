import { execFileSync, spawnSync } from "node:child_process";

import { BREW_PACKAGES, NPM_PACKAGES, PIPX_PACKAGES } from "../packages";
import { confirm } from "../utils/confirm";

export async function install(requested: string[]): Promise<void> {
    const packages = requested.length ? [...new Set(requested)] : BREW_PACKAGES;
    const commands = buildInstallCommands(packages);
    if (!commands.length) {
        console.log("All requested tools are already installed.");
        return;
    }

    for (const command of commands) {
        console.log(command.join(" "));
    }

    if (!(await confirm("Install these packages?"))) {
        console.log("Cancelled.");
        return;
    }

    for (const [program, ...args] of commands) {
        const result = spawnSync(program, args, {
            stdio: "inherit",
            env: { ...process.env, HOMEBREW_NO_INSTALL_UPGRADE: "1" },
        });
        if (result.error) {
            throw result.error;
        }

        if (result.status !== 0) {
            process.exitCode = result.status ?? 1;
            return;
        }
    }
}

function buildInstallCommands(packages: string[]) {
    const known = [...BREW_PACKAGES, ...NPM_PACKAGES, ...PIPX_PACKAGES];
    const unknown = packages.filter((name) => !known.includes(name));
    if (unknown.length) {
        throw new Error(`Unknown packages: ${unknown.join(", ")}`);
    }

    const brew = packages.filter((name) => BREW_PACKAGES.includes(name));
    const npm = packages.filter((name) => NPM_PACKAGES.includes(name));
    const pipx = packages.filter((name) => PIPX_PACKAGES.includes(name) && !hasCommand(name));
    if (pipx.length && !hasCommand("pipx")) {
        brew.push("pipx");
    }

    const commands: string[][] = [];
    if (brew.length) {
        commands.push(["brew", "install", ...brew]);
    }

    if (npm.length) {
        const missing = getMissingNpmPackages(npm);
        if (missing.length) {
            commands.push(["npm", "install", "--global", ...missing]);
        }
    }

    for (const name of pipx) {
        commands.push(["pipx", "install", name]);
    }

    return commands;
}

function hasCommand(name: string) {
    return spawnSync("which", [name], { stdio: "ignore" }).status === 0;
}

function getMissingNpmPackages(packages: string[]) {
    const output = execFileSync("npm", ["list", "--global", "--depth=0", "--json"], {
        encoding: "utf8",
    });
    const { dependencies = {} } = JSON.parse(output);

    return packages.filter((name) => !Object.hasOwn(dependencies, name));
}
