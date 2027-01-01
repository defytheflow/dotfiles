import { spawnSync } from "node:child_process";

import { BREW_PACKAGES, INSTALL_COMMANDS, NPM_PACKAGES, PACKAGE_COMMANDS, PIPX_PACKAGES } from "../packages";
import { confirm } from "../utils/confirm";

type Packages = {
    brew: string[];
    npm: string[];
    pipx: string[];
};

export async function install(requested: string[]): Promise<void> {
    const packages = requested.length > 0 ? [...new Set(requested)] : BREW_PACKAGES;

    const grouped = groupPackagesByManager(packages);
    const missing = detectMissingPackages(grouped);
    const commands = buildInstallCommands(missing);
    if (commands.length === 0) {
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

function groupPackagesByManager(packages: string[]): Packages {
    const known = [...BREW_PACKAGES, ...NPM_PACKAGES, ...PIPX_PACKAGES];
    const unknown = packages.filter((name) => !known.includes(name));
    if (unknown.length > 0) {
        throw new Error(`Unknown packages: ${unknown.join(", ")}`);
    }

    return {
        brew: packages.filter((name) => BREW_PACKAGES.includes(name)),
        npm: packages.filter((name) => NPM_PACKAGES.includes(name)),
        pipx: packages.filter((name) => PIPX_PACKAGES.includes(name)),
    };
}

function detectMissingPackages(packages: Packages): Packages {
    const brew = packages.brew.filter(isPackageMissing);
    const npm = packages.npm.filter(isPackageMissing);
    const pipx = packages.pipx.filter(isPackageMissing);

    if (pipx.length > 0 && !hasCommand("pipx")) {
        brew.push("pipx");
    }

    return { brew, npm, pipx };
}

function buildInstallCommands(packages: Packages): string[][] {
    const commands: string[][] = [];

    if (packages.brew.length > 0) {
        commands.push([...INSTALL_COMMANDS.brew, ...packages.brew]);
    }

    if (packages.npm.length > 0) {
        commands.push([...INSTALL_COMMANDS.npm, ...packages.npm]);
    }

    for (const name of packages.pipx) {
        commands.push([...INSTALL_COMMANDS.pipx, name]);
    }

    return commands;
}

function isPackageMissing(name: string) {
    const command = PACKAGE_COMMANDS[name] ?? name;
    return !hasCommand(command);
}

function hasCommand(name: string) {
    return spawnSync("which", [name], { stdio: "ignore" }).status === 0;
}
