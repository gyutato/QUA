# QUA

사용자가 QUA로 진행하기로 한 작업이 항상 같은 틀을 거치게 하는 환경이다. coordinator가 작업을 받아 plan을 세우고, context를 효율적으로 유지하도록 필요할 때 worker에게 나눠 맡기며, 끝난 작업은 만들지 않은 쪽이 검사하게 한다.

## 설치

```sh
git clone https://github.com/gyutato/QUA.git ~/.qua && sh ~/.qua/install.sh
```

`~/.qua`에 받는다. 원본의 수정을 받아 오려면 `qua update`를 실행한다. 무엇이 설치되는지, 다른 위치에 받는 법, 업데이트가 하는 일은 [`INSTALL.md`](INSTALL.md)에 있다.

## 구성

다섯 계층으로 나뉜다. 작업 하나는 아래처럼 계층을 지나고, 평가 결과는 사용자 승인을 거쳐 정책으로 돌아간다.

```
사용자 요청
  │
  ▼
[기본 경로]  사소하지 않은 작업이면 세션마다 한 번 묻고, 승낙하면 coordinator로 보낸다
  │
  ▼
[정책]       invariant 9개: 무엇이 성립해야 하나
             delegation.md: 언제 context를 나누나
  │
  │  coordinator가 plan을 쓰고 task를 연다
  ▼
[상태]       plan 파일: task 표(depends, gate, status, worker, evidence),
             완료 기준, Decisions
             brief 파일: worker가 받는 유일한 입력
  │                                   ▲
  │ brief 경로                        │ 보고 (plan에는 coordinator만 쓴다)
  ▼                                   │
[실행]       subagent, 별도 세션 worker ┘
  │
  │  Claude Code가 transcript를 남긴다
  ▼
[평가]       timeline.py → retro 보고 → SKILL.md, delegation.md 수정 제안
  │
  │  사용자 승인
  └────────► [정책]으로 돌아간다 (loop)
```

QUA는 agent를 역할별 직원을 두고 사용자가 그 역할을 관리하는 회사가 아니라, 필요할 때 능력을 배치하는 운영체제처럼 만들려고 한다. QUA를 운영체제에 빗대면 이렇게 대응한다.

| 운영체제 | QUA |
|---|---|
| shell, 하나의 입구 | 기본 경로 |
| scheduler 정책 | 정책: invariant, `delegation.md` |
| process table | 상태: plan의 task 표와 `worker` 칸 |
| fork, wait, 결과 수거 | 실행: subagent, 별도 세션 worker, 보고 |
| 끝난 process 회수 | 실행: task가 끝나면 worker를 닫는다 |
| 공유 library | skills: coordinator와 worker가 같은 skill을 쓴다 |
| profiling | 평가: retro |

harness를 바꿀 때 그대로 쓰는 것과 다시 쓰는 것은 이렇게 나뉜다.

```
harness 독립: Claude Code를 바꿔도 그대로 쓴다
  정책        skills/qua/SKILL.md invariant, delegation.md
  상태        ~/.local/state/qua/<project>/ 의 plan과 brief
  평가(판단)  skills/qua-retro/SKILL.md
──────────────────────────────────────────────────────────
harness 의존: 바꿀 때 다시 쓴다
  실행        SKILL.md의 "Worker 실행" 섹션
  기본 경로   ~/.claude/CLAUDE.md 한 줄, skills symlink, install.sh
  평가(입력)  skills/qua-retro/scripts/timeline.py
  표시        mods/qua-plan (Claude Code mod)
```

표시는 상태를 읽어 보여 주기만 하고 없어도 QUA는 돈다. [`mods/qua-plan`](mods/qua-plan/)은 세션 경로와 ID, 작업내역, plan의 task 상태를 coordinator 세션의 오른쪽 pane에 띄운다. 설치법은 [`INSTALL.md`](INSTALL.md#세션-상태-pane)에 있다.

작업 한 건이 이 계층을 요청부터 merge, retro까지 어떻게 지나는지는 [`examples/csv-export/`](examples/csv-export/)의 가상 시나리오에 있다. 단계별 도식 페이지와, 끝났을 때 남는 plan과 brief 견본이 함께 있다.

계층별 현재 상태는 [#6](https://github.com/gyutato/QUA/issues/6)과 milestone에서 추적한다. 일하던 세션이 QUA 자체의 문제를 만나면 [`skills/qua-incident`](skills/qua-incident/SKILL.md)로 이 저장소에 `incident` label을 붙인 issue를 올린다. GitHub issue는 이 계층에 속하지 않는다. 작업별 plan은 상태 계층에, QUA 자체의 개발 진행은 issue에 둔다.

## 설계 원칙

- invariant만 정하고 방법은 모델에게 맡긴다. 절차를 촘촘히 강제하지 않는다.
- 특정 개발 방법론(TDD 등)을 강제하지 않는다. 검증 방법은 task마다 plan에 정한다.
- worker는 직원이 아니라 process다. 사람은 한 사람의 능력이 한정돼 있어서 직무로 일을 나누지만, 모델 하나는 설계도 구현도 검증도 한다. 모델의 한계는 능력보다 context다. 그래서 역할을 미리 나눠 배정하지 않는다. 일의 양이 많거나 설계, 구현, 검증처럼 목적이 다른 사고가 섞여 context를 나누는 편이 나을 때, 그 작업만 맡는 worker를 띄우고 끝나면 닫는다.
- 전문성은 agent가 아니라 skill에 둔다. 어떤 일의 노하우가 필요해지면 그 일을 맡는 agent를 정의하지 않고, 어느 세션이든 불러 쓰는 skill로 만든다.
- 넘길 때는 목적을 먼저 넘긴다. 역할을 주면 정체성이 무엇을 중요하게 볼지를 어느 정도 대신 정해 주지만, 작업 단위로 넘기면 받는 쪽이 가진 맥락은 넘겨받은 문서뿐이고 판단 기준을 줄 수 있는 건 목적뿐이다. 왜 하는지 모르면 문구를 글자 그대로 지키는 것 말고는 할 수 있는 게 없고, 그러면 상황에 맞게 판단하라고 작업 단위로 나눈 이유가 사라진다.
- 사용자는 goal과 그 완료 기준, 사용자가 정할 결정을 승인하고, 어떻게 나눌지는 coordinator가 정한다. 그 판단은 plan에 남겨 retro로 평가한다.
- harness가 바뀌어도 정책과 상태는 그대로 쓴다. 바꾸는 건 "Worker 실행" 섹션, 기본 경로, `timeline.py`, `mods/`뿐이다.
- 이미 있는 도구로 되는 건 만들지 않는다.

## 진행 상황

운영 방침과 단계(milestone)는 [#6](https://github.com/gyutato/QUA/issues/6)에 정리되어 있다.

## 출처

이 저장소는 rex-teams 사본으로 시작했고, 2026-12-10에 걷어냈다. 원본은 upstream과 이 저장소의 첫 커밋(`459de2d`)에 있다.

worker를 역할이 아니라 process로 보는 관점과 운영체제 비유는 [Cassiel Cai의 글](https://x.com/x_cassielcai/status/2130897804314775695)에서 가져왔다.
