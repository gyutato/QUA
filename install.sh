#!/bin/sh
# QUA 설치. 이 저장소의 skill을 ~/.claude/skills에 symlink로 걸고,
# ~/.claude/CLAUDE.md에 기본 경로 블록을 덧붙이거나 새 문구로 바꾸고,
# qua 명령을 ~/.local/bin에 걸고, 세션 상태 pane(mods/qua-plan)을 Claude Code에 설치한다.
# 다시 실행해도 결과가 같다.
set -eu

qua=$(cd -- "$(dirname -- "$0")" >/dev/null && pwd)

mkdir -p "$HOME/.claude/skills"
ln -sfn "$qua/skills/qua" "$HOME/.claude/skills/qua"
ln -sfn "$qua/skills/qua-retro" "$HOME/.claude/skills/qua-retro"
ln -sfn "$qua/skills/qua-incident" "$HOME/.claude/skills/qua-incident"

# 블록 문구는 INSTALL.md에만 두고 여기서는 경계 주석으로 잘라 온다.
begin='<!-- BEGIN QUA default path -->'
end='<!-- END QUA default path -->'
md="$HOME/.claude/CLAUDE.md"
block=$(sed -n "/^$begin\$/,/^$end\$/p" "$qua/INSTALL.md")
if [ -z "$block" ]; then
  echo "INSTALL.md에서 기본 경로 블록을 찾지 못했다" >&2
  exit 1
fi
if ! grep -qF "$begin" "$md" 2>/dev/null; then
  if [ -s "$md" ]; then printf '\n' >> "$md"; fi
  printf '%s\n' "$block" >> "$md"
  echo "기본 경로 블록을 $md 에 더했다"
else
  current=$(sed -n "/^$begin\$/,/^$end\$/p" "$md")
  # 끝 주석이 없으면 어디까지가 블록인지 알 수 없어, 다른 지침을 지우지 않도록 멈춘다.
  if [ "$(printf '%s\n' "$current" | tail -n 1)" != "$end" ]; then
    echo "$md 의 기본 경로 블록 경계가 깨져 있어 고치지 않았다. 블록을 지우고 다시 실행한다" >&2
    exit 1
  fi
  if [ "$current" != "$block" ]; then
    new=$(block=$block begin=$begin end=$end awk '
      $0 == ENVIRON["begin"] { print ENVIRON["block"]; skip = 1 }
      !skip { print }
      $0 == ENVIRON["end"] { skip = 0 }
    ' "$md")
    printf '%s\n' "$new" > "$md"
    echo "$md 의 기본 경로 블록을 새 문구로 바꿨다"
  fi
fi

# ~/.local/bin은 다른 도구와 같이 쓰는 폴더라, symlink가 아닌 qua가 이미 있으면 덮어쓰지 않는다.
bin="$HOME/.local/bin/qua"
mkdir -p "$HOME/.local/bin"
if [ -e "$bin" ] && [ ! -L "$bin" ]; then
  echo "$bin 이 이미 있어 qua 명령은 걸지 않았다" >&2
else
  ln -sfn "$qua/bin/qua" "$bin"
fi
case ":$PATH:" in
  *":$HOME/.local/bin:"*) ;;
  *) echo "~/.local/bin이 PATH에 없다. qua 명령을 쓰려면 shell 설정에 export PATH=\"\$HOME/.local/bin:\$PATH\"를 더한다" ;;
esac

# 세션 상태 pane. 저장소를 marketplace로 더하면 Claude Code가 mod를 복사하지 않고 저장소에서
# 바로 읽으므로, 이후 수정은 pull만으로 반영된다. pane이 없어도 QUA는 돌기 때문에 실패해도 멈추지 않는다.
if ! command -v claude >/dev/null 2>&1; then
  echo "claude 명령이 PATH에 없어 세션 상태 pane(qua-plan)은 설치하지 않았다" >&2
# 이미 설치돼 있으면 다시 설치하지 않는다. 다시 설치하면 사용자가 꺼 둔 것도 켜진다.
elif ! {
  claude plugin marketplace add "$qua" &&
    { claude plugin list --json | grep -q '"qua-plan@qua"' || claude plugin install qua-plan@qua; }
} >/dev/null; then
  echo "세션 상태 pane(qua-plan)을 설치하지 못했다. 나머지는 설치됐다" >&2
fi

echo "QUA 설치 완료: $qua"
