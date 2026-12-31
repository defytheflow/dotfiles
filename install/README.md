# Dotfiles installer

The CLI requires [Bun](https://bun.sh/) on your PATH. It runs TypeScript directly
and uses only Node.js built-in modules. You can skip `bun install`. You do not
need a separate Node.js installation or TypeScript compiler.

Tested with Bun 1.4.5 on macOS. Earlier versions have not been tested.

From the repository root, run

```sh
bun --version
bun install/install.ts --help
bun install/install.ts list
bun install/install.ts list configs --verbose
bun install/install.ts doctor
bun install/install.ts link --dry-run git tmux
bun install/install.ts link --dry-run --all
```

`list` and `list configs` show the same inventory, including platform restrictions.
Add `-v` to preview destination paths on this platform. The preview respects
`XDG_CONFIG_HOME` and `CODEX_HOME`. It shows only the source for other platforms.
Zsh uses the planned `shell` command. Listing is read-only.

| Status | Meaning |
|---|---|
| ✓ linked | The destination resolves to the source, directly or through a linked directory. |
| ○ missing | There is no entry at the destination. |
| ! conflict | A different file, directory, wrong link or broken link occupies or blocks the path. |

Interactive terminals show linked in green, missing in yellow and conflicts in red.
Use `NO_COLOR=1` to disable color. Piped or redirected output keeps the symbols without color.

A configuration with several files may show multiple statuses. Use `-v` to see which files need attention.

- Essential items are intended for the default setup.
- Optional items are intended for `--all` on supported platforms.
- Legacy items will always require explicit selection.

`doctor` reports missing sources and unregistered entries under the repository's
`home/` and `xdg_config/`. Registered directories cover their entire contents.
It exits with status 1 for issues and makes no changes. Checks for installed
symlinks and packages are still planned.

Running without arguments prints help. For now, `link` requires `--dry-run`
(`-n`). It previews links to create, correct links to skip and conflicts to
preserve. Add `-v` to show both paths for every item. Choose names or `--all`,
which excludes legacy items, other platforms and the separate Zsh setup.
No command creates links or changes your configuration yet.

Run the CLI test with `bun test install/install.test.ts`.
