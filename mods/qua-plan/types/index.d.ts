export type Task = {
  id: string
  kind: string
  depends: string
  gate: string
  status: string
  worker: string
  /** 완료 기준에서 이 task의 첫 줄. 없으면 ''. */
  about: string
  /** 이 task를 맡기며 쓴 brief 파일의 경로. plan 옆에 `<plan 이름>.<task id>.md`가 있을 때만 있다. */
  brief?: string
}

export type Plan = { title: string; status: string; tasks: Task[] }

/** 이 세션이 해 온 작업 하나. 마지막 것이 현재 작업이다. */
export type Work = { title: string; startedAt: number }

/** 이 세션이 plan을 쓰기 시작한 지점. WORK에서 어디부터 그 plan의 일인지 가른다. */
export type PlanMark = { path: string; title: string; startedAt: number }

/** 이 세션에서 바로 갈라진 것(depth 2). */
export type Branch = {
  id: string
  kind: 'agent' | 'session'
  title: string
  status: 'running' | 'idle' | 'done' | 'failed' | 'lost'
  startedAt: number
  /** 갈라진 세션의 작업 폴더. 새 tab에서 이어 열 때 쓴다. */
  cwd?: string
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
      planMarks: Shaped<PlanMark[]>
      /** plan을 마지막으로 쓴 세션의 id. 분기한 세션은 이 값을 물려받지만 자기 id가 아니다. */
      planWriter: string
      plan: Shaped<Plan | null>
    }
  }
}
