export const BREW_PACKAGES = [
    "bat",
    "eza",
    "fd",
    "fzf",
    "git-delta",
    "jq",
    "ripgrep",
    "tmux",
    "tmuxinator",
    "neovim",
    "tree-sitter-cli",
];

export const NPM_PACKAGES = [
    "@antfu/ni",
    "npkill",
    "pnpm",
    "prettier",
    "sql-formatter",
];

export const PIPX_PACKAGES = [
    "black",
    "flake8",
    "isort",
];

export const INSTALL_COMMANDS = {
    brew: ["brew", "install"],
    npm: ["npm", "install", "--global"],
    pipx: ["pipx", "install"],
};
