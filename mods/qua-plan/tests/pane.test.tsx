import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { AgentInfo, On } from 'claude-code'

const PANE = {
  plugin: 'qua-plan',
  component: 'Pane',
  requestId: 'qua-plan',
  surface: 'terminal',
  props: {
    title: 'QUA',
    isFocused: false,
    bodyColumns: 48,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const NAME = '20261217-demo.md'
const PATH = `/h/.local/state/qua/QUA/${NAME}`
const planOf = (status: string, t1: string) =>
  `# 시험 plan\nstatus: ${status}\n\n| id | kind | status |\n|--|--|--|\n| T1 | dev | ${t1} |\n`

const session = (id: string, parent: string, title: string) => ({
  id,
  parent,
  title,
  status: 'idle',
  startedAt: 1,
  updatedAt: 1,
})

/** plugin 아래의 engine을 대신한다. `world`를 바꾸면 세상이 바뀐다. */
const start = async ($: Engine, on: On, isInteractive = true, childStatus = 'idle', past?: { writtenAt: number; steps?: unknown[] }, stored: Record<string, object> = {}) => {
  const world = {
    file: (past && { text: planOf('approved', 'running'), mtimeMs: past.writtenAt }) as
      | { text: string; mtimeMs: number }
      | undefined,
    /** 다음 tool 호출이 쓰는 plan 본문. */
    writes: undefined as string | undefined,
    reply: (past?.steps ? { steps: past.steps } : { isNew: true, title: '첫 작업' }) as object,
    asked: 0,
    agents: [] as Partial<AgentInfo>[],
    isBroken: false,
    id: 'me',
    /** plan 폴더에 있는 brief 파일 이름. */
    briefs: [] as string[],
    /** 물려받은 state인 것처럼, plan을 쓴 세션의 id를 바꿔 놓는다. */
    writer: undefined as string | undefined,
    env: { HOME: '/h' } as Record<string, string>,
    ran: [] as (readonly string[])[],
  }
  const orBreak = () => {
    if (world.isBroken) throw new Error('고장')
  }
  const clock = mock.clock(on, { now: 1000 })
  on('env.get', (_, e) => ({ value: world.env[e.name] }))
  mock.store(on, {
    'session:child': { ...session('child', 'me', '자식 일'), status: childStatus },
    'session:grand': session('grand', 'child', '손자 일'),
    ...stored,
  })
  on('command.register', () => ({ value: { command: 'qua-pane' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({
    value: [{ id: 'qua-plan', title: 'QUA', isShown: true, isFocused: false, isPlaced: true }],
  }))
  on('session.id', () => ({ value: world.id }))
  on('session.root', () => ({ value: '/h/QUA' }))
  on('session.info', () => ({ value: { transcriptPath: '/h/t.jsonl' } }))
  on('process.run', (_, e) => {
    world.ran.push(e.argv)
    const row = (second: number, block: object) =>
      JSON.stringify({ timestamp: `2026-01-01T00:00:0${second}.000Z`, message: { content: [block] } })
    const pattern = e.argv.join(' ')
    const stdout = !past
      ? ''
      : pattern.includes('"type":"tool_use"')
        ? row(1, { type: 'tool_use', id: 'c1', input: { command: `cat ${NAME}` } })
        : pattern.includes('"tool_use_id":"c1"')
          ? row(3, { type: 'tool_result', tool_use_id: 'c1' })
          : pattern.includes('"kind":"human"')
            ? ['하나', '둘', '셋']
                .map((content, at) =>
                  JSON.stringify({ timestamp: `1969-12-31T00:00:0${at}.000Z`, message: { content } }),
                )
                .join('\n')
            : pattern.includes('"name":"Agent"')
              ? // 같은 호출이 시각 없는 줄에도 한 번 더 적힌다.
                [{ timestamp: '1969-12-31T00:00:03.000Z' }, { type: 'api-request-blob' }]
                  .map(head =>
                    JSON.stringify({
                      ...head,
                      message: { content: [{ type: 'tool_use', name: 'Agent', id: 'c9', input: { description: '옛 agent' } }] },
                    }),
                  )
                  .join('\n')
              : e.argv[0] === 'sed'
                ? 'c9 a9\nc8 a8'
                : ''

    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('state.get', (_, e, next) => {
    orBreak()
    if (world.writer !== undefined && e.key === 'planWriter') return { value: { value: world.writer, version: 1 } }
    return next(e)
  })
  on('fs.exists', () => ({ value: past !== undefined }))
  on('agent.list', () => ({ value: world.agents as AgentInfo[] }))
  on('fs.list', () => ({
    value: ['QUA', ...world.briefs].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })),
  }))
  on('fs.stat', (_, e) => {
    if (e.path !== PATH || !world.file) throw new Error('ENOENT')
    return { value: { kind: 'file' as const, size: 1, mtimeMs: world.file.mtimeMs, isLink: false } }
  })
  on('fs.read', (_, e) => {
    if (e.path !== PATH || !world.file) throw new Error('ENOENT')
    return { value: world.file.text }
  })
  on('model.complete', () => {
    orBreak()
    world.asked += 1
    return {
      value: {
        isAnswered: true as const,
        text: JSON.stringify(world.reply),
        usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      },
    }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => {
    if (world.writes !== undefined) {
      world.file = { text: world.writes, mtimeMs: (world.file?.mtimeMs ?? 0) + 1 }
      world.writes = undefined
    }
    return { result: {} }
  })
  await $.session.start({ cwd: '/h/QUA', surface: 'terminal', isInteractive })
  await clock.advance(1)

  return { world, clock }
}

const screen = async ($: Engine) => {
  const ui = await $.ui.mount(PANE)
  const all = (await ui.findAll({ type: 'Text' })).map(one => one.text).join('\n')
  await ui.unmount()

  return all
}

const say = ($: Engine, text: string) =>
  $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })

for (const [name, call] of [
  ['Write', { tool: 'Write', file_path: PATH, content: '' }],
  ['Edit', { tool: 'Edit', file_path: PATH, old_string: 'a', new_string: 'b' }],
  ['이름만 나온 Bash', { tool: 'Bash', command: `cd ~/.local/state/qua/QUA && sed -i s/a/b/ ${NAME}` }],
] as const) {
  test(`${name}로 바꾼 plan이 이어지고 상태 변경이 반영된다`, async ($, on) => {
    const { world } = await start($, on)

    world.writes = planOf('approved', 'running')
    await $.tool.call(call)
    expect(await screen($)).toMatch(/● T1 dev/)

    world.writes = planOf('done', 'done')
    await $.tool.call(call)
    const after = await screen($)
    expect(after).toMatch(/TODO · done/)
    expect(after).not.toMatch(/● T1 dev/)
  })
}

test('mod가 켜지기 전에 이 세션이 쓴 plan을 찾아 잇는다', async ($, on) => {
  await start($, on, true, 'idle', { writtenAt: Date.parse('2026-01-01T00:00:02.000Z') })
  expect(await screen($)).toMatch(/● T1 dev/)
})

test('mod가 켜지기 전의 요청을 WORK에 채운다', async ($, on) => {
  const steps = [
    { request: 1, title: '처음 일' },
    { request: 3, title: '나중 일' },
  ]
  await start($, on, true, 'idle', { writtenAt: 1, steps })
  expect(await screen($)).toMatch(/● 나중 일[\s\S]*● 처음 일/)
})

test('mod가 켜지기 전에 띄운 agent를 그때 하던 작업의 분기로 채운다', async ($, on) => {
  const steps = [
    { request: 1, title: '처음 일' },
    { request: 3, title: '나중 일' },
  ]
  const { world, clock } = await start($, on, true, 'idle', { writtenAt: 1, steps })
  const recalled = await screen($)
  expect(recalled).toMatch(/✓ 옛 agent[\s\S]*● 나중 일[\s\S]*● 처음 일/)
  expect(recalled.match(/옛 agent/g)).toHaveLength(1)

  // 실시간 목록에 같은 id가 있으면 한 줄로 합쳐진다.
  world.agents = [{ id: 'a9', description: '옛 agent', status: 'completed', startTime: Date.parse('1969-12-31T00:00:03.000Z') }]
  await clock.advance(5000)
  expect((await screen($)).match(/옛 agent/g)).toHaveLength(1)
})

test('전에 읽기만 했고 다른 세션이 나중에 쓴 plan은 잇지 않는다', async ($, on) => {
  await start($, on, true, 'idle', { writtenAt: Date.parse('2026-01-01T00:00:09.000Z') })
  expect(await screen($)).toMatch(/QUA plan을 쓰면 여기에 task가 뜹니다/)
})

test('읽기만 한 plan은 이어지지 않는다', async ($, on) => {
  const { world } = await start($, on)
  world.file = { text: planOf('approved', 'running'), mtimeMs: 5 }
  await $.tool.call({ tool: 'Bash', command: `cat ${PATH}` })

  expect(await screen($)).toMatch(/QUA plan을 쓰면 여기에 task가 뜹니다/)
})

test('작업이 바뀔 때만 WORK에 줄이 는다', async ($, on) => {
  const { world, clock } = await start($, on)
  await say($, '시작')
  await clock.advance(1)
  world.reply = { isNew: false, title: '이어 가는 말' }
  await say($, 'ㅇㅇ')
  await clock.advance(1)
  expect(await screen($)).not.toMatch(/이어 가는 말/)

  world.reply = { isNew: true, title: '둘째 작업' }
  await say($, '다른 일')
  await clock.advance(1)
  const after = await screen($)
  // 최신이 위다.
  expect(after).toMatch(/● 둘째 작업[\s\S]*● 첫 작업/)
})

test('plan을 쓰기 시작한 작업 아래에 경계가 생기고, 누르면 그 plan을 연다', async ($, on) => {
  const { world, clock } = await start($, on)
  world.env.REX_BLOCK = 'block:1'
  await say($, '시작')
  await clock.advance(1000)
  world.reply = { isNew: true, title: '둘째 작업' }
  await say($, '새 plan부터')
  await clock.advance(1000)
  world.writes = planOf('approved', 'running')
  await $.tool.call({ tool: 'Write', file_path: PATH, content: '' })
  await clock.advance(1000)
  world.reply = { isNew: true, title: '셋째 작업' }
  await say($, '구현')
  await clock.advance(1000)

  expect(await screen($)).toMatch(/● 셋째 작업[\s\S]*● 둘째 작업[\s\S]* plan [\s\S]*시험 plan[\s\S]*● 첫 작업/)

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: `plan:${PATH}` })
  await ui.unmount()
  expect(world.ran.at(-1)).toEqual(expect.arrayContaining(['open', PATH]))
})

test('brief가 있는 task에만 여는 표시가 붙는다', async ($, on) => {
  const { world, clock } = await start($, on, true, 'idle', { writtenAt: Date.parse('2026-01-01T00:00:02.000Z') })
  world.env.REX_BLOCK = 'block:1'
  const none = await $.ui.mount(PANE)
  expect(await none.find({ type: 'Button', key: 'brief:T1' })).toBeUndefined()
  await none.unmount()

  world.briefs = [NAME.replace('.md', '.T1.md')]
  await clock.advance(5000)
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'brief:T1' })
  await ui.unmount()
  expect(world.ran.at(-1)).toEqual(expect.arrayContaining(['open', PATH.replace('.md', '.T1.md')]))
})

test('depth 2까지만 보인다', async ($, on) => {
  const { world, clock } = await start($, on)
  world.agents = [
    { id: 'a1', description: '자식 agent', status: 'running', startTime: 1 },
    { id: 'a2', description: '손자 agent', status: 'running', startTime: 1, parentId: 'a1' },
  ]
  await clock.advance(5000)

  const all = await screen($)
  expect(all).toMatch(/자식 agent/)
  expect(all).toMatch(/자식 일/)
  expect(all).not.toMatch(/손자/)
})

test('/fork로 id가 바뀐 뒤에도 그동안 갈라진 것이 남는다', async ($, on) => {
  const { world, clock } = await start($, on, true, 'idle', undefined, {
    'session:me2': session('me2', 'me', ''),
  })
  world.agents = [{ id: 'a1', description: '자식 agent', status: 'running', startTime: 1 }]
  await clock.advance(5000)

  world.id = 'me2'
  world.agents = []
  await clock.advance(5000)

  const all = await screen($)
  expect(all).toMatch(/me2/)
  expect(all).toMatch(/✓ 자식 agent/)
  expect(all).toMatch(/자식 일/)
  expect(all).not.toMatch(/손자/)
})

test('끝난 세션 분기를 누르면 새 tab에서 이어 연다', async ($, on) => {
  const { world, clock } = await start($, on, true, 'done')
  world.env.REX_BLOCK = 'block:1'
  await clock.advance(5000)

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'open:child' })
  await ui.unmount()
  expect(world.ran.map(argv => argv.slice(3))).toContainEqual(
    ['sh', 'me', 'window', 'new', '-c', '/h/QUA', '자식 일', '--', 'claude', '--resume', 'child'],
  )
})

test('plan을 쓴 세션은 coord로 표시되고, TODO를 누르면 plan을 연다', async ($, on) => {
  const { world } = await start($, on, true, 'idle', { writtenAt: Date.parse('2026-01-01T00:00:02.000Z') })
  world.env.REX_BLOCK = 'block:1'
  expect(await screen($)).toMatch(/ coord /)

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'plan' })
  await ui.unmount()
  expect(world.ran.map(argv => argv.slice(3))).toContainEqual(['sh', 'me', 'open', PATH])
})

test('/fork 뒤 이어 쓰는 세션은 coord로 남고, 갈라져 나간 세션은 아니다', async ($, on) => {
  const { world, clock } = await start($, on, true, 'idle', { writtenAt: Date.parse('2026-01-01T00:00:02.000Z') })
  await clock.advance(5000)

  // 같은 프로세스에서 id만 바뀐다.
  world.id = 'me2'
  await clock.advance(5000)
  expect(await screen($)).toMatch(/ coord /)

  // 다른 프로세스는 state만 물려받는다.
  world.writer = 'someone'
  await clock.advance(5000)
  const all = await screen($)
  expect(all).not.toMatch(/ coord /)
  expect(all).toMatch(/● T1 dev/)
})

test('tab을 열 수 없는 환경에서는 누를 것이 없다', async ($, on) => {
  const { clock } = await start($, on, true, 'done')
  await clock.advance(5000)
  const ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  await ui.unmount()
})

test('도는 세션은 누를 수 없다', async ($, on) => {
  const { world, clock } = await start($, on, true, 'running')
  world.env.REX_BLOCK = 'block:1'
  await clock.advance(5000)
  const ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  await ui.unmount()
})

test('할 말이 붙은 slash command도 작업으로 남는다', async ($, on) => {
  const { world, clock } = await start($, on)
  await $.prompt.submit({
    text: '/qua 로그인 화면 바꾸기',
    command: { name: 'qua', args: '로그인 화면 바꾸기' },
    wait: false,
    origin: { kind: 'composer' },
  })
  await clock.advance(1)
  expect(await screen($)).toMatch(/● 첫 작업/)

  await $.prompt.submit({ text: '/qua', command: { name: 'qua', args: '' }, wait: false, origin: { kind: 'composer' } })
  await clock.advance(1)
  expect(world.asked).toBe(1)
})

test('작업과 갈라진 것은 많아져도 접히지 않고 쌓인다', async ($, on) => {
  const { world, clock } = await start($, on)
  await say($, '시작')
  await clock.advance(1)
  world.agents = [
    { id: 'a1', description: '오래 도는 일', status: 'running', startTime: 1 },
    { id: 'a2', description: '끝난 일', status: 'completed', startTime: 1 },
  ]
  for (let at = 0; at < 8; at += 1) {
    world.reply = { isNew: true, title: `작업 ${at}` }
    await say($, '다음')
    await clock.advance(10)
  }

  const all = await screen($)
  expect(all).toMatch(/● 오래 도는 일/)
  expect(all).toMatch(/✓ 끝난 일/)
  expect(all).toMatch(/작업 7[\s\S]*작업 0[\s\S]*첫 작업/)
})

test('조용해진 running 세션은 돌고 있다고 보이지 않는다', async ($, on) => {
  const { clock } = await start($, on, true, 'running')
  await clock.advance(5000)
  expect(await screen($)).toMatch(/● 자식 일/)
  await clock.advance(4 * 60_000)
  expect(await screen($)).toMatch(/\? 자식 일/)
})

test('headless 세션에서는 모델을 부르지 않는다', async ($, on) => {
  const { world, clock } = await start($, on, false)
  await say($, '시작')
  await clock.advance(1)

  expect(world.asked).toBe(0)
})

test('mod 안에서 실패해도 tool 결과와 prompt는 그대로다', async ($, on) => {
  const { world } = await start($, on)
  world.isBroken = true
  world.writes = planOf('approved', 'running')

  expect(await $.tool.call({ tool: 'Bash', command: `touch ${PATH}` })).toEqual({ result: {} })
  expect((await say($, '시작')) as unknown).toEqual({ text: '시작' })
})
