#!/usr/bin/env zsh

# File:     .zshenv
# Created:  30.03.2020
# Author:   Artyom Danilov (@defytheflow)

# Keep the first occurrence when a child shell inherits our PATH.
typeset -U PATH path

# Homebrew's database clients are not linked into its main bin directory.
if [[ -d /opt/homebrew/opt/mysql-client/bin ]]; then
  path=(/opt/homebrew/opt/mysql-client/bin "${path[@]}")
fi

if [[ -d /opt/homebrew/opt/libpq/bin ]]; then
  path=(/opt/homebrew/opt/libpq/bin "${path[@]}")
fi

path=("$HOME/.local/bin" /opt/homebrew/bin "${path[@]}")

# Only login shells read credentials. Child processes inherit exported values.
if [[ -o login && -r "$HOME/.config/zsh/credentials.zsh" ]]; then
  source "$HOME/.config/zsh/credentials.zsh"
fi

# `node`
export NODE_REPL_HISTORY="$HOME/.cache/node_repl_history"

# `npm`
export NPM_CONFIG_CACHE="$HOME/.cache/npm"

# `zsh` history file
export HISTFILE="$HOME/.cache/zsh_history"

# `less` history file
export LESSHISTFILE="${HOME}/.cache/less/history"

# editor used by other programs
export EDITOR='nvim'

# `make`
# These flags will be used by default when you compile a program from neovim, using the
# `:make` command
export CXX='clang++'
export CXXFLAGS="-std=c++20 -Wall -Wextra -Wpedantic"

# Optional machine-specific environment, outside the dotfiles checkout.
if [[ -r "$HOME/.config/zsh/local.zsh" ]]; then
  source "$HOME/.config/zsh/local.zsh"
fi

# Shell-local marker for the compatibility check in .zshrc.
_dotfiles_env_loaded=1
