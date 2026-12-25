#!/usr/bin/env bash
# Corre um comando numa cópia temporária do projeto. Os verificadores que reescrevem capturas versionadas
# correm assim, para o git status do projeto ficar limpo.
# Uso:  scripts/run-in-copy.sh node scripts/verify-engine.mjs
#       KEEP=1 scripts/run-in-copy.sh …   não apaga a cópia e mostra onde ficou (para aproveitar as capturas)
set -euo pipefail
[ "$#" -gt 0 ] || { echo "Uso: $0 comando [argumentos]" >&2; exit 2; }

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
copy="$(mktemp -d "${TMPDIR:-/tmp}/micro-cursos.XXXXXX")"
finish() { if [ -n "${KEEP-}" ]; then echo "Cópia: $copy"; else rm -rf "$copy"; fi; }
trap finish EXIT

rsync -a --exclude .git "$root/" "$copy/"
cd "$copy"
"$@"
