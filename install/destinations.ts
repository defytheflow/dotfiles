import { existsSync, lstatSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, sep } from "node:path";

import { getDestinationFor, type Config } from "./configs";

const HOME = homedir();
const ROOT = join(__dirname, "..");

type Link = { source: string; target: string };

export function resolveConfigs(
    configs: Record<string, Config>,
    options: { root?: string } = {},
): { links: Link[]; issues: string[] } {
    const root = realpathSync(options.root ?? ROOT);
    const links: Link[] = [];
    const issues: string[] = [];

    for (const [name, config] of Object.entries(configs)) {
        if (!config.sources.length) {
            issues.push(`No sources found for ${name}.`);
        }

        for (const source of config.sources) {
            if (source.split("/").some(part => !part || part === "." || part === "..")) {
                issues.push(`Invalid source path: ${source}`);
                continue;
            }

            const absolute = join(root, source);
            if (!existsSync(absolute)) {
                issues.push(`Missing source: ${source}`);
                continue;
            }

            if (!realpathSync(absolute).startsWith(root + sep)) {
                issues.push(`Source outside repository: ${source}`);
                continue;
            }

            if (config.shell || (config.platform && config.platform !== process.platform)) {
                continue;
            }

            const target = getDestinationFor(source);
            if (!target || !isAbsolute(target)) {
                issues.push(`No absolute destination for ${source}.`);
                continue;
            }

            const overlap = links.find(link =>
                link.target === target || link.target.startsWith(target + sep) || target.startsWith(link.target + sep)
            );
            if (overlap) {
                issues.push(`Overlapping destinations for ${overlap.source} and ${source}: ${target}`);
                continue;
            }

            links.push({ source, target });
        }
    }

    return { links, issues };
}

export function getDestinationStatus(
    source: string,
    target: string,
): "linked" | "missing" | "conflict" {
    try {
        // lstat sees broken links even when their targets no longer exist.
        if (!lstatSync(target, { throwIfNoEntry: false })) {
            let parent = dirname(target);

            // Avoid adding files through a directory link into another checkout.
            while (parent !== HOME && parent !== dirname(parent)) {
                const entry = lstatSync(parent, { throwIfNoEntry: false });
                if (entry && !entry.isDirectory()) {
                    return "conflict";
                }

                parent = dirname(parent);
            }

            return "missing";
        }

        // A linked parent directory can already provide the requested file.
        return realpathSync(target) === realpathSync(source) ? "linked" : "conflict";
    } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code === "ENOENT" || code === "ENOTDIR" || code === "ELOOP") {
            return "conflict";
        }

        throw error;
    }
}
