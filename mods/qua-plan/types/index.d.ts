export type Task = {
  id: string
  kind: string
  depends: string
  gate: string
  status: string
  worker: string
  /** 완료 기준에서 이 task의 첫 줄. 없으면 ''. */
  about: string
}

export type Plan = { title: string; status: string; tasks: Task[] }

/** 이 세션이 해 온 작업 하나. 마지막 것이 현재 작업이다. */
export type Work = { title: string; startedAt: number }

/** 이 세션에서 바로 갈라진 것(depth 2). */
export type Branch = {
  id: string
  kind: 'agent' | 'session'
  title: string
  status: 'running' | 'idle' | 'done' | 'failed' | 'lost'
  startedAt: number
  /** 띄운 세션의 id. fork가 물려받은 부모의 기록을 가려내는 데 쓴다. */
  owner: string
}

export type Here = { id: string; cwd: string }

declare module 'claude-code' {
  interface PluginState {
    'qua-plan': {
      here: Here
      /** main loop의 turn이 도는 중인지. */
      isBusy: boolean
      /** 화면의 경과 시간을 재는 시각. 분이 바뀔 때만 움직인다. */
      now: number
      scheme: 'dark' | 'light'
      work: Shaped<Work[]>
      agents: Shaped<Branch[]>
      sessions: Shaped<Branch[]>
      /** 이 세션의 plan 파일 경로. 없으면 ''. */
      planPath: string
      plan: Shaped<Plan | null>
    }
  }
}
