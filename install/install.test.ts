import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { configs, filesIn } from "./configs";

test("discovery picks up new files and skips local state and outside links", () => {
  const root = mkdtempSync(join(tmpdir(), "dots-files-"));
  try {
    mkdirSync(join(root, "codex"));
    for (const name of ["AGENTS.md", "auth.json", ".DS_Store", "config.local.toml", ".hidden.md"]) {
      writeFileSync(join(root, "codex", name), "");
    }
    symlinkSync("../outside.md", join(root, "codex/link.md"));
    const discover = () => filesIn("codex", [".md", ".toml"], root);
    assert.deepEqual(discover(), ["codex/AGENTS.md"]);
    writeFileSync(join(root, "codex/new.md"), "");
    assert.deepEqual(discover(), ["codex/AGENTS.md", "codex/new.md"]);
    mkdirSync(join(root, "snippets"));
    writeFileSync(join(root, "snippets/css.json"), "");
    symlinkSync("css.json", join(root, "snippets/scss.json"));
    assert.deepEqual(filesIn("snippets", [".json"], root), ["snippets/css.json", "snippets/scss.json"]);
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
  for (const [name, config] of Object.entries(configs)) {
    assert.ok(config.sources.length, name);
    for (const source of config.sources) {
      assert.ok(existsSync(join(__dirname, "..", source)), source);
      assert.ok(!excluded.some(path => path === source || path.startsWith(source + "/")), source);
    }
  }
});

test("the CLI shows help or exits safely without running the installer", () => {
  const home = mkdtempSync(join(tmpdir(), "dots-test-"));
  const profile = join(home, ".zprofile");
  function run(...args: string[]) {
    return spawnSync(process.execPath, [join(__dirname, "install.ts"), ...args], {
      encoding: "utf8",
      // Keep Bun's own transpiler cache out of the disposable home.
      env: { HOME: home, PATH: "", BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0" },
    });
  }

  try {
    writeFileSync(profile, "keep me");
    const help = run("--help");
    assert.equal(help.status, 0);
    assert.match(help.stdout, /Usage: bun install\/install.ts/);
    assert.match(help.stdout, /Requires Bun/);
    for (const args of [[], ["-h"], ["link", "--help"]]) {
      const result = run(...args);
      assert.equal(result.status, 0);
      assert.equal(result.stdout, help.stdout);
    }

    for (const args of [["setup", "-y"], ["link", "--all"], ["install", "--group", "python"]]) {
      const result = run(...args);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /not implemented/);
    }
    for (const args of [["typo"], ["--unknown"], ["install", "--group"], ["--yes"]]) {
      const result = run(...args);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /--help/);
    }
    assert.deepEqual(readdirSync(home), [".zprofile"]);
    assert.equal(readFileSync(profile, "utf8"), "keep me");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
