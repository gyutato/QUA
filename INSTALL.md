# QUA 설치

필요한 것: Claude Code, git, python3(qua-retro의 `timeline.py`). qua-incident가 issue를 올리려면 로그인된 GitHub CLI(`gh`)가 있어야 하고, 없으면 `~/.local/state/qua/inbox/`에 파일로 남긴다. 별도 세션 worker를 tab이나 pane에 띄우는 데는 Rex나 Orca 같은 terminal 환경을 쓰지만, 없어도 QUA는 동작한다.

## 한 줄 설치

```sh
git clone https://github.com/gyutato/QUA.git ~/.qua && sh ~/.qua/install.sh
```

`~/.qua`에 받는다. 다른 곳에 받으려면 두 경로를 함께 바꾼다. skill은 받은 위치를 symlink로 가리키므로, 받은 뒤에 옮기거나 지우면 skill이 끊긴다. 옮겼다면 새 위치에서 `sh install.sh`를 다시 실행한다.

`install.sh`가 하는 일은 네 가지이고, 다시 실행해도 결과가 같다.

1. `~/.claude/skills/qua`, `~/.claude/skills/qua-retro`, `~/.claude/skills/qua-incident`를 받은 저장소의 `skills/` 아래 폴더로 symlink한다.
2. `~/.claude/CLAUDE.md`에 아래 기본 경로 블록이 없으면 끝에 덧붙이고, 있는데 문구가 다르면 블록만 새 문구로 바꾼다. 사소하지 않은 작업을 처음 받았을 때 QUA로 진행할지 세션마다 한 번 묻게 하는 한 줄이다. 앞뒤 주석은 QUA가 관리하는 부분의 경계다. 이 사이를 직접 고치면 다음 설치나 업데이트 때 덮어쓰이므로, 따로 더할 지침은 블록 밖에 적는다. 블록 밖의 지침은 건드리지 않는다.

```markdown
<!-- BEGIN QUA default path -->
- 여러 단계이거나 설계 판단이 필요한 작업을 세션에서 처음 받으면, qua skill을 불러오기 전에 "QUA로 진행할까요?"라고 한 번만 묻는다. 승낙하면 그 세션은 qua skill을 따른다. 거절하면 그 세션에서는 다시 묻지 않고, qua skill 없이 평소대로 작업한다. 그보다 작은 작업은 묻지 않고 바로 한다. 사용자가 직접 QUA를 쓰자고 하면 묻지 않고 따른다. coordinator가 맡긴 brief로 띄워진 worker(subagent 포함)는 예외다.
<!-- END QUA default path -->
```

3. `qua` 명령을 `~/.local/bin/qua`로 symlink한다. `~/.local/bin`이 PATH에 없으면 더하라고 안내만 하고, shell 설정 파일은 건드리지 않는다. 그 자리에 symlink가 아닌 `qua`가 이미 있으면 덮어쓰지 않는다.

4. 세션 상태 pane(`mods/qua-plan`)을 Claude Code에 설치한다. 받은 저장소를 marketplace `qua`로 더하고 `qua-plan@qua`를 설치하는 것으로, `claude plugin marketplace add <받은 위치> && claude plugin install qua-plan@qua`와 같다. `claude` 명령이 PATH에 없거나 설치에 실패하면 알리기만 하고 나머지는 그대로 설치한다. pane이 하는 일과 끄는 법은 아래 "세션 상태 pane"에 있다.

script를 돌리지 않고 손으로 하려면 `install.sh`를 열어 위 네 가지를 그대로 따라 하면 된다.

## 업데이트

원본 저장소에서 고친 것을 GitHub에 push한 뒤, 쓰는 컴퓨터에서:

```sh
qua update
```

받은 저장소를 `git pull --ff-only`하고 `install.sh`를 다시 실행한다. 쓰는 컴퓨터의 저장소에도 따로 고친 것이 있어 갈라졌다면 merge하지 않고 멈추니, 그 저장소에서 직접 정리한다. `qua` 명령을 쓸 수 없으면 `git -C ~/.qua pull && sh ~/.qua/install.sh`와 같다.

skill은 symlink라 pull만으로 내용이 바뀌고, 새로 켠 Claude Code 세션부터 반영된다. 세션 상태 pane도 Claude Code가 받은 저장소에서 바로 읽으므로 pull만으로 바뀌고, 새로 켠 세션이나 `/reload-plugins`를 실행한 세션부터 반영된다. pane이 생기기 전에 설치한 곳은 `qua update`가 다시 실행하는 `install.sh`가 pane을 설치한다. 기본 경로 블록의 문구가 바뀌었으면 `install.sh`가 `~/.claude/CLAUDE.md`의 블록도 새 문구로 바꾼다.

## 세션 상태 pane

`install.sh`가 설치한다. 없어도 QUA는 돌기 때문에, 쓰지 않으려면 `claude plugin disable qua-plan@qua`로 끈다(끈 상태는 `qua update` 뒤에도 그대로다).

설치한 뒤 새로 켠 세션이나 `/reload-plugins`를 실행한 세션에서 `/qua-pane`을 입력하면 pane이 열리고, 다시 입력하면 닫힌다. 세션이 plan을 쓰면 스스로도 열린다(terminal 폭이 모자라면 `/qua-pane`을 입력할 때까지 기다린다).

- **SESSION**: 작업 폴더와 session id, 지금 일하는 중인지(`working`, `idle`). plan을 직접 쓴 세션은 coordinator이므로 `coord`가 붙는다. 그 세션에서 갈라져 나간 세션은 plan을 물려받아 TODO에 보여 주지만 `coord`는 붙지 않는다.
- **TODO**: 이 세션이 쓴 plan의 task 표. 막대는 task마다 한 칸이다. mod를 켜기 전에 쓴 plan도 찾아 잇는다. mod는 plan을 읽기만 한다. 머리줄(`TODO · approved ↗`)을 누르면 Rex 안에서는 plan 파일을 사용자가 보는 컴퓨터에서 기본 app으로 열고(원격이면 내려받아 열고, 같은 컴퓨터면 바로 연다), 그 밖에서는 경로를 복사한다. brief 파일(`<plan 이름>.<task id>.md`)이 있는 task는 줄 끝에 `↗`가 붙고, 누르면 그 brief가 같은 방식으로 열린다.
- **WORK**: 이 세션이 해 온 일을 git graph처럼 쌓는다. 최신이 위다. 사용자가 요청을 보낼 때마다 작은 모델(haiku)을 한 번 불러 다른 일로 넘어갔는지 판단하고, mod를 켜기 전의 요청도 세션을 열 때 한 번 정리해 채우므로 사용량이 조금 든다. 그 일을 하며 띄운 subagent, 분기한 세션, plan의 `worker` 칸에 id가 적힌 세션은 줄기에서 갈라져 한 단계까지만 나온다. mod를 켜기 전에 띄운 subagent도 세션을 열 때 찾아 채우고(끝난 상태는 알 수 없어 모두 끝난 것으로 표시한다), 세션은 mod가 켜진 채 한 번이라도 열린 것만 보인다. `/fork`로 갈라진 세션은 그때까지의 작업과 분기를 물려받는다. 세션이 새 plan을 쓰기 시작하면 WORK를 비우지 않고 그 자리에 `plan` 뱃지 줄을 넣어 경계를 표시한다. 뱃지 줄 위가 그 plan의 일이고, 지금 plan보다 앞선 작업은 흐리게 나온다. 줄 끝의 `↗`를 누르면 그 plan이 열린다. Rex나 Orca 안이면 돌고 있지 않은 세션 분기의 id가 `↗`와 함께 나오고, 누르면 새 tab에서 그 세션을 `claude --resume`으로 이어 연다(tab을 못 열면 명령을 복사한다). `?`는 돌던 세션이 3분 넘게 소식이 없다는 뜻이다(강제로 끝난 경우).

pane은 fullscreen TUI(`~/.claude/settings.json`의 `"tui": "fullscreen"`)이고 terminal 폭이 110 columns 이상일 때 오른쪽에 붙는다. 그보다 좁으면 prompt 위에 열린다. Claude Code 2.1.349에서 만들고 2.1.351에서 확인했다.
