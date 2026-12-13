# 예시: 거래 내역 CSV 내보내기

가상의 작업 하나가 QUA를 처음부터 끝까지 지나는 모습이다. 가계부 웹앱 ledger에 "거래 내역 CSV 내보내기"를 넣는 작업이고, 앱, 날짜, commit, 검사 지적은 지어냈다. QUA 쪽 규칙은 이 저장소의 `skills/`를 따른다.

| 파일 | 무엇 |
|---|---|
| `index.html` | 요청부터 main merge, 출시, retro까지 15단계를 lane 도식과 단계별 설명으로 보여 준다. 각 단계에 QUA의 계층과 invariant가 어떻게 대응하는지, QUA가 정하지 않는 곳이 어디인지 적었다. 브라우저로 연다. |
| `20261213-csv-export.md` | 작업이 끝났을 때의 plan 파일. coordinator만 쓴다. |
| `20261213-csv-export.T2.md` | T2 검사 worker에게 넘긴 brief. worker가 받는 유일한 입력이다. |

`index.html`의 "끝났을 때 남는 파일 두 개" 칸은 위 두 파일과 같은 내용이다.

실제 run에서는 plan과 brief가 저장소 안이 아니라 `~/.local/state/qua/<project>/`에 쌓인다(이 예시라면 `~/.local/state/qua/ledger/`). 여기 둔 건 견본이라서다.
