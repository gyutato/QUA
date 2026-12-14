---
name: retro
description: 사용자가 지난 coordinator 실행(세션)을 돌아보거나 평가해 달라고 할 때 사용한다. 로컬 Claude Code transcript를 압축 timeline으로 뽑아 plan 파일, coordinator SKILL.md와 delegation.md에 대조하고, invariant 위반, 과한 구조, 사용자 개입, 나눈 판단을 보고하고 두 문서의 수정을 제안한다.
---

# Retro

지난 실행이 coordinator skill대로 굴러갔는지, 그리고 skill이 일을 도왔는지 방해했는지를 trace로 판단한다. 목적은 coordinator skill의 `SKILL.md`와 `delegation.md`를 고칠 근거를 모으는 것이다. 이 skill은 보고까지만 하고 두 문서는 고치지 않는다.

## 읽을 것

- **timeline.** `python3 -I <이 skill 폴더>/scripts/timeline.py <session-id 또는 transcript 경로>`
  - 세션은 현재 작업 폴더의 project 폴더(`~/.claude/projects/<slug>/`)에서 찾는다. 다르면 `--project-dir`로 준다. 자르는 길이는 `--user-chars`, `--chars`로 바꾸고 0이면 자르지 않는다.
  - 줄 번호는 `M.12`(메인 세션 12번째 줄), `A2.5`(subagent A2의 5번째 줄)다. 보고에서 이 번호로 증거를 가리킨다.
  - 줄 종류: `USER` 사용자 발화(작업 도중 끼어든 것 포함), `SAY` 응답 텍스트, `TOOL` tool 호출, `PROMPT` subagent가 받은 prompt, `MSG(...)` 사용자가 아닌 메시지(subagent hand-back, 세션 간 메시지, compaction 요약 등), `CMD`와 `CMD-OUT` 사용자가 직접 실행한 slash command와 그 출력. 사용자 turn은 `USER`만 센다.
  - 잘린 부분이 필요하면 길이를 늘려 다시 뽑거나 transcript jsonl을 직접 grep한다.
  - session id를 모르면 `ls -t ~/.claude/projects/<slug>/*.jsonl`로 최근 세션을 보거나 plan 파일 경로로 grep한다.
- **별도 세션 worker.** worker가 terminal의 tab이나 pane에 띄운 별도 세션으로 돌았다면 subagent로 잡히지 않는다. plan의 `worker` 칸에 그 세션 id가 적혀 있으면 그 세션에도 `timeline.py`를 돌려 비용과 행동을 함께 본다. 적혀 있지 않으면 brief 경로로 `grep -l`해 찾는다.
- **plan 파일.** `~/.local/state/qua/<project>/<YYYYMMDD>-<slug>.md`와 같은 폴더의 brief(`.<task id>.md`).
- **기준.** coordinator skill 폴더(`<이 skill 폴더>/../coordinator/`)의 `SKILL.md`와 `delegation.md`. 작업 폴더가 QUA 저장소가 아닐 수 있으니 작업 폴더 기준으로 찾지 않는다. 실행 뒤에 바뀌었을 수 있으니, 필요하면 그 폴더의 실제 경로(symlink를 따라간 QUA 저장소 안)에서 `git -C <실제 경로> log`로 실행 당시 내용을 본다. 평가 대상 세션 도중에 커밋 없이 바뀌었다면 git에는 남지 않으니, 실행 당시 내용은 transcript의 Edit/Write 입력에서 확인한다.

## 보고할 것

각 항목에 증거(timeline 줄 번호, plan 파일 내용)를 붙인다. 증거가 없으면 추정이라고 밝힌다.

1. **invariant 위반.** 어긴 invariant 번호, 무슨 일이 있었는지, 증거.
2. **과한 구조.** 결과에 보탠 것이 없는 위임, 같은 것을 두 번 한 검증, 중간 단계마다 한 확인이나 보고, 고정 역할에 맞추느라 생긴 일. 위반이 아니어도 skill이 이런 구조를 유도했다면 적는다. 비용은 모델별 token, subagent별 token, 경과 시간으로 본다. 필요한 승인과 완료 기준 대비 마지막 검사 한 번은 과한 구조가 아니다.
3. **사용자 개입.** 첫 요청 뒤의 `USER` 줄마다 이유(정정, 승인, 방향 전환, 추가 요청, 막힘 해소)를 붙이고 횟수를 센다. 정정과 막힘 해소는 skill이 막을 수 있었는지 본다.
4. **나눈 판단.** plan의 Decisions에 남은 나누기 판단(task, 형태, 이유)마다 실제 결과를 붙인다: 비용, 재작업, 검사에서 나온 문제, 목적이 제대로 넘어갔는지(worker가 문구에 매달린 흔적, 보고의 "지시와 다르게 판단한 곳"). 기록 없이 한 위임과, 신호가 있었는데 나누지 않은 곳도 적는다. `delegation.md`의 어느 경우가 들어맞았고 어느 경우가 틀렸는지, 맞는 경우가 없어 다른 이유로 나눈 것이 있었는지 정리한다. coordinator가 직접 한 task는 따로 본다: 그 뒤 coordinator의 판단이 앞 단계의 잔여물에 끌려갔거나 goal을 놓친 흔적(사용자 정정, 되돌림)이 있는지. `delegation.md` "coordinator가 직접 하는 일"의 가정을 확인하는 항목이다.
5. **수정 제안.** 1~4에서 나온 것만 적는다. 고칠 문서(SKILL.md 또는 `delegation.md`)와 조항, 바꿀 내용, 그랬다면 어느 줄의 일이 어떻게 달라졌을지. 조항을 더하는 것보다 빼거나 줄이는 제안을 먼저 검토한다.

plan 파일이 없거나 coordinator를 쓰지 않은 세션이면 그렇다고 먼저 밝히고 invariant 대조는 하지 않는다. 그때는 2와 3, 그리고 coordinator가 있었다면 달라졌을 지점만 보고한다.
