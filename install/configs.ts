type Config = {
  category: "essential" | "optional" | "legacy";
  sources: string[];
  platform?: "darwin" | "linux" | "win32";
};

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
      "vscode/snippets/css.json",
      "vscode/snippets/javascript-typescript.code-snippets",
      "vscode/snippets/package.json",
      "vscode/snippets/python.json",
      "vscode/snippets/scss.json",
      "vscode/snippets/swift.json",
    ],
  },
  codex: { category: "essential", sources: ["codex/AGENTS.md"] },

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
