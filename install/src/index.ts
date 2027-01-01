import { installPackages } from "./commands/install";

async function main(args: string[]) {
    const [command, ...targets] = args;

    switch (command) {
        case "install":
            await installPackages(targets);
            break;

        default:
            console.error("Usage: bun dots install [package ...]");
            process.exitCode = 1;
    }
}

main(process.argv.slice(2)).catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
});
