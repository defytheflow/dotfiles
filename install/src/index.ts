import { parseArgs } from "node:util";

import { install } from "./commands/install";
import { link } from "./commands/link";

const HELP = `Usage: bun dots <command> [options]

  install [package ...]  Install selected Homebrew, npm or pipx tools after confirmation.
                         Omit package names for the default Homebrew set.

  -h, --help             Show this help message.`;

async function main(args: string[]) {
    const { values, positionals } = parseArgs({
        args,
        allowPositionals: true,
        options: {
            help: { type: "boolean", short: "h" },
        },
    });

    if (args.length === 0 || values.help) {
        console.log(HELP);
        return;
    }

    const [command, ...targets] = positionals;

    switch (command) {
        case "install":
            await install(targets);
            break;

        case "link":
            await link(targets);
            break;

        default:
            console.error(HELP);
            process.exitCode = 1;
    }
}

main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    console.error("Run bun dots --help for usage.");

    process.exitCode = 1;
});
