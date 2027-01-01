import { installPackages } from "./commands/install.js";

async function main() {
    const [command, ...args] = process.argv.slice(2);
    if (command !== "install") {
        console.error("Usage: bun dots install [package ...]");
        process.exitCode = 1;
        return;
    }

    await installPackages(args);
}

main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
});
