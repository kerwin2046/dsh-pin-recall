/** Minimal ambient types so this package typechecks without linking the Harness monorepo. */

declare module '@deepseek-ai/cordis' {
  export interface Context {
    effect(fn: () => () => void): void
    commands: {
      register(definition: {
        name: string
        description: string
        input?: { hint: string }
        recordInput?: boolean
        handler: (invocation: import('@deepseek-ai/dsh-commands').CommandInvocation) =>
          | import('@deepseek-ai/dsh-commands').CommandResult
          | Promise<import('@deepseek-ai/dsh-commands').CommandResult>
      }): () => void
    }
  }
}

declare module '@deepseek-ai/dsh-commands' {
  export interface CommandInvocation {
    readonly commandId: string
    readonly agent: import('@deepseek-ai/dsh-agent').Agent
    readonly rawInput: string
    readonly signal: AbortSignal
  }
  export type CommandResult =
    | { kind: 'success'; text?: string; sourceEventSeq?: number }
    | { kind: 'error'; text?: string }
}

declare module '@deepseek-ai/dsh-session' {
  export interface SessionEvent {
    readonly type: string
    readonly seq: number
    readonly time: number
    readonly data: unknown
  }
  export interface Session {
    readonly id: string
    readonly events: readonly SessionEvent[]
    append(type: string, data: unknown, opts?: unknown): SessionEvent
  }
}

declare module '@deepseek-ai/dsh-session/types' {
  export interface SessionEventMap {}
}

declare module '@deepseek-ai/dsh-agent' {
  export interface Agent {
    readonly session: import('@deepseek-ai/dsh-session').Session
    inject(message: unknown): void
    followup(message: unknown): void
  }
}

declare module '@deepseek-ai/dsh-llm' {
  export function createUserMessage(input: {
    content: Array<{ type: 'text'; text: string }>
    source: { kind: 'plugin'; plugin: string }
  }): unknown
}
