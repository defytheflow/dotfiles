# Dotfiles installer for macOS

Clone the repository with Git. You'll need Bun to run the installer.
For package installation, make sure Homebrew and npm are on your `PATH`.
The installer uses Homebrew to install pipx if needed.

From the repository root, run `cd install`, then choose any of these commands.

```sh
bun dots install  # Install tools missing from PATH
bun dots link     # Link selected configurations
bun dots shell    # Create ~/.zprofile to set DOTFILES_HOME and ZDOTDIR
```

`link` and `shell` preserve existing files and warn about conflicts.
VS Code links include settings, keybindings and the entire `snippets` directory.
New snippets saved through that link go into the repository.
Run `bun dots` to show help.
