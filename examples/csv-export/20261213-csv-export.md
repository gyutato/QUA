# 거래 내역 CSV 내보내기
status: done           # draft → approved (사용자 승인 후) → done | dropped
goal: 거래 목록 화면에서 지금 보고 있는 필터의 거래를 CSV로 내려받게 하고, 이번 MVP에 넣는다(main에 합친다). 출시(배포)는 이 goal에 넣지 않는다.
repo: /home/me/ledger    base: 3f2a9c1

| id | kind   | depends | gate | status | worker      | evidence |
|----|--------|---------|------|--------|-------------|----------|
| T1 | dev    | -       |      | done   | coordinator | `make test` 41 passed. 화면에서 받은 파일 첫 3바이트 `EF BB BF`. 필터(2026-11, 식비) 결과 12건과 CSV 12줄 일치 |
| T2 | verify | T1      | user | done   | subagent    | pass with issues: 기준 1~3 PASS, 4 FAIL(금액의 천 단위 쉼표로 열이 밀림). 금액을 숫자로 바꾼 뒤 `make test` 42 passed. 사용자 확인 |

## 완료 기준
- goal: 거래 목록 화면의 버튼으로 지금 필터의 거래가 CSV로 받아지고, 엑셀에서 한글이 깨지지 않으며, main에 들어간다. 확인은 T2 검사 결과와 main의 commit으로 한다. (사용자 승인)
- T1: `GET /transactions/export.csv`가 화면 필터를 query로 받아 UTF-8 BOM이 붙은 CSV를 돌려주고, 목록 화면에 버튼이 있다. 테스트(BOM, 필터 반영, 빈 목록)가 통과한다. 확인은 `make test`와 화면에서 직접 받은 파일로 한다.
- T2: 만들지 않은 fresh context가 목적, goal 완료 기준, diff만 받아 검사하고, 사용자가 그 결과를 확인한다.

## Decisions
- 2026-12-13 사용자가 정할 결정 두 개를 승인 요청에 올렸다: 엑셀 호환을 위한 UTF-8 BOM, 내보낼 범위(전체 또는 지금 필터).
- 2026-12-13 사용자 승인: "ㅇㅇ BOM 넣고, 지금 보고 있는 필터 기준으로." status를 approved로 바꾼다.
- 2026-12-13 조사는 직접: 읽을 것이 몇 파일이다(delegation.md "많이 읽고 조금 가져오는 일"의 반대 신호).
- 2026-12-13 T1은 직접: 설계가 짧고 분명하다(delegation.md "설계에서 구현으로"의 반대 신호).
- 2026-12-13 T2는 subagent: delegation.md "끝난 작업의 검사". brief는 `20261213-csv-export.T2.md`.
- 2026-12-13 T2 판정 pass with issues. 기준 4 FAIL: 금액에 천 단위 쉼표가 들어가 일부 줄의 열이 밀린다. 목적에 비춰 걸리는 점: 거래가 수만 건이면 한 번에 메모리에 올린다.
- 2026-12-13 지적 반영: 금액을 숫자 그대로 쓰고 그 경우의 테스트를 더했다. 고친 범위가 한 함수라 fresh 검사를 다시 띄우지 않고 테스트 결과를 증거로 둔다. 메모리 문제는 MVP 규모(사용자당 거래 수천 건)에서는 남은 위험으로 둔다.
- 2026-12-13 사용자 확인(T2): "확인. 머지해줘." T2를 done으로 바꾼다.
- 2026-12-13 csv-export를 main에 합치고 push했다(main 7c41e0d). goal 완료 기준을 채웠으니 plan을 done으로 바꾼다.
