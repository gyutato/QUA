# ATM

agent에게 맡기는 작업이 항상 같은 틀을 거치게 하는 환경이다. coordinator가 작업을 받아 plan을 세우고, context를 효율적으로 유지하도록 필요할 때 worker에게 나눠 맡기며, 끝난 작업은 만들지 않은 쪽이 검사하게 한다.

## 구성

다섯 계층으로 나뉜다. 작업 하나는 아래처럼 계층을 지나고, 평가 결과는 사용자 승인을 거쳐 정책으로 돌아간다.

```
사용자 요청
  │
  ▼
[기본 경로]  모든 작업을 coordinator로 보낸다
  │
  ▼
[정책]       불변식 9개: 무엇이 성립해야 하나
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
[평가]       timeline.py → retro 보고 → SKILL.md 수정 제안
  │
  │  사용자 승인
  └────────► [정책]으로 돌아간다 (loop)
```

harness를 바꿀 때 그대로 쓰는 것과 다시 쓰는 것은 이렇게 나뉜다.

```
harness 독립: Claude Code를 바꿔도 그대로 쓴다
  정책        skills/coordinator/SKILL.md 불변식, delegation.md
  상태        ~/.local/state/atm/<project>/ 의 plan과 brief
  평가(판단)  skills/retro/SKILL.md
──────────────────────────────────────────────────────────
harness 의존: 바꿀 때 다시 쓴다
  실행        SKILL.md의 "Worker 실행" 섹션
  기본 경로   ~/.claude/CLAUDE.md 한 줄, skills symlink
  평가(입력)  skills/retro/scripts/timeline.py
```

계층별 현재 상태는 [#6](https://github.com/gyutato/ATM/issues/6)과 milestone에서 추적한다. GitHub issue는 이 계층에 속하지 않는다. 작업별 plan은 상태 계층에, ATM 자체의 개발 진행은 issue에 둔다.

## 설계 원칙

- 불변식만 정하고 방법은 모델에게 맡긴다. 절차를 촘촘히 강제하지 않는다.
- 특정 개발 방법론(TDD 등)을 강제하지 않는다. 검증 방법은 task마다 plan에 정한다.
- 역할을 미리 나눠 배정하지 않는다. 일의 양이 많거나 설계, 구현, 검증처럼 목적이 다른 사고가 섞일 때, context를 나누는 편이 나으면 그때 나눈다.
- harness가 바뀌어도 정책과 상태는 그대로 쓴다. 바꾸는 건 "Worker 실행" 섹션, 기본 경로, `timeline.py`뿐이다.
- 이미 있는 도구로 되는 건 만들지 않는다.

## 설치

저장소 최상위에서:

```sh
ln -s "$PWD/skills/coordinator" ~/.claude/skills/coordinator
ln -s "$PWD/skills/retro" ~/.claude/skills/retro
```

모든 작업에 기본으로 적용하려면 `~/.claude/CLAUDE.md`에 한 줄을 더한다.

```markdown
- 작업을 받으면 coordinator skill을 따른다.
```

## 진행 상황

운영 방침과 단계(milestone)는 [#6](https://github.com/gyutato/ATM/issues/6)에 정리되어 있다.

## 출처

이 저장소는 rex-teams 사본으로 시작했고, 2026-12-10에 걷어냈다. 원본은 upstream과 이 저장소의 첫 커밋(`459de2d`)에 있다.
