import { parseArgs } from "node:util";

import { doctor } from "./commands/doctor";
import { install } from "./commands/install";
import { link } from "./commands/link";
import { listConfigs, listPackages } from "./commands/list";

import { getConfigIssues } from "./configs";
import { getProviderIssues } from "./packages";

const COMMANDS = ["list", "link", "install", "shell", "setup", "doctor"];

const HELP = `Usage: bun install/install.ts <command> [targets...] [options]

Requires Bun. No package installation is needed to run this CLI.

Commands:
  list [configs]                 Show configurations by category
  list packages                  Show installed and missing tools by group
  install <packages...>          Install missing packages by name, --group or --all
  doctor                         Check configuration and package inventories
  link <configs...>              Create missing links after confirmation
  link --all                     Link applicable non-legacy configs except Zsh

Planned commands:
  shell                          Configure shell startup
  setup                          Set up the essentials

Options:
  -h, --help          Show this help
  -v, --verbose       Show paths and planned package providers
  -n, --dry-run       Preview links or packages without changes
  -y, --yes           Skip confirmation without replacing existing files
      --group <name>  Select a package group (repeatable)`;

async function main(args: string[]) {
    const { values, positionals } = parseArgs({
        args,
        allowPositionals: true,
        options: {
            help: { type: "boolean", short: "h" },
            "dry-run": { type: "boolean", short: "n" },
            yes: { type: "boolean", short: "y" },
            verbose: { type: "boolean", short: "v" },
            all: { type: "boolean" },
            group: { type: "string", multiple: true },
        },
    });

    if (args.length === 0 || values.help) {
        console.log(HELP);
        return;
    }

    const [command, ...targets] = positionals;
    if (!command) {
        throw new Error("Missing command.");
    }

    if (!COMMANDS.includes(command)) {
        throw new Error(`Unknown command: ${command}`);
    }

    if (command === "install") {
        checkInventory(getProviderIssues());
        return install(targets, {
            all: values.all,
            dryRun: values["dry-run"],
            groups: values.group,
            yes: values.yes,
            verbose: values.verbose,
        });
    }

    if (command === "link") {
        if (values.group !== undefined) {
            throw new Error("Package groups are unavailable for link.");
        }

        checkInventory(getConfigIssues());
        return link(targets, {
            all: values.all,
            dryRun: values["dry-run"],
            verbose: values.verbose,
            yes: values.yes,
        });
    }

    if (command === "doctor") {
        if (args.length !== 1) {
            throw new Error("Usage: doctor");
        }

        const issues = doctor();
        if (issues.length === 0) {
            console.log("Configuration and package inventories look good.");
        } else {
            for (const issue of issues) {
                console.error(issue);
            }

            process.exitCode = 1;
        }

        return;
    }

    if (command === "list") {
        const [target = "configs"] = targets;
        if (targets.length > 1 || (target !== "configs" && target !== "packages")) {
            throw new Error("Usage: list [configs|packages] [--verbose]");
        }

        if (values.all || values.yes || values["dry-run"] || values.group !== undefined) {
            throw new Error("Only --verbose and --help are supported with list.");
        }

        if (target === "packages") {
            checkInventory(getProviderIssues());
            return listPackages({ verbose: values.verbose });
        }

        checkInventory(getConfigIssues());
        return listConfigs({ verbose: values.verbose });
    }

    throw new Error(`Command "${command}" is not implemented yet.`);
}

function checkInventory(issues: string[]) {
    if (issues.length) {
        throw new Error(issues.join("\n"));
    }
}

main(process.argv.slice(2)).catch(error => {
    console.error(error instanceof Error ? error.message : error);
    console.error("Run bun install/install.ts --help for usage.");

    process.exitCode = 1;
});
