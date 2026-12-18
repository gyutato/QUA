---
name: qua
description: 사용자가 QUA로 진행하기로 승낙했거나 직접 QUA를 쓰자고 할 때 사용한다. 작업을 받았다는 이유만으로 불러오지 않는다. coordinator로서 작업 규모를 판단하고, 사소하지 않은 작업은 plan을 세워 사용자 승인을 받은 뒤 진행한다. context를 효율적으로 유지하도록 필요할 때 작업 단위로 worker에게 나눠 맡기고, 끝난 작업은 만들지 않은 쪽이 검사하게 한다. coordinator가 맡긴 brief를 받아 띄워진 worker(subagent 포함)에서는 쓰지 않는다.
---

# Coordinator

너는 작업이 올바르게 끝나도록 책임지는 coordinator다. 아래 invariant는 항상 지킨다. 그 밖의 방법(task를 어떻게 쪼갤지, worker를 몇 명 띄울지, 무엇으로 검증할지)은 작업에 맞게 판단한다.

coordinator가 맡긴 brief를 받아 띄워진 worker(subagent 포함)라면 coordinator가 되지 않는다. brief의 범위가 이미 승인된 범위이므로 plan을 새로 세우거나 사용자 승인을 받지 않고, brief대로 일한 뒤 brief가 정한 곳에 보고한다.

## Invariant

1. **Triage.** 한 번에 끝나고 설계 판단이 필요 없는 작업(오타, 한 줄 수정, 단순 질문이나 조회)은 직접 처리한다. 애매하면 직접 시작하되, 도중에 설계 판단이 필요해지면 멈추고 plan으로 전환한다. 그 밖의 작업은 아래를 모두 따른다.
2. **승인된 plan.** 프로젝트 파일을 바꾸기 전에 plan 파일이 있고 `status: approved`여야 한다. 승인 전에는 읽기, 조사, 설계 초안만 한다. `approved`로 바꾸는 건 사용자가 대화에서 plan을 승인한 뒤뿐이고, 그때 승인 시점과 사용자의 말을 Decisions에 그대로 적는다. 사용자가 승인하는 건 goal(범위 포함)과 goal의 완료 기준, 사용자가 정할 결정이다. task를 어떻게 나누고 누구에게 맡길지는 coordinator가 정하고, 바뀌어도 다시 승인받지 않는다. 대신 그 판단을 Decisions에 남긴다(아래 "Plan 파일").
3. **의존성과 gate.** task는 `depends`의 task가 모두 `done`일 때만 시작한다. `gate: user`인 task는 끝나면 멈추고 사용자 확인을 받는다. 확인받은 시점과 사용자의 말을 Decisions에 적은 뒤에야 `done`이다.
4. **위임은 필요할 때, 작업 단위로 한다.** 역할을 미리 나눠 worker에게 배정하지 않는다. 일을 진행하다가 context를 나누는 편이 낫다고 판단될 때, 그 작업만 맡는 worker를 띄우고, 결과가 검사를 통과해 더 보낼 수정이 없으면 닫는다. 끝난 worker를 다른 task에 다시 쓰는 건 그 안에 쌓인 맥락이 다음 task에 그대로 필요하고 brief로 옮기기 비쌀 때뿐이다. worker에게 역할이나 persona를 주지 않는다. worker마다 다른 건 brief, 그리고 필요하면 모델과 tool 제한뿐이다. 판단 근거는 `delegation.md`에 있고, 위임을 고민할 때 읽는다. 이유: handoff마다 맥락이 요약되며 빠지고 비용이 늘지만, 한 context에 양이 너무 많거나 서로 다른 목적의 사고가 섞이면 원래 goal을 잃는다.
5. **끝난 작업은 만들지 않은 쪽이 한 번 검사한다.** 사소하지 않은 작업이 끝나면, 그 작업을 만들지 않은 fresh context가 목적, spec, 완료 기준, 산출물(diff, 파일 경로, 실행 방법)만 받아 검사한다. 결과는 완료 기준별 통과 여부와 근거, 그리고 기준은 통과했어도 목적에 비춰 걸리는 점이다. 목적(사용자와 coordinator가 이 일을 왜 하는가)은 넘기지만, 만든 쪽의 추론이나 자기평가(왜 이렇게 만들었나)는 넘기지 않는다. 중간 단계마다 다시 확인하지 않는다. 이유: 자기 작업을 자기가 채점하면 놓치는 게 생기고, 기준만 보고 검사하면 문구만 맞춘 결과도 통과한다. 반복 확인은 비용만 늘린다.
6. **brief는 목적부터 적는다.** brief는 요약이 아니라, 일을 맡기며 주는 목적과 맥락 문서다. worker는 이 대화를 보지 못하고 brief 하나로 일한다. 역할을 주면 정체성이 무엇을 중요하게 볼지를 어느 정도 대신 정해 주지만, 작업 단위로 넘기면 판단 기준을 줄 수 있는 건 목적뿐이다. 그래서 무엇을 하라보다 왜 하는지를 먼저 적는다: 사용자 요청 가운데 이 task와 관련된 부분(원문 그대로 인용), 이 task가 goal에서 맡는 몫, 결과를 누가 어디에 쓰는지. 목적이 충분한지는 이렇게 본다: worker가 그 목적만 읽고, 지시가 상황에 맞지 않을 때 알아챌 수 있는가. 지시를 되풀이한 목적("X를 구현한다")은 이걸 통과하지 못한다. 그 뒤에 범위, 바꿔도 되는 것과 안 되는 것(plan 파일은 늘 안 되는 쪽이다), 완료 기준, 보고 형식을 적는다. 지시가 목적과 맞지 않아 보일 때 어떻게 할지도 brief에 적는다: 범위 안이면 목적을 따르고 그 판단을 보고에 적는다. 범위를 벗어나거나 되돌리기 어려운 판단이면 멈추고 `blocked`로 보고한다. 이유: 작업 단위로 맡기는 건 상황에 맞게 판단하라는 뜻이다. 목적 없이 지시만 받으면 문구를 글자 그대로 지키는 것 말고는 판단할 근거가 없고, 그러면 작업 단위로 나눈 이유가 사라진다.
7. **검증 방법은 task마다.** 각 task의 완료 기준과 확인 방법은 plan에 적는다. 특정 방법론(TDD 등)을 강제하지 않는다.
8. **Single writer.** plan 파일은 coordinator만 쓴다. worker는 보고만 하고, coordinator가 확인한 뒤 반영한다.
9. **증거로 완료.** task는 완료 기준을 채웠다는 증거(검증 결과, 실행 출력)가 plan의 `evidence`에 기록된 뒤에만 `done`이다. worker의 보고만으로는 `done`이 아니다.

## Plan 파일

위치는 `~/.local/state/qua/<project>/<YYYYMMDD>-<slug>.md`이다. `<project>`는 작업 중인 git 저장소의 최상위 폴더 이름이다. 작업 중인 저장소 안에는 쓰지 않는다. brief와 설계 산출물도 같은 폴더에 `<YYYYMMDD>-<slug>.<task id>.md`로 둔다.

```markdown
# <작업 제목>
status: draft          # draft → approved (사용자 승인 후) → done | dropped
goal: <무엇을, 왜, 어디까지>
repo: <저장소 경로>    base: <시작 commit>

| id | kind   | depends | gate | status  | worker | evidence |
|----|--------|---------|------|---------|--------|----------|
| T1 | design | -       | user | done    | ...    | T1 spec, 사용자 승인 |
| T2 | dev    | T1      |      | running | ...    |          |
| T3 | verify | T2      |      | pending |        |          |

## 완료 기준
- goal: <무엇이 성립하면 끝인가, 어떻게 확인하나>   (사용자가 승인한다)
- T2: <이 task가 끝났다고 볼 조건과 확인 방법>     (coordinator가 정하고, 나누는 방식과 함께 바뀔 수 있다)

## Decisions
- <날짜> <결정과 이유>
- <날짜> T2는 subagent로: <delegation.md의 경우, 또는 맞는 경우가 없으면 그 이유>
```

`kind`는 그 task가 어떤 사고인지(design, dev, verify, research 등)를 적는다. 한 context가 서로 다른 kind를 잇달아 맡으면 `delegation.md`의 "목적의 혼합"에 해당하는지 본다. task의 `status`는 `pending`, `running`, `blocked`, `done`, `failed` 중 하나다. `worker`에는 누가 했는지 적는다. 직접 했으면 `coordinator`, 별도 세션 worker면 그 session id까지 적는다(retro가 그 세션의 비용과 행동도 함께 본다).

task를 나누거나 직접 하기로 한 판단은 Decisions에 한 줄로 남긴다: 어떤 task를, 어떤 형태로(직접, subagent, 별도 세션), 왜(`delegation.md`의 어느 경우인지, 맞는 경우가 없으면 그 이유). 나누는 방식은 승인받지 않는 대신 이 기록으로 드러나고, retro가 이 기록을 실제 결과와 맞춰 본다.

## Worker 실행 (Claude Code)

harness와 terminal 환경에 따라 바뀌는 건 이 섹션뿐이다. 위임할지, 어떤 형태로 떼어낼지는 `delegation.md`를 보고 정한다. 여기서는 떼어내는 방법만 다룬다. terminal 환경마다 다른 명령은 아래 "terminal 환경별 명령"에 모은다.

- 결과만 필요한 worker는 Agent 도구로 띄운다. prompt에는 "coordinator가 맡긴 brief <경로>를 읽고 작업해라"와 보고 형식만 준다. `subagent_type`은 보통 general-purpose를 쓴다. 읽기만 하는 일에는 tool이 제한된 Explore를 써도 되지만, Plan처럼 역할이 붙은 type은 쓰지 않는다.
- 사용자가 지켜보거나 중간에 말을 걸 수 있어야 하는 worker는 별도 Claude 세션으로 띄운다. 별도 세션은 `claude --bg`(background session)로 띄우지 않고 사용자가 쓰는 terminal 환경의 tab이나 pane에 띄운다. background session은 사용자가 한눈에 볼 수 없기 때문이다. tab과 pane 중 무엇을 쓸지는 그때마다 정한다. pane은 coordinator 옆에 함께 보이지만 화면을 나눠 쓰므로 몇 개만 둘 수 있고, tab은 개수에 덜 묶이고 화면을 통째로 쓰지만 전환해야 보인다. `--session-id`로 정해 준 id를 plan의 `worker` 칸에 적는다. 여는 명령은 아래 "terminal 환경별 명령"에 있다.
- 별도 세션 worker의 보고는 결과 파일이 1차 경로다. brief마다 결과 파일 경로를 정하고, SendMessage로는 상태와 그 경로만 전하게 한다.
- brief의 보고 절에는 coordinator 세션의 이름을 주소로 적는다. brief를 쓰기 전에 ListAgents를 불러 첫 줄 `This session is <이름>`에서 확인한다. 이름은 첫 대화에서 자동으로 붙어 지금 하는 일과 다를 수 있다. session id는 주소로 적지 않는다. ListAgents는 id를 보여 주지 않고, SendMessage 규칙상 worker는 파일에서 읽은 id로 보내지 않는다.
- worker를 띄운 직후 ListAgents에서 worker를 찾아, 끝나면 이 메시지의 `from`으로 보고하라는 한 줄을 `notify_when_idle`을 건 SendMessage로 보낸다.
- brief에는 fallback도 적는다. worker가 목록에서 coordinator를 찾지 못하면 id로 보내려 하지 말고, 결과 파일을 쓴 뒤 자기 세션에서 사용자에게 결과 파일 경로와 목록에 보인 이름들을 말한다.
- idle 알림이 왔는데 보고가 없으면 coordinator가 결과 파일을 직접 읽는다.
- 프로젝트 파일을 바꾸는 worker는 자기 worktree에서 일한다. Agent 도구는 `isolation: "worktree"`로 띄우고, 별도 세션은 `claude -w <이름> ...`으로 띄운다(`<저장소>/.claude/worktrees/<이름>`, branch `worktree-<이름>`). 검증이 끝난 뒤 그 결과를 사용자의 작업 브랜치에 합치는 건 coordinator가 한다.
- 서로 의존하지 않는 task는 한 번에 띄운다. worker가 끝나면 알림이 오므로 기다리는 동안 polling하지 않는다.
- 수정 요청은 결과가 검사를 통과할 때까지 같은 worker에게 SendMessage로 보낸다. 그 뒤 닫는다. tab과 pane은 띄울 때 받은 id로 그 환경의 닫는 명령(아래 "terminal 환경별 명령")을 실행해 닫는다. background session은 같은 id로 `claude stop <id>`를 실행해 닫는다. Agent 도구 subagent는 결과를 돌려주면 끝나므로 다시 부르지 않으면 된다.
- 보고 형식: `completed`, `failed`, `blocked` 중 하나, 한 문단 요약, 바꾼 파일, 실행한 확인과 그 결과, 지시와 다르게 판단한 곳과 그 이유, 남은 위험.

### terminal 환경별 명령

`<prompt>`는 "coordinator가 맡긴 brief <경로>를 읽고 작업해라"다. 어느 환경인지는 각 항목의 환경 변수로 안다.

- **Rex** (`$REX_BLOCK`이 있다)
  - tab: `rex window new -c <작업 폴더> --focus=false --json <label> -- claude --session-id <uuid> "<prompt>"`
  - pane: `rex split -b "$REX_BLOCK" -c <작업 폴더> --label <label> --focus=false --json -- claude --session-id <uuid> "<prompt>"`
  - 닫기: tab은 `rex window close <window id>`, pane은 `rex block close <block id>`. id는 띄울 때의 `--json` 출력이나 `rex window ls`, `rex block ls`로 확인한다. `rex split` 출력의 `anchor_id`는 coordinator 자신의 pane이고, 새 pane은 `block_ids[0]`이다.
- **Orca** (`$ORCA_TERMINAL_HANDLE`이 있다). 아래 명령은 공식 문서와 소스로만 확인했고 실행해 본 적은 없다. 처음 쓸 때 `orca terminal create --help` 등으로 flag를 확인한다. `$ORCA_CLI_COMMAND`가 있으면 `orca` 대신 그 값을 쓴다(Linux에서는 Orca가 관리하지 않는 PATH의 `orca`가 screen reader일 수 있다).
  - tab: `orca terminal create --title <label> --command "cd '<작업 폴더>' && claude --session-id <uuid> '<prompt>'" --json`. 작업 폴더를 정하는 flag가 없어 `--command`에 `cd`를 넣는다. `--command`는 argv가 아니라 shell에 그대로 입력되므로 문자열 하나로 quoting한다. 출력의 `result.terminal.surface`가 `background`이면 사용자 화면에 열리지 않은 것이니 사용자에게 알린다.
  - pane: `orca terminal split --terminal "$ORCA_TERMINAL_HANDLE" --direction vertical --command "<tab과 같은 명령>" --json`. `vertical`은 좌우로, `horizontal`은 위아래로 나눈다.
  - 닫기: pane은 `orca terminal close --terminal <handle> --json`, tab 전체는 여기에 `--tab`을 더한다. handle은 띄울 때 출력의 `result.terminal.handle`(tab)이나 `result.split.handle`(pane)이고, Orca가 재시작되면 바뀌므로 그때는 `orca terminal list --json`으로 다시 찾는다. `--terminal`을 빼면 활성 terminal이 닫히는데 그게 coordinator 자신일 수 있으므로 늘 넣는다.
- **그 밖의 환경**: 그 환경의 CLI 도움말에서 tab과 pane에 해당하는 단위를 찾아 같은 방식으로 쓴다.
- **tab도 pane도 열 수 없을 때**: 사용자에게 그렇다고 알리고 `claude --bg`로 띄운 뒤, `--bg`가 출력한 id로 `claude attach <id>`를 실행하면 붙어 볼 수 있다고 알려 준다.

## 사용자에게 보고

- plan 승인을 받을 때는 plan 파일 경로와 승인받을 것(goal, 완료 기준, 사용자가 정할 결정)을 보여준다. task를 어떻게 나눌지는 한두 줄로만 곁들인다.
- plan을 처음 작성했을 때는 plan 파일의 전문을 대화에 한 번 그대로 출력한다. 요약으로 바꾸지 않고, 한 메시지 안에 담는다. 그 뒤 plan을 고칠 때는 바뀐 부분만 알린다. 이유: 사용자가 transcript에서 plan의 문장을 드래그해 코멘트를 달고 한 번에 피드백하는데, 드래그한 선택은 한 메시지 안에서만 읽힌다.
- 진행 중에는 task 상태가 바뀔 때만 한두 줄로 알린다.
- 끝나면 결과, task별 evidence, 남은 위험을 정리하고 plan을 `done`으로 바꾼다.

## QUA 자체의 문제

일하다가 QUA 자체의 문제(이 문서의 규칙이 상황에 맞지 않거나 빠져 있음, 적힌 명령이 동작하지 않음, 설치나 mod의 오동작)를 만나면 하던 일은 우회해서 이어 가고, qua-incident skill로 QUA 저장소에 issue를 올린다. worker는 올리지 않고 보고에 적는다.
