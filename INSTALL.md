# QUA 설치

필요한 것: Claude Code, git, python3(qua-retro의 `timeline.py`). 별도 세션 worker를 tab이나 pane에 띄우는 데는 Rex나 Orca 같은 terminal 환경을 쓰지만, 없어도 QUA는 동작한다.

## 한 줄 설치

```sh
git clone https://github.com/gyutato/QUA.git ~/.qua && sh ~/.qua/install.sh
```

`~/.qua`에 받는다. 다른 곳에 받으려면 두 경로를 함께 바꾼다. skill은 받은 위치를 symlink로 가리키므로, 받은 뒤에 옮기거나 지우면 skill이 끊긴다. 옮겼다면 새 위치에서 `sh install.sh`를 다시 실행한다.

`install.sh`가 하는 일은 세 가지이고, 다시 실행해도 결과가 같다.

1. `~/.claude/skills/qua`, `~/.claude/skills/qua-retro`를 받은 저장소의 `skills/` 아래 폴더로 symlink한다.
2. `~/.claude/CLAUDE.md`에 아래 기본 경로 블록이 없으면 끝에 덧붙인다. 사소하지 않은 작업을 처음 받았을 때 QUA로 진행할지 세션마다 한 번 묻게 하는 한 줄이다. 앞뒤 주석은 QUA가 넣은 부분의 경계다. 고치거나 걷어낼 때 이 사이만 건드리면 같은 파일의 다른 지침은 그대로 남는다.

```markdown
<!-- BEGIN QUA default path -->
- 여러 단계이거나 설계 판단이 필요한 작업을 세션에서 처음 받으면, qua skill을 불러오기 전에 "QUA로 진행할까요?"라고 한 번만 묻는다. 승낙하면 그 세션은 qua skill을 따른다. 거절하면 그 세션에서는 다시 묻지 않고, qua skill 없이 평소대로 작업한다. 그보다 작은 작업은 묻지 않고 바로 한다. 사용자가 직접 QUA를 쓰자고 하면 묻지 않고 따른다. coordinator가 맡긴 brief로 띄워진 worker(subagent 포함)는 예외다.
<!-- END QUA default path -->
```

3. `qua` 명령을 `~/.local/bin/qua`로 symlink한다. `~/.local/bin`이 PATH에 없으면 더하라고 안내만 하고, shell 설정 파일은 건드리지 않는다. 그 자리에 symlink가 아닌 `qua`가 이미 있으면 덮어쓰지 않는다.

script를 돌리지 않고 손으로 하려면 `install.sh`를 열어 위 세 가지를 그대로 따라 하면 된다.

## 업데이트

원본 저장소에서 고친 것을 GitHub에 push한 뒤, 쓰는 컴퓨터에서:

```sh
qua update
```

받은 저장소를 `git pull --ff-only`하고 `install.sh`를 다시 실행한다. 쓰는 컴퓨터의 저장소에도 따로 고친 것이 있어 갈라졌다면 merge하지 않고 멈추니, 그 저장소에서 직접 정리한다. `qua` 명령을 쓸 수 없으면 `git -C ~/.qua pull && sh ~/.qua/install.sh`와 같다.

skill은 symlink라 pull만으로 내용이 바뀌고, 새로 켠 Claude Code 세션부터 반영된다. 기본 경로 블록의 문구가 바뀐 경우에는 `~/.claude/CLAUDE.md`에서 경계 주석 두 줄까지 포함해 블록을 지우고 `install.sh`를 다시 실행한다. 주석이 남아 있으면 `install.sh`는 블록이 이미 있다고 보고 건너뛴다.
