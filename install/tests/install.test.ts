import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
    existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync,
    realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { PassThrough } from "node:stream";
import { test } from "node:test";

import { CONFIGS, filesIn } from "../src/configs/inventory";
import { doctor } from "../src/commands/doctor";
import { getDestinationStatus } from "../src/configs/destinations";
import { PACKAGE_GROUPS, getPackagesIn, getProviderIssues } from "../src/packages/inventory";
import { confirm } from "../src/utils/confirm";

const PACKAGE_COUNT = Object.values(PACKAGE_GROUPS).flatMap(getPackagesIn).length;

test("confirmation requires explicit approval", async () => {
    const answers = { "": false, n: false, maybe: false, y: true, " YES ": true };

    for (const [answer, expected] of Object.entries(answers)) {
        const input = Object.assign(new PassThrough(), { isTTY: true });
        const output = new PassThrough();
        const result = confirm("Apply changes?", { input, output });

        input.end(answer + "\n");

        assert.equal(await result, expected);
        assert.equal(output.read().toString(), "Apply changes? [y/N] ");
    }
});

test("unattended confirmation requires --yes", async () => {
    const input = new PassThrough();
    input.end("yes\n");

    await assert.rejects(confirm("Apply changes?", { input }), /--yes/);
    assert.equal(await confirm("Apply changes?", { input, yes: true }), true);
});

test("destination checks recognize links and preserve conflicting paths", () => {
    const root = mkdtempSync(join(realpathSync(tmpdir()), "dots-links-"));

    try {
        const source = join(root, "source");
        writeFileSync(source, "shared");
        writeFileSync(join(root, "local"), "personal");

        symlinkSync("source", join(root, "correct"));
        symlinkSync("local", join(root, "wrong"));
        symlinkSync("gone", join(root, "broken"));
        symlinkSync(".", join(root, "parent"));

        assert.equal(getDestinationStatus(source, join(root, "new/file")), "missing");
        assert.equal(getDestinationStatus(source, join(root, "correct")), "linked");
        assert.equal(getDestinationStatus(source, join(root, "parent/source")), "linked");

        for (const path of ["local", "wrong", "broken", "broken/file", "parent/new", "local/file", "."]) {
            assert.equal(getDestinationStatus(source, join(root, path)), "conflict", path);
        }

        assert.equal(readFileSync(join(root, "local"), "utf8"), "personal");
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("doctor reports category and platform typos even on a different platform", () => {
    const root = mkdtempSync(join(tmpdir(), "dots-typos-"));

    try {
        execFileSync("git", ["init", "-q"], { cwd: root });
        mkdirSync(join(root, "home"));
        writeFileSync(join(root, "home/example"), "");

        const issues = doctor({
            root,
            configs: {
                example: {
                    // @ts-expect-error Bun runs the inventory without type checking.
                    category: "optionall",
                    // @ts-expect-error A misspelled platform must not silently skip the entry.
                    platform: "dawrin",
                    sources: ["home/example"],
                },
            },
        });

        assert.match(issues.join("\n"), /Invalid category "optionall" for example.*optional/);
        assert.match(issues.join("\n"), /Invalid platform "dawrin" for example.*darwin/);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("unknown package providers are reported with the group name", () => {
    const issues = getProviderIssues({
        utilities: {
            default: false,
            // @ts-expect-error Simulate a provider typo in the inventory.
            packages: { breww: ["bat"] },
        },
    });
    assert.match(issues.join("\n"), /Invalid provider "breww" for utilities.*brew/);
});

test("doctor reports missing and unregistered sources and respects managed directories", () => {
    const root = mkdtempSync(join(tmpdir(), "dots-doctor-"));

    try {
        execFileSync("git", ["init", "-q"], { cwd: root });
        mkdirSync(join(root, "home"));
        writeFileSync(join(root, "home/.psqlrc"), "");

        mkdirSync(join(root, "xdg_config/nvim"), { recursive: true });
        writeFileSync(join(root, "xdg_config/nvim/init.lua"), "");
        mkdirSync(join(root, "xdg_config/btop"));
        writeFileSync(join(root, "xdg_config/btop/btop.conf"), "");

        const issues = doctor({
            root,
            configs: {
                inputrc: { category: "essential", sources: ["home/.inputrc"] },
                nvim: { category: "essential", sources: ["xdg_config/nvim"] },
            },
        });
        assert.deepEqual(issues, [
            "Missing source: home/.inputrc",
            "Unregistered configuration: home/.psqlrc",
            "Unregistered configuration: xdg_config/btop/btop.conf",
        ]);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("doctor covers tracked and new files throughout the repository and honors Git ignores", () => {
    const root = mkdtempSync(join(tmpdir(), "dots-coverage-"));

    try {
        execFileSync("git", ["init", "-q"], { cwd: root });

        mkdirSync(join(root, "shell/zsh"), { recursive: true });
        mkdirSync(join(root, "install"));
        mkdirSync(join(root, "legacy/install"), { recursive: true });
        writeFileSync(join(root, "legacy/install/mac.sh"), "");
        writeFileSync(join(root, "legacy/other.sh"), "");
        mkdirSync(join(root, "new tool"));

        for (const path of [".prettierrc.js", "install/tool.ts", "shell/zsh/.zprofile", "tracked.conf"]) {
            writeFileSync(join(root, path), "");
        }

        execFileSync("git", ["add", "-f", "."], { cwd: root });

        // A new ignore rule does not remove a tracked file from the inventory.
        writeFileSync(join(root, ".gitignore"), "*.conf\n!public.conf\n");
        writeFileSync(join(root, "new tool/private.conf"), "");
        writeFileSync(join(root, "new tool/public.conf"), "");
        writeFileSync(join(root, ".newrc"), "");

        const issues = doctor({ root, configs: {} });
        assert.deepEqual(issues.sort(), [
            "Unregistered configuration: .newrc",
            "Unregistered configuration: legacy/other.sh",
            "Unregistered configuration: new tool/public.conf",
            "Unregistered configuration: tracked.conf",
        ]);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("doctor catches unsafe sources and overlapping or unmapped destinations", () => {
    const root = mkdtempSync(join(tmpdir(), "dots-invalid-configs-"));

    try {
        execFileSync("git", ["init", "-q"], { cwd: root });
        mkdirSync(join(root, "home/example"), { recursive: true });
        writeFileSync(join(root, "home/example/settings"), "");
        writeFileSync(join(root, "unknown"), "");
        symlinkSync(tmpdir(), join(root, "home/outside"));

        const issues = doctor({
            root,
            configs: {
                empty: { category: "optional", sources: [] },
                example: { category: "optional", sources: ["home/example"] },
                duplicate: { category: "optional", sources: ["home/example", "home/example/settings"] },
                invalid: { category: "optional", sources: ["home/../unknown", "home/outside", "unknown"] },
            },
        });

        assert.ok(issues.includes("No sources found for empty."));
        assert.equal(issues.filter(issue => issue.startsWith("Overlapping destinations")).length, 2);
        assert.ok(issues.includes("Invalid source path: home/../unknown"));
        assert.ok(issues.includes("Source outside repository: home/outside"));
        assert.ok(issues.includes("No absolute destination for unknown."));
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("filesIn lists visible files and links in order, skipping directories", () => {
    const root = mkdtempSync(join(tmpdir(), "dots-files-"));

    try {
        const dir = join(root, "snippets");
        mkdirSync(dir);
        mkdirSync(join(dir, "nested"));

        writeFileSync(join(dir, ".DS_Store"), "");
        writeFileSync(join(dir, "css.json"), "");
        symlinkSync("css.json", join(dir, "scss.json"));
        writeFileSync(join(dir, "example.txt"), "");

        assert.deepEqual(filesIn("snippets", { root }), [
            "snippets/css.json",
            "snippets/example.txt",
            "snippets/scss.json",
        ]);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("configuration sources exist and exclude the old profile and VS Code state", () => {
    const excluded = [
        "shell/zsh/.zprofile",
        "vscode/History",
        "vscode/globalStorage",
        "vscode/workspaceStorage",
    ];

    for (const [name, config] of Object.entries(CONFIGS)) {
        assert.ok(config.sources.length, name);

        for (const source of config.sources) {
            assert.ok(existsSync(join(__dirname, "../..", source)), source);
            assert.ok(!excluded.some(path => path === source || path.startsWith(source + "/")), source);
        }
    }
});

test("package groups have unique packages and only core and editor are defaults", () => {
    const groups = Object.entries(PACKAGE_GROUPS);
    const defaults = groups.filter(([, group]) => group.default);
    assert.deepEqual(defaults.map(([name]) => name), ["core", "editor"]);

    const names = groups.flatMap(([, group]) => getPackagesIn(group).map(pkg => pkg.name));
    assert.equal(new Set(names).size, names.length);
});

test("list packages works without package managers and leaves the home directory empty", () => {
    const home = mkdtempSync(join(tmpdir(), "dots-packages-"));
    const run = cli(home);

    try {
        const list = run("list", "packages");
        assert.equal(list.status, 0, list.stderr);
        assert.match(list.stdout, /core \(default\)\n  ○ missing +bat,/);
        assert.match(list.stdout, /utilities \(optional\)\n  .*httpie/);
        assert.ok(list.stdout.includes(`0 installed · ${PACKAGE_COUNT} missing`));
        assert.doesNotMatch(list.stdout, /\branger\b|\x1b/);

        const verbose = run("list", "packages", "-v");
        assert.equal(verbose.status, 0, verbose.stderr);
        assert.match(verbose.stdout, /○ missing +ngrok +brew cask +ngrok/);
        assert.match(verbose.stdout, /○ missing +gopls +go install +gopls/);

        assert.equal(run("list", "packages", "configs").status, 1);
        assert.equal(run("list", "packages", "--yes").status, 1);
        assert.deepEqual(readdirSync(home), []);
    } finally {
        rmSync(home, { recursive: true, force: true });
    }
});

test("package detection uses executable names and PATH order without running tools", () => {
    const home = mkdtempSync(join(tmpdir(), "dots-detect-"));
    const first = join(home, "first");
    const second = join(home, "second");
    const run = cli(home, { path: [first, second].join(delimiter) });

    try {
        mkdirSync(first);
        mkdirSync(second);

        const script = "#!/bin/sh\necho ran > \"$HOME/ran\"\n";
        writeFileSync(join(first, "rg"), script, { mode: 0o755 });
        writeFileSync(join(second, "rg"), script, { mode: 0o755 });
        symlinkSync("rg", join(second, "nvim"));
        symlinkSync("gone", join(first, "nvim"));
        writeFileSync(join(first, "http"), script, { mode: 0o644 });
        mkdirSync(join(first, "jq"));

        const result = run("list", "packages", "-v");
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /✓ installed +ripgrep +brew +.*first\/rg/);
        assert.match(result.stdout, /✓ installed +neovim +brew +.*second\/nvim/);
        assert.match(result.stdout, /○ missing +httpie +brew +http /);
        assert.match(result.stdout, /○ missing +jq /);
        assert.ok(result.stdout.includes(`2 installed · ${PACKAGE_COUNT - 2} missing`));

        const summary = run("list", "packages");
        assert.match(summary.stdout, /✓ installed +ripgrep\n  ○ missing +bat/);
        assert.equal(existsSync(join(home, "ran")), false);
    } finally {
        rmSync(home, { recursive: true, force: true });
    }
});

test("install previews names, groups and all packages without running commands", () => {
    const home = mkdtempSync(join(tmpdir(), "dots-plan-"));
    const bin = join(home, "bin");
    const run = cli(home, { path: bin });

    try {
        mkdirSync(bin);

        for (const command of ["brew", "npm", "pnpm", "pipx", "go", "rg"]) {
            writeFileSync(join(bin, command), '#!/bin/sh\necho ran > "$HOME/ran"\n', { mode: 0o755 });
        }

        const named = run("install", "-nv", "httpie", "ripgrep", "httpie");
        assert.equal(named.status, 0, named.stderr);
        assert.match(named.stdout, /✓ skip +ripgrep +.*bin\/rg/);
        assert.match(named.stdout, /\+ install +httpie +brew install httpie/);
        assert.match(named.stdout, /Install 1 · Skip 1/);

        const groups = run("install", "-n", "--group", "editor", "--group", "go", "--group", "go");
        assert.equal(groups.status, 0, groups.stderr);
        assert.match(groups.stdout, /brew install neovim/);
        assert.match(groups.stdout, /go install golang.org\/x\/tools\/gopls@latest/);
        assert.match(groups.stdout, /go install honnef.co\/go\/tools\/cmd\/staticcheck@latest/);
        assert.match(groups.stdout, /Install 4 · Skip 1/);

        const all = run("install", "--dry-run", "--all", "--yes");
        assert.equal(all.status, 0, all.stderr);
        assert.match(all.stdout, /Dry run — no changes/);
        assert.match(all.stdout, /brew install --cask ngrok/);
        assert.match(all.stdout, /npm install --global @antfu\/ni/);
        assert.match(all.stdout, /pnpm add --global typescript/);
        assert.match(all.stdout, /pipx install pipenv/);
        assert.ok(all.stdout.includes(`Install ${PACKAGE_COUNT - 4} · Skip 4`));
        assert.deepEqual(readdirSync(home), ["bin"]);
    } finally {
        rmSync(home, { recursive: true, force: true });
    }
});

test("install rejects invalid selections before printing any plan", () => {
    const home = mkdtempSync(join(tmpdir(), "dots-invalid-"));
    const run = cli(home);

    try {
        for (const args of [
            [], ["bat", "unknown"], ["--group", "constructor"], ["--group", "core", "bat"],
            ["--all", "bat"], ["--all", "--group", "core"],
        ]) {
            const result = run("install", "-n", ...args);
            assert.equal(result.status, 1, args.join(" "));
            assert.equal(result.stdout, "");
        }

        assert.match(run("install", "--yes", "httpie").stderr, /Cannot run brew/);
        assert.deepEqual(readdirSync(home), []);
    } finally {
        rmSync(home, { recursive: true, force: true });
    }
});

test("install requires approval, verifies commands and skips tools already provided", () => {
    const home = mkdtempSync(join(tmpdir(), "dots-apply-packages-"));
    const bin = join(home, "bin");
    const run = cli(home, { path: bin });

    try {
        mkdirSync(bin);
        writeFileSync(join(bin, "brew"), `#!/bin/sh
echo "$@" >> "$HOME/calls"
case "$2" in
  httpie) /bin/ln -s brew "$HOME/bin/http" ;;
  bat) /bin/ln -s brew "$HOME/bin/bat" && /bin/ln -s brew "$HOME/bin/rg" ;;
  fd) exit 7 ;;
esac
`, { mode: 0o755 });

        const unattended = run("install", "httpie");
        assert.equal(unattended.status, 1);
        assert.match(unattended.stderr, /--yes/);
        assert.equal(existsSync(join(home, "calls")), false);

        const first = run("install", "--yes", "bat", "ripgrep", "httpie");
        assert.equal(first.status, 0, first.stderr);
        assert.match(first.stdout, /✓ installed +httpie/);

        const repeat = run("install", "bat", "ripgrep", "httpie");
        assert.equal(repeat.status, 0, repeat.stderr);
        assert.match(repeat.stdout, /Install 0 · Skip 3/);
        assert.equal(readFileSync(join(home, "calls"), "utf8"), "install bat\ninstall httpie\n");

        const failed = run("install", "-y", "fd", "jq");
        assert.equal(failed.status, 1);
        assert.match(failed.stderr, /Failed to install fd/);

        const missing = run("install", "-y", "fzf");
        assert.equal(missing.status, 1);
        assert.match(missing.stderr, /fzf is missing from PATH/);
        assert.doesNotMatch(readFileSync(join(home, "calls"), "utf8"), /install jq/);
    } finally {
        rmSync(home, { recursive: true, force: true });
    }
});

test("previews and unsupported commands leave the home directory unchanged", () => {
    const home = mkdtempSync(join(tmpdir(), "dots-test-"));
    const profile = join(home, ".zprofile");

    const run = cli(home);

    try {
        writeFileSync(profile, "keep me");

        const help = run("--help");
        assert.equal(help.status, 0);
        assert.match(help.stdout, /Usage: bun dots/);
        assert.match(help.stdout, /Requires Bun/);

        for (const args of [[], ["-h"], ["link", "--help"]]) {
            const result = run(...args);
            assert.equal(result.status, 0);
            assert.equal(result.stdout, help.stdout);
        }

        const list = run("list");
        assert.equal(list.status, 0);
        assert.equal(run("list", "configs").stdout, list.stdout);
        assert.match(list.stdout, /git +○ missing/);
        assert.match(list.stdout, /Essential.*zsh.*Optional.*ipython.*Legacy.*i3 +\(Linux only\)/s);
        assert.ok(!list.stdout.includes("\x1b"));
        assert.doesNotMatch(list.stdout, /codex\/AGENTS.md/);

        const preview = run("list", "-v").stdout;
        assert.ok(preview.includes(`home/.inputrc → ${join(home, ".inputrc")}`));
        assert.ok(preview.includes(`xdg_config/tmux/tmux.conf → ${join(home, "custom-config/tmux/tmux.conf")}`));
        assert.ok(preview.includes(`codex/AGENTS.md → ${join(home, "custom-codex/AGENTS.md")}`));
        assert.match(preview, /shell\/zsh\/\.zshrc +shell command/);

        assert.equal(run("list", "unknown").status, 1);
        assert.equal(run("list", "--yes").status, 1);

        assert.equal(run("doctor", "--yes").status, 1);
        const failedCheck = cli(home, { path: home })("doctor");
        assert.equal(failedCheck.status, 1);
        assert.match(failedCheck.stderr, /Cannot check repository coverage/);

        const all = run("link", "--all", "--dry-run");
        assert.equal(all.status, 0);
        assert.match(all.stdout, /home\/.inputrc/);
        assert.match(all.stdout, /home\/.myclirc/);
        assert.doesNotMatch(all.stdout, /shell\/|home\/.ghc|xdg_config\/i3/);

        assert.match(run("link", "-n", "ghci", "ghci").stdout, /Create 1 · Skip 0 · Preserve 0/);

        for (const target of ["unknown", "zsh", "constructor"]) {
            assert.equal(run("link", "-n", target).status, 1);
        }

        assert.equal(run("link", "-n", "--all", "git").status, 1);

        const setup = run("setup", "-y");
        assert.equal(setup.status, 1);
        assert.match(setup.stderr, /not implemented/);

        for (const args of [["typo"], ["--unknown"], ["install", "--group"], ["--yes"]]) {
            const result = run(...args);
            assert.equal(result.status, 1);
            assert.match(result.stderr, /--help/);
        }

        assert.match(run("link", "inputrc").stderr, /--yes/);
        assert.equal(run("link", "-y", "inputrc", "unknown").status, 1);
        assert.equal(run("link", "-ny", "inputrc").status, 0);

        assert.deepEqual(readdirSync(home), [".zprofile"]);
        assert.equal(readFileSync(profile, "utf8"), "keep me");

        symlinkSync(join(__dirname, "../../home/.inputrc"), join(home, ".inputrc"));
        writeFileSync(join(home, ".myclirc"), "personal");

        const mixed = run("link", "-n", "inputrc", "mycli", "sqlite");
        assert.equal(mixed.status, 0);
        assert.match(mixed.stdout, /Create 1 · Skip 1 · Preserve 1/);

        assert.equal(readFileSync(join(home, ".myclirc"), "utf8"), "personal");
        assert.equal(existsSync(join(home, ".sqliterc")), false);
    } finally {
        rmSync(home, { recursive: true, force: true });
    }
});

test("link --yes creates missing links once and preserves existing entries", () => {
    const home = mkdtempSync(join(tmpdir(), "dots-apply-"));
    const run = cli(home);

    try {
        writeFileSync(join(home, ".myclirc"), "personal");
        symlinkSync(".myclirc", join(home, ".inputrc"));
        symlinkSync("gone", join(home, ".sqliterc"));
        mkdirSync(join(home, "custom-config/nvim"), { recursive: true });
        symlinkSync("nvim", join(home, "custom-config/git"));

        const names = ["tmux", "mycli", "inputrc", "sqlite", "nvim", "git"];
        const first = run("link", "--yes", ...names);
        assert.equal(first.status, 0, first.stderr);

        const target = join(home, "custom-config/tmux/tmux.conf");
        assert.equal(readlinkSync(target), join(__dirname, "../../xdg_config/tmux/tmux.conf"));
        const before = lstatSync(target);

        const repeat = run("link", ...names);
        assert.equal(repeat.status, 0, repeat.stderr);
        assert.match(repeat.stdout, /Create 0 · Skip 1 · Preserve 6/);
        assert.equal(lstatSync(target).ino, before.ino);

        assert.equal(readFileSync(join(home, ".myclirc"), "utf8"), "personal");
        assert.equal(readlinkSync(join(home, ".inputrc")), ".myclirc");
        assert.equal(readlinkSync(join(home, ".sqliterc")), "gone");
        assert.deepEqual(readdirSync(join(home, "custom-config/nvim")), []);
        assert.deepEqual(readdirSync(home).sort(), [".inputrc", ".myclirc", ".sqliterc", "custom-config"]);
    } finally {
        rmSync(home, { recursive: true, force: true });
    }
});

function cli(home: string, options: { path?: string } = {}) {
    return function run(...args: string[]) {
        return spawnSync(process.execPath, [join(__dirname, "../src/index.ts"), ...args], {
            encoding: "utf8",
            // Keep Bun's own transpiler cache out of the disposable home.
            env: {
                HOME: home,
                XDG_CONFIG_HOME: join(home, "custom-config"),
                CODEX_HOME: join(home, "custom-codex"),
                PATH: options.path ?? "",
                BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
            },
        });
    };
}
