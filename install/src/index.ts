import { installPackages } from "./commands/install";

async function main(args: string[]) {
    const [command, ...targets] = args;
    if (command !== "install") {
        console.error("Usage: bun dots install [package ...]");
        process.exitCode = 1;
        return;
    }

    await installPackages(targets);
}

main(process.argv.slice(2)).catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
});
