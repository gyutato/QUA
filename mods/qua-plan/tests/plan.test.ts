import { expect, test } from 'claude-code/testing'

import { parsePlan, planNamesIn } from '../hooks/plan'
import { parentIn, rowsOf } from '../hooks/register'
import { barOf, spanOf, workIndexOf } from '../hooks/view'

test('머리글 이름으로 열을 찾고, 예전 role 머리글과 evidence의 \\|를 읽는다', () => {
  const plan = parsePlan(
    [
      '# 제목',
      'status: approved   # 주석',
      '',
      '| id | role | status | gate | depends | worker | evidence |',
      '|----|:-----|--------|------|---------|--------|----------|',
      '| T1 | dev | done | | - | coordinator | `grep a\\|b` 통과 |',
      '| T2 | verify | running | user | T1 | subagent | |',
      '',
      '## 완료 기준',
      '- T2: `x`를 확인한다.',
    ].join('\n'),
  )

  expect(plan.title).toBe('제목')
  expect(plan.status).toBe('approved')
  expect(plan.tasks.map(task => task.kind)).toEqual(['dev', 'verify'])
  expect(plan.tasks[0]?.depends).toBe('')
  expect(plan.tasks[1]).toEqual({
    id: 'T2',
    kind: 'verify',
    depends: 'T1',
    gate: 'user',
    status: 'running',
    worker: 'subagent',
    about: 'x를 확인한다.',
  })
})

test('표가 없거나 깨져도 던지지 않는다', () => {
  expect(parsePlan('')).toEqual({ title: '', status: '', tasks: [] })
  expect(parsePlan('| id |\n| T1').tasks[0]?.status).toBe('')
})

test('명령에서 plan 이름만 찾고 brief는 뺀다', () => {
  expect(
    planNamesIn("cd ~/x && sed -i 's/a/b/' 20261217-a-b.md && cat 20261217-a-b.T1.md /q/20261210-다른.md *.md"),
  ).toEqual(['20261217-a-b.md', '20261210-다른.md'])
})

const derived = (sessions: unknown[]) => JSON.stringify({ type: 'derived-from', sessions })

test('부모는 마지막으로 이어받은 세션이고, 없으면 자신을 띄운 세션이다', () => {
  const shell = { id: 'shell', via: 'subprocess', started: 'me' }

  expect(parentIn(derived([shell, { id: 'old', via: 'fork' }, { id: 'up', via: 'background' }, shell]), 'me')).toBe('up')
  expect(parentIn(derived([shell]), 'me')).toBe('shell')
  expect(parentIn(derived([{ id: 'shell', via: 'subprocess', started: 'up' }]), 'me')).toBe('')
  expect(parentIn(`${derived([{ id: 'me', via: 'compact' }])}\n{깨진`, 'me')).toBe('')
})

test('갈라진 것은 그때 하던 작업 아래에 둔다', () => {
  const works = [
    { title: 'a', startedAt: 10 },
    { title: 'b', startedAt: 20 },
  ]
  const at = (startedAt: number) =>
    workIndexOf(works, { startedAt })

  expect([at(5), at(15), at(25)]).toEqual([0, 0, 1])
})

test('진행 막대는 task마다 한 칸이고 폭을 넘지 않는다', () => {
  const tasks = (count: number) =>
    Array.from({ length: count }, (_, at) => ({
      id: `T${at}`, kind: '', depends: '', gate: '', status: at === 0 ? 'done' : 'pending', worker: '', about: '',
    }))
  const widthOf = (count: number, room: number) =>
    barOf(tasks(count), room).map(cell => cell.cells).join(' ').length

  expect(barOf(tasks(3), 44).map(cell => cell.status)).toEqual(['done', 'pending', 'pending'])
  for (const count of [1, 3, 18, 60]) {
    expect(widthOf(count, 40) <= 40).toBe(true)
  }
})

test('경과 시간', () => {
  expect([0, 5, 65, 1500].map(minutes => spanOf(minutes * 60_000))).toEqual(['<1m', '5m', '1h 5m', '1d 1h'])
})

test('시각이 없는 transcript 줄은 읽지 않는다', () => {
  const content = [{ type: 'tool_use', name: 'Agent', id: 'c1' }]
  const lines = [
    { type: 'assistant', timestamp: '2026-01-01T00:00:01.000Z', message: { content } },
    // 같은 호출이 시각 없이 한 번 더 적힌 줄. 읽으면 언제 일인지 모르는 항목이 생긴다.
    { type: 'api-request-blob', message: { content } },
  ]

  expect(rowsOf(lines.map(line => JSON.stringify(line)).join('\n')).map(row => row.at)).toEqual([
    Date.parse('2026-01-01T00:00:01.000Z'),
  ])
})
