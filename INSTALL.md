# QUA 설치

필요한 것: Claude Code, git, python3(retro의 `timeline.py`). 별도 세션 worker를 tab이나 pane에 띄우는 데는 Rex나 Orca 같은 terminal 환경을 쓰지만, 없어도 QUA는 동작한다.

## 한 줄 설치

```sh
git clone https://github.com/gyutato/QUA.git ~/.qua && sh ~/.qua/install.sh
```

`~/.qua`에 받는다. 다른 곳에 받으려면 두 경로를 함께 바꾼다. skill은 받은 위치를 symlink로 가리키므로, 받은 뒤에 옮기거나 지우면 skill이 끊긴다. 옮겼다면 새 위치에서 `sh install.sh`를 다시 실행한다.

`install.sh`가 하는 일은 두 가지이고, 다시 실행해도 결과가 같다.

1. `~/.claude/skills/coordinator`, `~/.claude/skills/retro`를 받은 저장소의 `skills/` 아래 폴더로 symlink한다.
2. `~/.claude/CLAUDE.md`에 아래 기본 경로 블록이 없으면 끝에 덧붙인다. 모든 작업이 coordinator를 거치게 하는 한 줄이다. 앞뒤 주석은 QUA가 넣은 부분의 경계다. 고치거나 걷어낼 때 이 사이만 건드리면 같은 파일의 다른 지침은 그대로 남는다.

```markdown
<!-- BEGIN QUA default path -->
- 작업을 받으면 coordinator skill을 따른다. coordinator가 맡긴 brief로 띄워진 worker(subagent 포함)는 예외다.
<!-- END QUA default path -->
```

script를 돌리지 않고 손으로 하려면 `install.sh`를 열어 위 두 가지를 그대로 따라 하면 된다.

## 업데이트

```sh
git -C ~/.qua pull
```

다른 곳에 받았다면 그 위치를 쓴다. skill은 symlink라 pull만 하면 바로 반영된다. 기본 경로 블록의 문구가 바뀐 경우에는 `~/.claude/CLAUDE.md`에서 경계 주석 두 줄까지 포함해 블록을 지우고 `install.sh`를 다시 실행한다. 주석이 남아 있으면 `install.sh`는 블록이 이미 있다고 보고 건너뛴다.
