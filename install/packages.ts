type PackageDetails = {
    name: string;
    command?: string;
};

type Entry = string | PackageDetails;

type PackageGroup = {
    default: boolean;
    packages: {
        brew?: Entry[];
        "brew cask"?: Entry[];
        npm?: Entry[];
        pnpm?: Entry[];
        pipx?: Entry[];
        "go install"?: (PackageDetails & { module: string })[];
    };
};

export type Provider = keyof PackageGroup["packages"];

export type Package = PackageDetails & {
    provider: Provider;
    module?: string;
};

export const INSTALL_COMMANDS: Record<Provider, string[]> = {
    brew: ["brew", "install"],
    "brew cask": ["brew", "install", "--cask"],
    npm: ["npm", "install", "--global"],
    pnpm: ["pnpm", "add", "--global"],
    pipx: ["pipx", "install"],
    "go install": ["go", "install"],
};

export const PACKAGE_GROUPS: Record<string, PackageGroup> = {
    core: {
        default: true,
        packages: {
            brew: [
                "bat",
                "eza",
                "fd",
                "fzf",
                { name: "git-delta", command: "delta" },
                "jq",
                { name: "ripgrep", command: "rg" },
                "tmux",
                "tmuxinator",
            ],
        },
    },
    editor: {
        default: true,
        packages: {
            brew: [
                { name: "neovim", command: "nvim" },
                { name: "tree-sitter-cli", command: "tree-sitter" },
            ],
        },
    },
    utilities: {
        default: false,
        packages: {
            brew: [
                "btop",
                "ccrypt",
                "cloc",
                "dust",
                "fastfetch",
                "gh",
                { name: "httpie", command: "http" },
                "lazydocker",
                "lazygit",
                "mkcert",
                "task",
            ],
            "brew cask": [
                "ngrok",
            ],
        },
    },
    javascript: {
        default: false,
        packages: {
            brew: [
                "node",
                "deno",
            ],
            npm: [
                "pnpm",
                { name: "@antfu/ni", command: "ni" },
                "npkill",
                "prettier",
                "sql-formatter",
            ],
            pnpm: [
                { name: "npm-check-updates", command: "ncu" },
                { name: "typescript", command: "tsc" },
            ],
        },
    },
    python: {
        default: false,
        packages: {
            brew: [
                { name: "python", command: "python3" },
                "pipx",
                "uv",
            ],
            pipx: [
                "ipython",
                "black",
                "flake8",
                "isort",
                "mypy",
                "pipenv",
            ],
        },
    },
    go: {
        default: false,
        packages: {
            brew: [
                "go",
            ],
            "go install": [
                { name: "gopls", module: "golang.org/x/tools/gopls" },
                { name: "staticcheck", module: "honnef.co/go/tools/cmd/staticcheck" },
            ],
        },
    },
    php: {
        default: false,
        packages: {
            brew: [
                "php",
                "composer",
                "psysh",
                "phpstan",
            ],
        },
    },
    database: {
        default: false,
        packages: {
            brew: [
                { name: "libpq", command: "psql" },
                { name: "mysql-client", command: "mysql" },
                "pgcli",
                "mycli",
            ],
        },
    },
};

export function getProviderIssues(groups = PACKAGE_GROUPS): string[] {
    const issues: string[] = [];

    for (const [name, group] of Object.entries(groups)) {
        for (const provider of Object.keys(group.packages)) {
            if (!Object.hasOwn(INSTALL_COMMANDS, provider)) {
                const supported = Object.keys(INSTALL_COMMANDS).join(", ");
                issues.push(`Invalid provider "${provider}" for ${name}. Expected ${supported}.`);
            }
        }
    }

    return issues;
}

export function getPackagesIn(group: PackageGroup): Package[] {
    const packages: Package[] = [];

    for (const [provider, entries] of Object.entries(group.packages)) {
        for (const entry of entries) {
            const details = typeof entry === "string" ? { name: entry } : entry;
            packages.push({ ...details, provider: provider as Provider });
        }
    }

    return packages;
}
