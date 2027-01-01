import { parseArgs } from "node:util";

import { install } from "./commands/install";
import { link } from "./commands/link";

async function main(args: string[]) {
    const { positionals } = parseArgs({ args, allowPositionals: true });
    const [command, ...targets] = positionals;

    switch (command) {
        case "install":
            await install(targets);
            break;

        case "link":
            await link(targets);
            break;

        default:
            console.error("Usage: bun dots install [package ...]");
            console.error("       bun dots link [config ...]");
            process.exitCode = 1;
    }
}

main(process.argv.slice(2)).catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
});
