#!/bin/sh
# QUA 설치. 이 저장소의 skill을 ~/.claude/skills에 symlink로 걸고,
# ~/.claude/CLAUDE.md에 기본 경로 블록이 없으면 덧붙인다. 다시 실행해도 결과가 같다.
set -eu

qua=$(cd -- "$(dirname -- "$0")" >/dev/null && pwd)

mkdir -p "$HOME/.claude/skills"
ln -sfn "$qua/skills/coordinator" "$HOME/.claude/skills/coordinator"
ln -sfn "$qua/skills/retro" "$HOME/.claude/skills/retro"

# 블록 문구는 INSTALL.md에만 두고 여기서는 경계 주석으로 잘라 온다.
begin='<!-- BEGIN QUA default path -->'
end='<!-- END QUA default path -->'
md="$HOME/.claude/CLAUDE.md"
if ! grep -qF "$begin" "$md" 2>/dev/null; then
  block=$(sed -n "/^$begin\$/,/^$end\$/p" "$qua/INSTALL.md")
  if [ -z "$block" ]; then
    echo "INSTALL.md에서 기본 경로 블록을 찾지 못했다" >&2
    exit 1
  fi
  if [ -s "$md" ]; then printf '\n' >> "$md"; fi
  printf '%s\n' "$block" >> "$md"
  echo "기본 경로 블록을 $md 에 더했다"
fi

echo "QUA 설치 완료: $qua"
