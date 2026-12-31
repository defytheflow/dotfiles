# Dotfiles installer

The CLI requires [Bun](https://bun.sh/) on your PATH. It runs TypeScript directly
and uses only Node.js built-in modules. You can skip `bun install`. You do not
need a separate Node.js installation or TypeScript compiler.

Tested with Bun 1.4.5 on macOS. Earlier versions have not been tested.

From the repository root, run

```sh
bun --version
bun install/install.ts --help
```

Running without arguments also prints help. While the installer is being
rebuilt, all installation commands exit with an error before making changes.

Run the CLI test with `bun test install/install.test.ts`.
