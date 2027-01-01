# Dotfiles installer

The CLI requires [Bun](https://bun.sh/) on your PATH. It runs TypeScript directly
and uses only Node.js built-in modules. You can skip `bun install`. You do not
need a separate Node.js installation or TypeScript compiler.

Tested with Bun 1.4.5 on macOS. Earlier versions have not been tested.

From the repository root, enter the installer directory once. The examples below
use the `dots` script in [package.json](package.json), which runs [src/index.ts](src/index.ts).

```sh
cd install
bun --version
bun dots --help
bun dots list
bun dots list configs --verbose
bun dots list packages
bun dots list packages --verbose
bun dots doctor
bun dots link --dry-run git tmux
bun dots link --dry-run --all
```

To stay at the repository root, use `bun run --cwd install dots doctor` or
replace `doctor` with another command.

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

## Zsh startup

The local `~/.zprofile` points Zsh at the checkout. For example, with the
repository under `~/Developer/Repos/dotfiles`, the shared setup uses this block.

```zsh
export DOTFILES_HOME="$HOME/Developer/Repos/dotfiles"
export ZDOTDIR="$DOTFILES_HOME/shell/zsh"

if [[ -r "$ZDOTDIR/.zshenv" ]]; then
  source "$ZDOTDIR/.zshenv"
fi
```

A fresh login shell looks for `.zshenv` before it reads `~/.zprofile`, so the
profile loads it explicitly. Child shells inherit `ZDOTDIR` and load it directly.
The shared `.zshenv` sets up PATH, reads `~/.config/zsh/credentials.zsh` for
login shells and loads optional overrides from `~/.config/zsh/local.zsh`.
Both private files stay outside the checkout. Interactive settings live in
`.zshrc`. The planned `shell` command will manage the local profile.

## Adding a configuration

For a file at `~/.config/example/settings.toml`, put the shareable copy in
`xdg_config/example/settings.toml` and add one entry to `CONFIGS` in
[src/configs/inventory.ts](src/configs/inventory.ts). Use `home/` for files directly under your home
directory. Custom destination roots live in the same inventory.

```ts
example: { category: "optional", sources: ["xdg_config/example/settings.toml"] },
```

Check the inventory and the proposed destination before linking anything.

```sh
bun dots doctor
bun dots link -nv example
```

`doctor` reports invalid categories, platforms and package providers, including
the affected entry and accepted values. Fix configuration errors before using
`list configs` or `link`, and provider errors before using `list packages` or
`install`. These checks apply even with `--yes`.

It checks for empty entries, missing files, unsafe paths and overlapping
or unmapped destinations on the current platform. It exits with status 1
for issues, including when Git cannot check the repository.

`doctor` needs Git and a working checkout. It uses `git ls-files` to check all
tracked files and new files outside Git's ignore rules. Already tracked files
remain visible even if a later `.gitignore` rule matches them. Empty directories
are not checked. The only inventory exclusions are `install/`, `legacy/install/`,
`.gitignore`, `.prettierrc.js` and the legacy `shell/zsh/.zprofile`.

`link` checks the selected entries before creating any links.

Prefer individual files when an app stores private data beside its settings.
A registered directory links the whole directory, including future files.
The Codex and VS Code snippet lists include visible files automatically.
Keep secrets out of the repository.

## Package inventory

`list packages` shows the tools selected for future installs. Only `core` and
`editor` are defaults for the planned `setup` command. All other groups are
optional. Each group shows which tools are installed and which are missing.

The check looks for the first executable on `PATH` for each tool, regardless of
how it was installed. For example, `ripgrep` is detected by looking for `rg`.
A tool outside `PATH` appears missing. Add `-v` to see the path or the command
that was missing. “Install via” shows the planned provider for a fresh install.

Listing does not run the tools, check versions or install anything.

To add a tool, edit [src/packages/inventory.ts](src/packages/inventory.ts) under its group and provider.
Use a name like `"bat"` when the executable matches, or
`{ name: "ripgrep", command: "rg" }` when it differs. For `go install`, include
the module path, for example `{ name: "gopls", module: "golang.org/x/tools/gopls" }`.
Check the entry with `list packages -v` and `install -n <name>`.

## Installing packages

```sh
bun dots install --dry-run httpie ripgrep
bun dots install -n --group utilities
bun dots install -n --group core --group editor
bun dots install -n --all
```

Choose package names, one or more groups, or all groups including optional ones.
Use the names from `list packages`. Repeated selections appear once, in inventory
order. Add `-v` to see the paths of skipped tools.

Drop `-n` or `--dry-run` to review the plan and confirm once. Press Enter to
cancel. Use `--yes` (`-y`) to approve the plan without an interactive prompt.
A dry run always takes precedence over `--yes`.

Only selected tools are requested. Their package managers must be available
when needed and may install dependencies. The installer skips commands already
on `PATH` and checks again after each installation. If a command fails or the
tool is still missing, the installer stops. Earlier installations remain in
place. Check your `PATH` before retrying, especially for Homebrew database
clients and Go tools.

## Creating links

Run `bun dots link git tmux` to review the plan and confirm once.
Press Enter to cancel. Use `--yes` (`-y`) to approve without a prompt, including
in scripts. With `--dry-run` (`-n`), nothing changes even with `--yes`.

Choose names or `--all`, which excludes legacy items, other platforms and the
separate Zsh setup. Add `-v` to show both paths for every item.

The installer creates missing directories and links, skips correct links and
preserves conflicts, including broken links. It skips the prompt when nothing
needs creating. If an error interrupts a run, completed links stay in place.
You can rerun the same command.

Run the CLI tests with `bun test tests/`.
