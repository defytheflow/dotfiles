import { parseArgs } from "node:util";

import { doctor } from "./commands/doctor";
import { previewLinks } from "./commands/link";
import { list } from "./commands/list";

const COMMANDS = ["list", "link", "install", "shell", "setup", "doctor"];

const HELP = `Usage: bun install/install.ts <command> [targets...] [options]

Requires Bun. No package installation is needed to run this CLI.

Commands:
  list [configs]                 Show configurations by category
  doctor                         Check the configuration inventory
  link --dry-run <configs...>    Preview selected links (or use --all)

Planned commands:
  install <packages...>          Install selected tools
  shell                          Configure shell startup
  setup                          Set up the essentials

Options:
  -h, --help          Show this help
  -v, --verbose       Show all source and destination paths
  -n, --dry-run       Preview links without applying them
      --all           Select all applicable non-legacy links

Planned options:
  -y, --yes           Skip confirmation without replacing existing files
      --group <name>  Select a package group`;

function main(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      "dry-run": { type: "boolean", short: "n" },
      yes: { type: "boolean", short: "y" },
      verbose: { type: "boolean", short: "v" },
      all: { type: "boolean" },
      group: { type: "string" },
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

  if (command === "link") {
    if (!values["dry-run"]) {
      throw new Error("Link creation is not implemented yet. Use --dry-run.");
    }

    if (values.yes || values.group !== undefined) {
      throw new Error("Use link --dry-run without --yes or --group.");
    }

    return previewLinks(targets, {
      all: values.all,
      verbose: values.verbose,
    });
  }

  if (command === "doctor") {
    if (args.length !== 1) {
      throw new Error("Usage: doctor");
    }

    const issues = doctor();

    if (issues.length === 0) {
      console.log("Configuration inventory looks good.");
    } else {
      for (const issue of issues) {
        console.error(issue);
      }

      process.exitCode = 1;
    }

    return;
  }

  if (command === "list") {
    if (targets.length > 1 || (targets.length === 1 && targets[0] !== "configs")) {
      throw new Error("Usage: list [configs] [--verbose]");
    }

    if (values.all || values.yes || values["dry-run"] || values.group !== undefined) {
      throw new Error("Only --verbose and --help are supported with list.");
    }

    return list({ verbose: values.verbose });
  }

  throw new Error(`Command "${command}" is not implemented yet.`);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  console.error("Run bun install/install.ts --help for usage.");

  process.exitCode = 1;
}
