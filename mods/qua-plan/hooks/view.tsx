import type { ElementTable, RenderSurface } from 'claude-code'

import type { Branch, Here, Plan, PlanMark, Task, Work } from '../types'

/** 카드의 테두리와 안쪽 여백이 차지하는 칸. */
const CARD_EDGES = 4

/** 구역마다 색 하나(coral, lavender, mint), 상태마다 색 하나. 나머지 글자는 text와 muted뿐이다. */
export const PALETTES = {
  dark: {
    coral: '#E8916F',
    lavender: '#B1B9F9',
    mint: '#89F0CB',
    amber: '#F2C879',
    red: '#F7768E',
    text: '#E8E9F7',
    muted: '#8B8FB3',
    line: '#4A4E69',
    ink: '#1A1A2E',
  },
  light: {
    coral: '#B5532F',
    lavender: '#5769F7',
    mint: '#0B7A5E',
    amber: '#8F5E15',
    red: '#B3344C',
    text: '#24243A',
    muted: '#666988',
    line: '#B9BCD0',
    ink: '#FFFFFF',
  },
} as const

export type Scheme = keyof typeof PALETTES

export const schemeOf = (theme: unknown): Scheme =>
  typeof theme === 'string' && theme.startsWith('light') ? 'light' : 'dark'

type Colors = (typeof PALETTES)[Scheme]

const lookOf = (status: string, colors: Colors): { mark: string; color: string } => {
  if (status === 'done') return { mark: '✓', color: colors.mint }
  if (status === 'running') return { mark: '●', color: colors.amber }
  if (status === 'blocked') return { mark: '◆', color: colors.red }
  if (status === 'lost') return { mark: '?', color: colors.red }
  if (status === 'failed') return { mark: '✗', color: colors.red }

  return { mark: '○', color: colors.muted }
}

/** 어느 작업 중에 갈라졌는지: 그 전에 시작한 작업 가운데 마지막. */
export const workIndexOf = (list: readonly Work[], branch: { startedAt: number }) =>
  Math.max(0, list.findLastIndex(one => one.startedAt <= branch.startedAt))

export const spanOf = (ms: number) => {
  const minutes = Math.max(0, Math.floor(ms / 60_000))
  if (minutes < 1) return '<1m'
  if (minutes < 60) return `${minutes}m`
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`

  return `${Math.floor(minutes / 1440)}d ${Math.floor((minutes % 1440) / 60)}h`
}

/** task마다 한 칸인 진행 막대. `room`에 못 들어가면 끝난 비율로 줄인다. */
export const barOf = (tasks: readonly Task[], room: number) => {
  const count = Math.min(tasks.length, Math.max(1, Math.floor((room + 1) / 2)))
  const width = Math.floor((room + 1) / Math.max(1, count)) - 1

  return tasks.slice(0, count).map((task, at) => ({
    status: tasks.length > count ? ((at + 1) / count <= doneOf(tasks) / tasks.length ? 'done' : 'pending') : task.status,
    cells: '━'.repeat(Math.max(1, width)),
  }))
}

const doneOf = (tasks: readonly Task[]) => tasks.filter(task => task.status === 'done').length

export type View = {
  here: Here
  home: string
  isBusy: boolean
  works: readonly Work[]
  branches: readonly Branch[]
  plan: Plan | null
  now: number
  columns: number
  scheme: Scheme
  /** 갈라진 세션을 새 tab에서 이어 연다. tab을 열 수 없는 terminal 환경이면 없다. */
  onOpen?: (branch: Branch, surface: RenderSurface | undefined) => Promise<unknown>
  /** 이 세션이 plan을 쓰는 coordinator인지. 분기한 세션은 plan을 물려받아 보여 주지만 coordinator가 아니다. */
  isCoord: boolean
  /** 지금 plan의 경로. 없으면 ''. */
  planPath: string
  planMarks: readonly PlanMark[]
  /** plan이나 brief 파일을 연다. */
  onPlan: (path: string, surface: RenderSurface | undefined) => Promise<unknown>
}

export const draw = ({ Box, Text, Button }: Pick<ElementTable, 'Box' | 'Text' | 'Button'>, view: View) => {
  const { here, home, isBusy, works, branches, plan, now, columns, onOpen, onPlan, isCoord, planPath, planMarks } = view
  const colors = PALETTES[view.scheme]
  const path = home !== '' && (here.cwd === home || here.cwd.startsWith(`${home}/`)) ? `~${here.cwd.slice(home.length)}` : here.cwd
  const busy = lookOf(isBusy ? 'running' : 'idle', colors)
  const tasks = plan?.tasks ?? []

  // 왼쪽은 폭에 맞춰 잘리고 오른쪽은 늘 다 보이는 한 줄.
  const row = (left: JSX.Element, right?: JSX.Element) => (
    <Box flexDirection="row" justifyContent="space-between" columnGap={1}>
      <Box flexShrink={1}>{left}</Box>
      {right !== undefined && <Box flexShrink={0}>{right}</Box>}
    </Box>
  )

  const card = (color: string, children: JSX.Children) => (
    <Box flexDirection="column" borderStyle="round" borderColor={color} paddingX={1}>
      {children}
    </Box>
  )

  const trunk = <Text color={colors.lavender}>│</Text>

  // git log --graph처럼 최신이 위다. 갈라진 것은 그때 하던 작업 바로 위 줄기에 붙는다.
  const branchRows = (index: number) => {
    const own = branches.filter(branch => workIndexOf(works, branch) === index).toReversed()

    return own.length === 0
      ? []
      : [
          ...own.map(branch => {
            const look = lookOf(branch.status, colors)
            const lane = branch.kind === 'agent' ? colors.mint : colors.coral

            return row(
              <Text wrap="truncate-end" color={branch.status === 'running' ? colors.text : colors.muted}>
                {trunk}
                <Text color={look.color}>{` ${look.mark}`}</Text>
                {` ${branch.title || '(작업 이름 없음)'}`}
              </Text>,
              // 돌고 있는 세션을 또 열면 같은 세션이 두 군데서 돈다.
              branch.kind === 'session' && branch.status !== 'running' && onOpen !== undefined ? (
                <Button key={`open:${branch.id}`} plain onPress={press => onOpen(branch, press.surface)}>
                  <Text color={lane}>{`↗ ${branch.id.slice(0, 8)}`}</Text>
                </Button>
              ) : (
                <Text color={lane}>{branch.kind === 'agent' ? 'agent' : branch.id.slice(0, 8)}</Text>
              ),
            )
          }),
          <Text color={colors.lavender}>├─╯</Text>,
        ]
  }

  // plan을 쓰기 시작한 작업 아래에 경계를 둔다. 그 위가 그 plan의 일이다.
  const current = planMarks.find(mark => mark.path === planPath)
  const firstOfPlan = current === undefined ? 0 : workIndexOf(works, current)

  const markRows = (index: number) =>
    planMarks
      .filter(mark => workIndexOf(works, mark) === index)
      .toReversed()
      .flatMap(mark => {
        const isCurrent = mark === current

        return [
          trunk,
          row(
            <Text wrap="truncate-end" color={isCurrent ? colors.text : colors.muted}>
              <Text color={isCurrent ? colors.mint : colors.line}>◇ </Text>
              <Text backgroundColor={isCurrent ? colors.mint : colors.line} color={isCurrent ? colors.ink : colors.text}>
                {' plan '}
              </Text>
              {` ${isCurrent && plan !== null ? plan.title : mark.title}`}
            </Text>,
            <Button key={`plan:${mark.path}`} plain onPress={press => onPlan(mark.path, press.surface)}>
              <Text color={isCurrent ? colors.mint : colors.muted}>↗</Text>
            </Button>,
          ),
        ]
      })

  const workRow = (one: Work, index: number) => {
    const isHead = index === works.length - 1
    const isPast = index < firstOfPlan

    return (
      <Box flexDirection="column">
        {branchRows(index)}
        {row(
          <Text wrap="truncate-end" bold={isHead} color={isPast ? colors.muted : colors.text}>
            <Text color={isHead ? colors.amber : isPast ? colors.line : colors.lavender}>●</Text>
            {` ${one.title}`}
          </Text>,
          <Text color={colors.muted}>
            {isHead && <Text backgroundColor={colors.amber} color={colors.ink}>{' now '}</Text>}
            {` ${spanOf((works[index + 1]?.startedAt ?? now) - one.startedAt)}`}
          </Text>,
        )}
        {markRows(index)}
        {index > 0 && trunk}
      </Box>
    )
  }

  const taskRow = (task: Task) => {
    const look = lookOf(task.status, colors)
    const { brief } = task
    // brief는 worker에게 맡긴 task에만 있다.
    const briefLink = brief !== undefined && (
      <Button key={`brief:${task.id}`} plain onPress={press => onPlan(brief, press.surface)}>
        <Text color={colors.mint}>↗</Text>
      </Button>
    )

    if (task.status === 'done') {
      return row(
        <Text wrap="truncate-end" color={colors.muted}>
          <Text color={look.color}>{look.mark}</Text>
          {` ${task.id} ${task.kind}`}
        </Text>,
        briefLink || undefined,
      )
    }

    const notes = [task.depends !== '' && `← ${task.depends}`, task.worker].filter(Boolean).join(' · ')

    return (
      <Box flexDirection="column">
        {row(
          <Text wrap="truncate-end" color={colors.muted}>
            <Text color={look.color}>{look.mark}</Text>
            <Text bold color={colors.text}>{` ${task.id} ${task.kind}`}</Text>
            {notes !== '' && `  ${notes}`}
          </Text>,
          <Box flexDirection="row" columnGap={1}>
            <Text color={look.color}>
              {task.gate !== '' && (
                <Text backgroundColor={colors.lavender} color={colors.ink}>{` ${task.gate} `}</Text>
              )}
              {` ${task.status}`}
            </Text>
            {briefLink}
          </Box>,
        )}
        {task.about !== '' && (
          <Text wrap="truncate-end" color={colors.muted}>
            {`  ${task.about}`}
          </Text>
        )}
      </Box>
    )
  }

  return (
    <Box flexDirection="column">
      {card(
        colors.coral,
        <Box flexDirection="column">
          {row(
            <Text bold color={colors.coral} wrap="truncate-end">
              {`SESSION · ${path}`}
            </Text>,
            <Text color={busy.color}>
              {isCoord && <Text backgroundColor={colors.coral} color={colors.ink}>{' coord '}</Text>}
              {`${isCoord ? ' ' : ''}${busy.mark} ${isBusy ? 'working' : 'idle'}`}
            </Text>,
          )}
          <Text color={colors.muted}>{here.id}</Text>
        </Box>,
      )}

      {card(
        plan === null ? colors.line : colors.mint,
        <Box flexDirection="column">
          {row(
            plan === null ? (
              <Text bold color={colors.muted}>TODO</Text>
            ) : (
              <Button key="plan" plain onPress={press => onPlan(planPath, press.surface)}>
                <Text bold color={colors.mint}>{`TODO · ${plan.status} ↗`}</Text>
              </Button>
            ),
            plan === null ? undefined : (
              <Text color={colors.muted}>
                <Text bold color={colors.text}>{`${doneOf(tasks)}`}</Text>
                {`/${tasks.length}`}
              </Text>
            ),
          )}
          {plan === null && <Text color={colors.muted}>QUA plan을 쓰면 여기에 task가 뜹니다.</Text>}
          {plan !== null && (
            <Text wrap="truncate-end" color={colors.text}>
              {plan.title}
            </Text>
          )}
          {tasks.length > 0 && (
            <Text wrap="truncate-end">
              {barOf(tasks, columns - CARD_EDGES).map((cell, at) => (
                <Text color={cell.status === 'pending' ? colors.line : lookOf(cell.status, colors).color}>
                  {at === 0 ? cell.cells : ` ${cell.cells}`}
                </Text>
              ))}
            </Text>
          )}
          {tasks.map(taskRow)}
        </Box>,
      )}

      {card(
        colors.lavender,
        <Box flexDirection="column">
          {row(
            <Text bold color={colors.lavender}>
              WORK
            </Text>,
            <Text color={colors.muted}>
              {branches.length > 0 ? `${works.length} · 분기 ${branches.length}` : `${works.length}`}
            </Text>,
          )}
          {works.length === 0 && <Text color={colors.muted}>첫 요청을 보내면 여기에 쌓입니다.</Text>}
          {works.length === 0 && branchRows(0)}
          {works.map(workRow).toReversed()}
        </Box>,
      )}
    </Box>
  )
}
