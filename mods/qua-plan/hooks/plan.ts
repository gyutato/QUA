import type { Plan, Task } from '../types'

const cellsOf = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map(cell => cell.trim().replaceAll('\\|', '|'))

/** plan 파일의 본문을 읽는다. 열은 순서가 아니라 머리글 이름으로 찾는다. */
export const parsePlan = (text: string): Plan => {
  const lines = text.split('\n')
  const head = lines.findIndex(line => /^\|\s*id\s*\|/.test(line))
  const columns = head < 0 ? [] : cellsOf(lines[head] ?? '')
  const tasks: Task[] = []

  for (const line of head < 0 ? [] : lines.slice(head + 1)) {
    if (!line.startsWith('|')) break
    if (/^[|\s:-]+$/.test(line)) continue

    const cells = cellsOf(line)
    const cell = (name: string) => cells[columns.indexOf(name)] ?? ''
    const id = cell('id')
    const about = lines.find(one => one.startsWith(`- ${id}:`)) ?? ''

    tasks.push({
      id,
      // 초기 plan은 kind 대신 role이라고 적었다.
      kind: cell('kind') || cell('role'),
      depends: cell('depends').replace(/^-$/, ''),
      gate: cell('gate'),
      status: cell('status'),
      worker: cell('worker'),
      about: about.slice(id.length + 3).trim().replaceAll('`', '').slice(0, 200),
    })
  }

  return {
    title: lines.find(line => line.startsWith('# '))?.slice(2).trim() ?? '',
    status: /^status:\s*(\w+)/m.exec(text)?.[1] ?? '',
    tasks,
  }
}

/** 글에 나온 plan 파일 이름들. `<slug>.T1.md` 같은 brief와 산출물은 뺀다. */
export const planNamesIn = (text: string) => [
  ...new Set(
    (text.match(/\d{8}-[^\s"'`/\\*?$(){}<>|;&=,]+?\.md(?![\w.])/g) ?? []).filter(
      name => !name.slice(0, -'.md'.length).includes('.'),
    ),
  ),
]
