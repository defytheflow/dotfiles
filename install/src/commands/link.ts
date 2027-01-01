import { existsSync, mkdirSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";

import { CONFIGS, REPO_ROOT } from "../configs/inventory";
import { getDestinationStatus, resolveConfigs } from "../configs/destinations";
import { confirm } from "../utils/confirm";
import { style } from "../utils/style";

type LinkOptions = {
    all?: boolean;
    dryRun?: boolean;
    verbose?: boolean;
    yes?: boolean;
};

export async function link(names: string[], options: LinkOptions = {}): Promise<void> {
    const pending = previewLinks(names, options);
    if (options.dryRun || !pending.length) {
        return;
    }

    const approved = await confirm("Apply changes?", { yes: options.yes });
    if (!approved) {
        console.log("Cancelled. No changes made.");
        return;
    }

    for (const { source, target } of pending) {
        if (!existsSync(source)) {
            throw new Error(`Missing source: ${source}`);
        }

        if (getDestinationStatus(source, target) !== "missing") {
            console.log(style("yellow", `Skipped changed destination: ${target}`));
            continue;
        }

        mkdirSync(dirname(target), { recursive: true, mode: 0o700 });

        // Creating the link directly also protects files added after the last check.
        try {
            symlinkSync(source, target);
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === "EEXIST") {
                console.log(style("yellow", `Skipped changed destination: ${target}`));
                continue;
            }

            throw error;
        }

        console.log(style("green", `✓ linked  ${target}`));
    }
}

function previewLinks(names: string[], options: LinkOptions) {
    const { all, dryRun, verbose } = options;
    if (all && names.length) {
        throw new Error("Choose named configurations or --all.");
    }

    if (all) {
        names = Object.keys(CONFIGS).filter(name => {
            const { category, platform, shell } = CONFIGS[name];
            return !shell && category !== "legacy" && (!platform || platform === process.platform);
        });
    }

    if (!names.length) {
        throw new Error("Choose configurations from list or use --all.");
    }

    for (const name of new Set(names)) {
        if (!Object.hasOwn(CONFIGS, name)) {
            throw new Error(`Unknown configuration: ${name}`);
        }

        if (CONFIGS[name].shell) {
            throw new Error(`${name} is handled separately by the planned shell command.`);
        }

        const { platform } = CONFIGS[name];
        if (platform && platform !== process.platform) {
            throw new Error(`${name} requires ${platform}.`);
        }
    }

    const selected = Object.fromEntries(names.map(name => [name, CONFIGS[name]]));
    const { links, issues } = resolveConfigs(selected);
    if (issues.length) {
        throw new Error(issues.join("\n"));
    }

    const actions = {
        missing: style("yellow", "+ create"),
        linked: style("green", "✓ skip"),
        conflict: style("red", "! preserve"),
    };

    const counts = { missing: 0, linked: 0, conflict: 0 };
    const lines: string[] = [];
    const pending: { source: string; target: string }[] = [];

    for (const { source, target } of links) {
        const absolute = join(REPO_ROOT, source);
        const status = getDestinationStatus(absolute, target);
        counts[status]++;

        if (status === "missing") {
            pending.push({ source: absolute, target });
        }

        const paths = verbose || status === "missing" ? `${source} → ${target}` : target;
        lines.push(`  ${actions[status]}  ${paths}`);
    }

    console.log(style("bold", dryRun ? "Dry run — no changes" : "Proposed links"));

    for (const line of lines) {
        console.log(line);
    }

    console.log(`\nCreate ${counts.missing} · Skip ${counts.linked} · Preserve ${counts.conflict}`);

    return pending;
}
