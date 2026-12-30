#!/bin/sh
set -eu

root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd -P)
source_file="$root/codex/AGENTS.md"
codex_home=${CODEX_HOME:-"$HOME/.codex"}
destination="$codex_home/AGENTS.md"

if [ ! -f "$source_file" ]; then
  echo "Missing instructions: $source_file" >&2
  exit 1
fi

# Never replace personal instructions, including a link to another checkout.
if [ -e "$destination" ] || [ -L "$destination" ]; then
  if [ ! "$destination" -ef "$source_file" ]; then
    echo "Keeping existing $destination. Review it before linking $source_file." >&2
  fi
  exit 0
fi

umask 077
mkdir -p "$codex_home"
ln -s "$source_file" "$destination"
