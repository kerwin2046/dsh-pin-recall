/**
 * Browser half: Pin toggle + Recall on finalized assistant messages.
 * @module dsh-pin-recall/client
 */

import { PinActions } from './PinActions.tsx'

/** Cordis service names required before apply runs. */
export const inject = ['slots', 'remote', 'remote.commands']

type CommandRemoteResult =
  | { ok: true; value?: { result?: { kind?: string; text?: string } } }
  | { ok: false; error: { message: string; code: string } }

/**
 * Run one slash command and map Remote failures to a string.
 * @param execute - commands remote.
 * @param sessionId - target session.
 * @param line - slash command line.
 * @returns success text, or an error string prefixed with `!`.
 */
async function runCommand(
  execute: (sessionId: string, line: string) => Promise<CommandRemoteResult>,
  sessionId: string,
  line: string,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const result = await execute(sessionId, line)
  if (!result.ok) return { ok: false, error: `${result.error.message} (${result.error.code})` }
  if (result.value === undefined) return { ok: false, error: `unknown command: ${line}` }
  const text = result.value.result?.text ?? ''
  if (result.value.result?.kind === 'error') {
    return { ok: false, error: text.length > 0 ? text : 'command failed' }
  }
  return { ok: true, text }
}

/**
 * Register the assistant-actions Pin/Recall entry.
 * @param ctx - client root context (typed loosely for out-of-tree builds).
 */
export function apply(ctx: {
  slots: {
    inject: (name: string, factory: () => () => void) => void
    register: (
      definition: {
        name: string
        id: string
        order: number
        inject: (sessionId: string) => {
          togglePin: (messageId: string) => Promise<'pinned' | 'unpinned' | string>
          checkPinned: (messageId: string) => Promise<boolean>
          recallAll: () => Promise<string | null>
        }
      },
      component: unknown,
    ) => () => void
  }
  remote: {
    commands: {
      execute: (sessionId: string, line: string) => Promise<CommandRemoteResult>
    }
  }
}): void {
  ctx.slots.inject('conversation.chat.assistant-actions', () => {
    const dispose = ctx.slots.register({
      name: 'conversation.chat.assistant-actions',
      id: 'pin-recall',
      order: 20,
      inject: (sessionId: string) => ({
        checkPinned: async (messageId: string) => {
          const result = await runCommand(
            ctx.remote.commands.execute,
            sessionId,
            `/pin status ${messageId}`,
          )
          if (!result.ok) return false
          return result.text.startsWith('Pinned ')
        },
        togglePin: async (messageId: string) => {
          const result = await runCommand(
            ctx.remote.commands.execute,
            sessionId,
            `/pin msg ${messageId}`,
          )
          if (!result.ok) return result.error
          if (result.text.startsWith('Unpinned ')) return 'unpinned'
          if (result.text.startsWith('Pinned ')) return 'pinned'
          return result.text.length > 0 ? result.text : 'unexpected pin result'
        },
        recallAll: async () => {
          const result = await runCommand(ctx.remote.commands.execute, sessionId, '/recall')
          return result.ok ? null : result.error
        },
      }),
    }, PinActions)
    return dispose
  })
}
