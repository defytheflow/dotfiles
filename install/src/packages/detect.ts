import { accessSync, constants, statSync } from "node:fs";
import { delimiter, resolve } from "node:path";

import type { Package } from "./inventory";

export function detectPackage(pkg: Package): { command: string; path?: string } {
    const command = pkg.command ?? pkg.name;
    const directories = (process.env.PATH ?? "").split(delimiter);

    for (const directory of directories) {
        if (!directory) {
            continue;
        }

        const path = resolve(directory, command);
        try {
            if (statSync(path, { throwIfNoEntry: false })?.isFile()) {
                accessSync(path, constants.X_OK);
                return { command, path };
            }
        } catch {
            // An inaccessible entry or a broken link should not hide a later match.
        }
    }

    return { command };
}
