import { readdirSync, readlinkSync } from "node:fs";
import { join } from "node:path";

type Config = {
  category: "essential" | "optional" | "legacy";
  sources: string[];
  platform?: "darwin" | "linux" | "win32";
};

// Discover individual files only in directories shared with local settings.
export function filesIn(directory: string, extensions: string[], root = join(__dirname, "..")) {
  const entries = readdirSync(join(root, directory), { withFileTypes: true });
  const files = entries.filter(({ name }) =>
    !name.startsWith(".") &&
    !/(^|\.)(local|private|credentials|secrets)\./i.test(name) &&
    extensions.some(ext => name.endsWith(ext))
  );

  return files.filter(entry => {
    if (entry.isFile()) return true;
    if (!entry.isSymbolicLink()) return false;
    // Keep sibling links like scss.json -> css.json within the same selection.
    const target = readlinkSync(join(root, directory, entry.name));
    return files.some(file => file.isFile() && file.name === target);
  }).map(entry => `${directory}/${entry.name}`).sort();
}

// Paths are relative to the repository root. Each name is one selectable item.
export const configs: Record<string, Config> = {
  // Essentials for setup.
  zsh: {
    category: "essential",
    sources: ["shell/zsh/.zshenv", "shell/zsh/.zshrc", "shell/aliases", "shell/functions"],
  },
  git: { category: "essential", sources: ["xdg_config/git/config", "xdg_config/git/ignore"] },
  inputrc: { category: "essential", sources: ["home/.inputrc"] },
  tmux: { category: "essential", sources: ["xdg_config/tmux/tmux.conf"] },
  ghostty: { category: "essential", sources: ["xdg_config/ghostty/config"] },
  nvim: { category: "essential", sources: ["xdg_config/nvim"] },
  vscode: {
    category: "essential",
    sources: [
      "vscode/settings.json",
      "vscode/keybindings.json",
      ...filesIn("vscode/snippets", [".json", ".code-snippets"]),
    ],
  },
  codex: { category: "essential", sources: filesIn("codex", [".md", ".toml"]) },

  // Optional items are included in --all on supported platforms.
  ipython: {
    category: "optional",
    sources: ["home/.ipython/profile_default/ipython_config.py"],
  },
  pgcli: { category: "optional", sources: ["xdg_config/pgcli/config"] },
  mycli: { category: "optional", sources: ["home/.myclirc"] },
  sqlite: { category: "optional", sources: ["home/.sqliterc"] },
  "xcode-night-owl": {
    category: "optional",
    sources: ["xcode/Night Owl.xccolortheme"],
    platform: "darwin",
  },

  // Legacy items always require explicit selection, even with --all.
  ghci: { category: "legacy", sources: ["home/.ghc/ghci.conf"] },
  ocaml: { category: "legacy", sources: ["home/.ocamlinit"] },
  utop: { category: "legacy", sources: ["home/.utoprc"] },
  gdb: { category: "legacy", sources: ["home/.gdbinit"] },
  "clang-format": { category: "legacy", sources: ["home/.clang-format"] },
  alacritty: { category: "legacy", sources: ["xdg_config/alacritty/alacritty.yml"] },
  ranger: { category: "legacy", sources: ["xdg_config/ranger/rc.conf"] },
  bash: { category: "legacy", sources: ["shell/bash/.bashrc"] },
  profile: { category: "legacy", sources: [".profile"] },
  pythonrc: { category: "legacy", sources: ["xdg_config/python/pythonrc"] },
  awesome: { category: "legacy", sources: ["xdg_config/awesome"], platform: "linux" },
  i3: { category: "legacy", sources: ["xdg_config/i3/config"], platform: "linux" },
  xprofile: { category: "legacy", sources: ["home/.xprofile"], platform: "linux" },
  "user-dirs": { category: "legacy", sources: ["xdg_config/user-dirs.dirs"], platform: "linux" },
  "windows-terminal": {
    category: "legacy",
    sources: ["windows/terminal/settings.json"],
    platform: "win32",
  },
};
