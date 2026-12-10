# ATM

agent에게 맡기는 작업이 항상 같은 틀을 거치게 하는 환경이다. coordinator가 작업을 받아 plan을 세우고, 설계, 구현, 검증을 서로 독립된 worker에게 맡겨 조율한다.

## 구성

| 계층 | 위치 | harness 의존 |
|---|---|---|
| 정책 | `skills/coordinator/SKILL.md`의 불변식 | 없음 |
| 상태 | plan 파일, `~/.local/state/atm/<project>/` (plain markdown) | 없음 |
| 실행 | `SKILL.md`의 "Worker 실행" 섹션 | 있음 (현재 Claude Code) |
| 기본 경로 | `~/.claude/CLAUDE.md`의 한 줄 | 있음 (현재 Claude Code) |

## 설계 원칙

- 불변식만 정하고 방법은 모델에게 맡긴다. 절차를 촘촘히 강제하지 않는다.
- 특정 개발 방법론(TDD 등)을 강제하지 않는다. 검증 방법은 task마다 plan에 정한다.
- harness가 바뀌어도 정책과 상태는 그대로 쓴다. 바꾸는 건 "Worker 실행" 섹션과 기본 경로뿐이다.
- 이미 있는 도구로 되는 건 만들지 않는다.

## 설치

저장소 최상위에서:

```sh
ln -s "$PWD/skills/coordinator" ~/.claude/skills/coordinator
```

모든 작업에 기본으로 적용하려면 `~/.claude/CLAUDE.md`에 한 줄을 더한다.

```markdown
- 작업을 받으면 coordinator skill을 따른다.
```

## 진행 상황

- [x] coordinator skill 초안
- [ ] 실제 작업으로 검증: 작은 작업 1개, 중간 규모 작업 1개
- [ ] 기본 경로 연결
- [ ] (선택) 다른 CLI를 worker로 섞는 실험. 검증 worker를 `codex exec`로 돌려 보는 것부터 시작하고, 대화형 worker가 필요해지면 upstream [rex-teams](https://github.com/campfireshuffle/rex-teams)를 설치한다.

## 출처

이 저장소는 rex-teams 사본으로 시작했고, 2026-12-10에 걷어냈다. 원본은 upstream과 이 저장소의 첫 커밋(`459de2d`)에 있다.
