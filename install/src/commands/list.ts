import { join } from "node:path";

import { CATEGORIES, CONFIGS, getDestinationFor, PLATFORMS, REPO_ROOT } from "../configs/inventory";
import { getDestinationStatus } from "../configs/destinations";
import { detectPackage } from "../packages/detect";
import { PACKAGE_GROUPS, getPackagesIn } from "../packages/inventory";
import { style } from "../utils/style";

type ListOptions = {
    verbose?: boolean;
};

export function listConfigs(options: ListOptions = {}): void {
    const { verbose = false } = options;

    const width = Math.max(...Object.keys(CONFIGS).map(name => name.length));

    for (const category of CATEGORIES) {
        console.log(style("bold", category[0].toUpperCase() + category.slice(1)));

        for (const [name, config] of Object.entries(CONFIGS)) {
            if (config.category !== category) {
                continue;
            }

            const prefix = `  ${name.padEnd(width)}  `;
            const label = config.platform ? style("dim", `(${PLATFORMS[config.platform]} only)`) : "";

            if (config.platform && config.platform !== process.platform) {
                console.log(prefix + label);

                if (verbose) {
                    for (const source of config.sources) {
                        console.log(style("dim", `    ${source}`));
                    }
                }

                continue;
            }

            const entries = config.sources.map(source => {
                const target = getDestinationFor(source);
                const status = target
                    ? getDestinationStatus(join(REPO_ROOT, source), target)
                    : config.shell ? "shell command" : "unmapped";

                return { source, target, status };
            });

            const statuses = new Set(entries.map(entry => entry.status));
            const summary = [...statuses].map(formatStatus).join(", ") || "no sources";
            console.log(prefix + summary + (label ? `  ${label}` : ""));

            if (verbose) {
                for (const { source, target, status } of entries) {
                    const paths = target ? `${source} → ${target}` : source;
                    console.log(`    ${style("dim", paths)}  ${formatStatus(status)}`);
                }
            }
        }

        console.log();
    }
}

export function listPackages(options: ListOptions = {}): void {
    let installed = 0;
    let missing = 0;

    if (options.verbose) {
        console.log("  Status       Package             Install via  Executable");
    }

    for (const [name, group] of Object.entries(PACKAGE_GROUPS)) {
        const selection = group.default ? "default" : "optional";
        console.log(style("bold", `${name} (${selection})`));

        const available: string[] = [];
        const absent: string[] = [];

        for (const pkg of getPackagesIn(group)) {
            const { command, path } = detectPackage(pkg);
            if (path) {
                available.push(pkg.name);
            } else {
                absent.push(pkg.name);
            }

            if (options.verbose) {
                const status = path ? formatStatus("installed") : formatStatus("missing") + "  ";
                const executable = path ?? `${command} (not on PATH)`;
                console.log(`  ${status}  ${pkg.name.padEnd(18)}  ${pkg.provider.padEnd(11)}  ${executable}`);
            }
        }

        if (!options.verbose) {
            if (available.length) {
                console.log(`  ${formatStatus("installed")}  ${available.join(", ")}`);
            }

            if (absent.length) {
                console.log(`  ${formatStatus("missing")}    ${absent.join(", ")}`);
            }
        }

        installed += available.length;
        missing += absent.length;
        console.log();
    }

    console.log(`${installed} installed · ${missing} missing`);
}

function formatStatus(status: string) {
    switch (status) {
        case "installed":
            return style("green", "✓ installed");

        case "linked":
            return style("green", "✓ linked");

        case "missing":
            return style("yellow", "○ missing");

        case "conflict":
            return style("red", "! conflict");

        default:
            return style("dim", status);
    }
}
