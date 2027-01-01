import { spawnSync } from "node:child_process";

import { detectPackage } from "../packages/detect";
import { INSTALL_COMMANDS, PACKAGE_GROUPS, getPackagesIn, type Package } from "../packages/inventory";
import { confirm } from "../utils/confirm";
import { style } from "../utils/style";

type InstallOptions = {
    all?: boolean;
    dryRun?: boolean;
    groups?: string[];
    yes?: boolean;
    verbose?: boolean;
};

export async function install(names: string[], options: InstallOptions = {}): Promise<void> {
    const pending = previewInstall(names, options);
    if (options.dryRun || !pending.length) {
        return;
    }

    const approved = await confirm("Install missing packages?", { yes: options.yes });
    if (!approved) {
        console.log("Cancelled. No changes made.");
        return;
    }

    for (const { pkg, command } of pending) {
        const { name } = pkg;

        // An earlier installation may have provided this tool as a dependency.
        if (detectPackage(pkg).path) {
            console.log(style("green", `✓ skip  ${name}`));
            continue;
        }

        const [program, ...args] = command;
        console.log(style("bold", command.join(" ")));

        const result = spawnSync(program, args, { stdio: "inherit" });
        if (result.error) {
            throw new Error(`Cannot run ${program} for ${name}: ${result.error.message}`);
        }

        if (result.status !== 0) {
            throw new Error(`Failed to install ${name} (${result.signal ?? result.status}).`);
        }

        const detected = detectPackage(pkg);
        if (!detected.path) {
            throw new Error(`${program} finished, but ${detected.command} is missing from PATH. Check PATH before retrying.`);
        }

        console.log(style("green", `✓ installed  ${name}`));
    }
}

function previewInstall(names: string[], options: InstallOptions) {
    const packages = selectPackages(names, options);

    let currentGroup = "";
    const pending: { pkg: Package; command: string[] }[] = [];
    let skip = 0;

    console.log(style("bold", options.dryRun ? "Dry run — no changes" : "Proposed installations"));

    for (const { group, pkg } of packages) {
        if (group !== currentGroup) {
            console.log(style("bold", `\n${group}`));
            currentGroup = group;
        }

        const { name } = pkg;
        const { path } = detectPackage(pkg);
        if (path) {
            const detail = options.verbose ? `  ${path}` : "";
            console.log(`  ${style("green", "✓ skip")}     ${name}${detail}`);
            skip++;
            continue;
        }

        const command = buildInstallCommand(pkg);
        console.log(`  ${style("yellow", "+ install")}  ${name.padEnd(18)}  ${command.join(" ")}`);
        pending.push({ pkg, command });
    }

    console.log(`\nInstall ${pending.length} · Skip ${skip}`);

    return pending;
}

function selectPackages(names: string[], options: InstallOptions) {
    const { groups = [], all = false } = options;
    const selections = [all, names.length, groups.length].filter(Boolean);
    if (selections.length > 1) {
        throw new Error("Choose package names, --group or --all separately.");
    }

    if (!selections.length) {
        throw new Error("Specify package names, --group <name> or --all.");
    }

    for (const group of groups) {
        if (!Object.hasOwn(PACKAGE_GROUPS, group)) {
            throw new Error(`Unknown package group: ${group}`);
        }
    }

    const selected: { group: string; pkg: Package }[] = [];

    for (const [group, inventory] of Object.entries(PACKAGE_GROUPS)) {
        if (groups.length && !groups.includes(group)) {
            continue;
        }

        for (const pkg of getPackagesIn(inventory)) {
            if (!names.length || names.includes(pkg.name)) {
                selected.push({ group, pkg });
            }
        }
    }

    for (const name of names) {
        if (!selected.some(({ pkg }) => pkg.name === name)) {
            throw new Error(`Unknown package: ${name}`);
        }
    }

    return selected;
}

function buildInstallCommand(pkg: Package) {
    const target = pkg.module ? `${pkg.module}@latest` : pkg.name;
    return [...INSTALL_COMMANDS[pkg.provider], target];
}
