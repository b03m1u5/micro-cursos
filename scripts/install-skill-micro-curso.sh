#!/usr/bin/env bash
# Instala a skill micro-curso: copia skills/micro-curso/ para <alvo>/micro-curso/.
# Uso:  scripts/install-skill-micro-curso.sh [alvo]      (por omissão: ~/.claude-pessoal/skills)
# Só escreve dentro de <alvo>/micro-curso/. Voltar a correr atualiza os ficheiros da skill.
set -euo pipefail

if [ "$#" -gt 1 ] || [[ "${1-}" == -* ]]; then
  echo "Uso: $0 [pasta-de-skills]   (por omissão: ~/.claude-pessoal/skills)" >&2
  exit 2
fi

src="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/skills/micro-curso"
if [ "$#" -eq 1 ] && [ -z "$1" ]; then
  echo "ERRO: a pasta de destino está vazia." >&2
  exit 2
fi
target="${1-$HOME/.claude-pessoal/skills}"
dest="$target/micro-curso"

if [ ! -f "$src/SKILL.md" ]; then
  echo "ERRO: não encontro $src/SKILL.md" >&2
  exit 1
fi
# Não escreve por cima de uma ligação nem de uma pasta que não seja esta skill.
if [ -L "$dest" ] || { [ -e "$dest" ] && ! grep -qx 'name: micro-curso' "$dest/SKILL.md" 2>/dev/null; }; then
  echo "ERRO: $dest já existe e não é esta skill. Nada foi alterado." >&2
  exit 1
fi

mkdir -p "$dest"
cp -R "$src/." "$dest/"
diff -r -x .DS_Store "$src" "$dest" >/dev/null || { echo "ERRO: $dest tem ficheiros diferentes dos de $src. Confirma a pasta." >&2; exit 1; }
echo "Skill micro-curso instalada em $dest"
