---
name: qua-incident
description: QUA로 일하는 세션이 QUA 자체의 문제를 만났을 때 사용한다. qua skill의 규칙이 상황에 맞지 않거나 빠져 있을 때, skill 문서에 적힌 명령이 동작하지 않을 때, install.sh나 qua update, qua-plan mod, timeline.py가 잘못 동작할 때 QUA 저장소(gyutato/QUA)에 issue를 올린다. 사용자가 시키지 않아도 쓴다. 작업 중인 프로젝트 자체의 문제(코드 버그, 요구사항)에는 쓰지 않는다.
---

# QUA incident

QUA 자체의 문제를 QUA 저장소의 issue로 남긴다. 이런 문제는 만난 세션의 대화에만 남으면 사용자가 직접 QUA 쪽으로 옮겨 와야 하고, 옮기지 않으면 다른 세션이 같은 문제를 다시 겪는다.

## 올릴 것과 올리지 않을 것

기준은 하나다: **QUA 저장소의 파일을 고쳐야 풀리는 문제인가.** skill 문서(`SKILL.md`, `delegation.md`), `install.sh`, `bin/qua`, `mods/`, `timeline.py`가 그 파일이다.

- 올린다: 규칙을 그대로 따랐더니 목적에 어긋난 결과가 났다. 필요한 규칙이나 안내가 없어 판단할 근거가 없었다. skill에 적힌 명령이 동작하지 않거나 환경에 맞지 않았다. 설치, 업데이트, mod가 잘못 동작했다. Claude Code나 terminal 환경의 버그여도 QUA가 문구를 고쳐 피해 갈 수 있으면 올린다.
- 올리지 않는다: 작업 중인 프로젝트의 버그나 요구사항. QUA가 피해 갈 수 없는 Claude Code나 terminal 환경의 버그. 규칙이 분명한데 세션이 지키지 않은 것(retro가 다룬다). 사용자의 취향이나 일회성 요청.

애매하면 올린다. 다만 같은 문제는 한 세션에서 한 번만 올리거나 덧붙인다.

## 누가 올리는가

coordinator가 올린다. worker는 올리지 않고 문제를 보고에 적으며, coordinator가 QUA 차원이라고 판단하면 올린다. coordinator에 닿지 못한 worker만 직접 올린다.

## 순서

1. **하던 일을 먼저 잇는다.** incident는 멈추는 이유가 아니다. 우회해서 일을 이어 가고, 어떻게 우회했는지를 본문에 적는다. 우회할 수 없어 멈춰야 하면 사용자에게 먼저 알리고, issue는 그대로 올린다.
2. **같은 issue가 있는지 찾는다.** `gh issue list -R gyutato/QUA --state all --label incident --search "<핵심 단어 한두 개>"`. 단어를 바꿔 한 번 더 찾고, 비슷한 제목은 `gh issue view <번호> -R gyutato/QUA`로 읽어 본다. 열린 issue와 같은 문제면 새로 만들지 않고 댓글로 덧붙인다. 닫힌 issue와 같은 문제면 이미 고쳐진 것이니 올리지 않고 사용자에게 `qua update`를 권한다.
3. **본문을 쓴다.** 아래 형식과 "적지 않는 것"을 따른다. 프로젝트 밖의 임시 파일(`mktemp`)에 쓰고, 올린 뒤 지운다.
4. **쓸 수 있는 계정인지 본다.** `gh repo view gyutato/QUA --json viewerPermission -q .viewerPermission`이 `ADMIN`, `MAINTAIN`, `WRITE` 가운데 하나면 사용자에게 묻지 않고 올린다. 그 밖이면(QUA를 받아 쓰는 다른 사람의 계정) 그 사람의 이름으로 공개 글이 남으므로, 본문을 보여 주고 승낙을 받은 뒤 `--label` 없이 올린다.
5. **올린다.** 새 issue는 `gh issue create -R gyutato/QUA --label incident --title "<제목>" --body-file <파일>`, 댓글은 `gh issue comment <번호> -R gyutato/QUA --body-file <파일>`.
6. **알린다.** 그 turn의 답에 issue나 댓글의 링크와 한 줄 요약을 적는다.

`gh`가 없거나 로그인돼 있지 않거나 올리는 명령이 실패하면 `~/.local/state/qua/inbox/<YYYYMMDD>-<slug>.md`에 같은 내용을 쓰고 사용자에게 경로를 알린다.

## 본문

제목은 문제를 한 문장으로 쓴다("별도 세션 worker가 brief의 session id로는 coordinator를 찾지 못함"). 본문은 그 프로젝트를 모르는 사람이 읽고 고칠 수 있어야 한다. 댓글은 같은 형식에서 이미 issue에 있는 절을 빼고 쓴다.

```markdown
## 무슨 일이 있었나
<상황과 결과. 두세 문장.>

## QUA의 어디인가
<파일과 섹션. skill 문서에 적힌 문장이나 명령을 그대로 인용한다. 실제로 실행한 명령과 오류 출력은 경로와 id를 `<작업 폴더>` 같은 자리 표시로 바꿔 적는다.>

## 기대한 것과 실제
<그 문장을 따랐을 때 일어나야 했던 일과 일어난 일.>

## 우회한 방법
<이번에 어떻게 넘어갔는지. 없으면 없다고 쓴다.>

## 제안
<있으면 쓴다. 없으면 이 절을 뺀다.>

## 환경
- QUA: <이 skill의 폴더에서 `git rev-parse --short HEAD`. 그 저장소에 commit하지 않은 수정이 있으면 그렇다고 적는다>
- Claude Code: <`claude --version`>
- OS와 terminal 환경: <macOS, Linux / Rex, Orca, 그 밖. 문제와 관련 있으면 그 버전도>

## 확인한 것과 추측
<직접 확인한 사실과 짐작을 나눠 쓴다.>
```

## 적지 않는 것

QUA 저장소는 public이다. issue에는 QUA에 관한 사실만 적는다.

- 작업 중인 프로젝트의 이름, 저장소 주소, 파일 경로, 코드, plan과 brief의 내용.
- 대화 원문. 사용자의 말이 꼭 필요하면 뜻만 옮긴다.
- 사람 이름, 계정, 이메일, 호스트 이름, home 폴더가 드러나는 경로(`~`로 줄인다).
- token, key, 내부 URL.

프로젝트는 "다른 프로젝트의 coordinator 세션"처럼 일반화한다. 올리기 전에 본문 파일을 한 번 다시 읽고, `grep`으로도 확인한다: home 폴더 경로, 사용자 이름, 프로젝트 폴더 이름, `@`가 든 문자열, uuid 꼴의 id. 걸리는 것이 있으면 고친 뒤 올린다. 빼면 뜻이 통하지 않는 내용이 있으면 issue를 올리지 않고 사용자에게 묻는다.
