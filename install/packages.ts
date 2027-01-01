export type Provider = "brew" | "brew cask" | "npm" | "pnpm" | "pipx" | "go install";

type PackageGroup = {
  default: boolean;
  packages: Partial<Record<Provider, string[]>>;
};

export const PACKAGE_GROUPS: Record<string, PackageGroup> = {
  core: {
    default: true,
    packages: {
      brew: ["bat", "eza", "fd", "fzf", "git-delta", "jq", "ripgrep", "tmux", "tmuxinator"],
    },
  },
  editor: {
    default: true,
    packages: {
      brew: ["neovim", "tree-sitter-cli"],
    },
  },
  utilities: {
    default: false,
    packages: {
      brew: [
        "btop", "ccrypt", "cloc", "dust", "fastfetch", "gh", "httpie",
        "lazydocker", "lazygit", "mkcert", "task",
      ],
      "brew cask": ["ngrok"],
    },
  },
  javascript: {
    default: false,
    packages: {
      brew: ["node", "deno"],
      npm: ["pnpm", "@antfu/ni", "npkill", "prettier", "sql-formatter"],
      pnpm: ["npm-check-updates", "typescript"],
    },
  },
  python: {
    default: false,
    packages: {
      brew: ["python", "pipx", "uv"],
      pipx: ["ipython", "black", "flake8", "isort", "mypy", "pipenv"],
    },
  },
  go: {
    default: false,
    packages: {
      brew: ["go"],
      "go install": ["gopls", "staticcheck"],
    },
  },
  php: {
    default: false,
    packages: {
      brew: ["php", "composer", "psysh", "phpstan"],
    },
  },
  database: {
    default: false,
    packages: {
      brew: ["libpq", "mysql-client", "pgcli", "mycli"],
    },
  },
};
