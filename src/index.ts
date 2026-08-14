/**
 * Pin tool results or assistant replies, then recall them into the next model
 * turn. Phase A is command-only; Web card actions land in a later client half.
 * @module dsh-pin-recall
 */

import type { Context } from '@deepseek-ai/cordis'
import type { CommandInvocation, CommandResult } from '@deepseek-ai/dsh-commands'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import type { Session } from '@deepseek-ai/dsh-session'

export const name = 'dsh-pin-recall'
export const inject = ['commands']

/** Cap recalled / stored pin bodies so one pin cannot flood the next request. */
const MAX_BODY_CHARS = 32_000

const USAGE = [
  'Usage:',
  '  /pin [last|tool|assistant]   pin the newest matching message (default: last)',
  '  /pin msg <messageId>         toggle pin for one assistant message (Web card)',
  '  /pin status <messageId>      report whether that assistant message is pinned',
  '  /pin text <body>             pin free-form text',
  '  /pins                       list active pins',
  '  /recall [id] [quiet]         queue pin(s); wakes the agent unless quiet',
  '  /unpin <id|all>              remove one pin or every pin',
].join('\n')

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /**
     * Creates or replaces one named pin in this session.
     * @mode emit
     * @param data - pin identity, preview title, body, and optional source seq.
     */
    'pin/set': PinSetData
    /**
     * Removes one pin. Absent pins are no-ops when folding.
     * @mode emit
     * @param data - pin identity to drop.
     */
    'pin/remove': PinRemoveData
  }
}

/** Durable payload for {@link SessionEventMap} `pin/set`. */
export interface PinSetData {
  readonly pinId: string
  readonly title: string
  readonly body: string
  readonly sourceKind: PinSourceKind
  readonly sourceSeq?: number
  /** Assistant message id when pinned from a Web card. */
  readonly sourceMessageId?: string
}

/** Durable payload for {@link SessionEventMap} `pin/remove`. */
export interface PinRemoveData {
  readonly pinId: string
}

/** Where a pin's body was taken from. */
export type PinSourceKind = 'tool' | 'assistant' | 'manual'

/** Folded live pin after replaying `pin/set` / `pin/remove`. */
export interface Pin {
  readonly pinId: string
  readonly title: string
  readonly body: string
  readonly sourceKind: PinSourceKind
  readonly sourceSeq?: number
  readonly sourceMessageId?: string
}

type CaptureTarget = 'last' | 'tool' | 'assistant'

interface Capture {
  readonly title: string
  readonly body: string
  readonly sourceKind: PinSourceKind
  readonly sourceSeq?: number
  readonly sourceMessageId?: string
}

/**
 * Truncate oversized bodies and mark the cut so recall stays honest.
 * @param text - raw captured text.
 * @returns body stored on the pin event.
 */
export function clampBody(text: string): string {
  if (text.length <= MAX_BODY_CHARS) return text
  return `${text.slice(0, MAX_BODY_CHARS)}\n\n…[pin truncated at ${MAX_BODY_CHARS} chars]`
}

/**
 * Flatten text-bearing content blocks into one string.
 * @param content - message content array from the session log.
 * @returns joined text, or empty when nothing usable remains.
 */
function textFromContent(content: unknown): string {
  if (!Array.isArray(content)) return ''
  const parts: string[] = []
  for (const block of content) {
    if (
      block
      && typeof block === 'object'
      && 'type' in block
      && (block as { type: unknown }).type === 'text'
      && 'text' in block
      && typeof (block as { text: unknown }).text === 'string'
    ) {
      parts.push((block as { text: string }).text)
    }
  }
  return parts.join('\n').trim()
}

/**
 * Fold the session log into the active pin map (last write per id wins).
 * @param session - session whose events are authoritative.
 * @returns pins in insertion order of their latest `pin/set`.
 */
export function foldPins(session: Session): Pin[] {
  const map = new Map<string, Pin>()
  for (const event of session.events) {
    if (event.type === 'pin/set') {
      const data = event.data as PinSetData
      map.set(data.pinId, {
        pinId: data.pinId,
        title: data.title,
        body: data.body,
        sourceKind: data.sourceKind,
        sourceSeq: data.sourceSeq,
        sourceMessageId: data.sourceMessageId,
      })
      continue
    }
    if (event.type === 'pin/remove') {
      map.delete((event.data as PinRemoveData).pinId)
    }
  }
  return [...map.values()]
}

/**
 * Allocate the next `pN` id from currently folded pins.
 * @param pins - active pins.
 * @returns a fresh pin id.
 */
function nextPinId(pins: readonly Pin[]): string {
  let max = 0
  for (const pin of pins) {
    const match = /^p(\d+)$/u.exec(pin.pinId)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `p${max + 1}`
}

/**
 * Find an existing pin that already covers this capture.
 * Assistant cards key on `sourceMessageId`; tool/assistant log captures also
 * key on `sourceSeq` so `/pin last` cannot stack duplicates of the same event.
 * @param pins - folded active pins.
 * @param capture - candidate capture.
 * @returns the matching pin, if any.
 */
function findDuplicate(
  pins: readonly Pin[],
  capture: Pick<Capture, 'sourceKind' | 'sourceSeq' | 'sourceMessageId'>,
): Pin | undefined {
  if (capture.sourceMessageId !== undefined) {
    const byMessage = pins.find(pin => pin.sourceMessageId === capture.sourceMessageId)
    if (byMessage !== undefined) return byMessage
  }
  if (capture.sourceSeq !== undefined) {
    return pins.find(pin => (
      pin.sourceSeq === capture.sourceSeq
      && pin.sourceKind === capture.sourceKind
    ))
  }
  return undefined
}

/**
 * Persist one pin and acknowledge it to the UI.
 * @param session - owning session.
 * @param capture - body and metadata to store.
 * @returns success result for the command adapter.
 */
function commitPin(session: Session, capture: Omit<PinSetData, 'pinId'>): CommandResult {
  const pins = foldPins(session)
  const duplicate = findDuplicate(pins, capture)
  if (duplicate !== undefined) {
    return {
      kind: 'success',
      text: `Already pinned ${duplicate.pinId} (${duplicate.sourceKind}: ${duplicate.title})`,
    }
  }
  const pinId = nextPinId(pins)
  const body = clampBody(capture.body)
  session.append('pin/set', {
    pinId,
    title: capture.title,
    body,
    sourceKind: capture.sourceKind,
    sourceSeq: capture.sourceSeq,
    sourceMessageId: capture.sourceMessageId,
  })
  const preview = body.length > 120 ? `${body.slice(0, 117)}…` : body
  return {
    kind: 'success',
    text: `Pinned ${pinId} (${capture.sourceKind}: ${capture.title})\n${preview}`,
  }
}

/**
 * Walk the log backwards for the newest capturable tool or assistant message.
 * @param session - session to scan.
 * @param target - which message kinds to accept.
 * @returns capture payload, or undefined when nothing matches.
 */
function captureFromLog(session: Session, target: CaptureTarget): Capture | undefined {
  const events = session.events
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i]!
    if (target !== 'assistant' && event.type === 'tool/result') {
      const data = event.data as {
        message?: { content?: unknown; callId?: string }
      }
      const body = textFromContent(data.message?.content)
      if (body.length === 0) continue
      const label = data.message?.callId ?? 'tool'
      return {
        title: `tool:${label}`,
        body,
        sourceKind: 'tool',
        sourceSeq: event.seq,
      }
    }
    if (target !== 'tool' && event.type === 'assistant/message') {
      const data = event.data as {
        message?: { id?: string; content?: unknown }
      }
      const body = textFromContent(data.message?.content)
      if (body.length === 0) continue
      return {
        title: 'assistant',
        body,
        sourceKind: 'assistant',
        sourceSeq: event.seq,
        sourceMessageId: data.message?.id,
      }
    }
  }
  return undefined
}

/**
 * Capture one assistant message by durable message id (Web card Pin).
 * @param session - session to scan.
 * @param messageId - assistant message identity.
 * @returns capture payload, or undefined when missing / empty.
 */
function captureByMessageId(session: Session, messageId: string): Capture | undefined {
  for (const event of session.events) {
    if (event.type !== 'assistant/message') continue
    const data = event.data as {
      message?: { id?: string; content?: unknown }
    }
    if (data.message?.id !== messageId) continue
    const body = textFromContent(data.message.content)
    if (body.length === 0) {
      return undefined
    }
    return {
      title: 'assistant',
      body,
      sourceKind: 'assistant',
      sourceSeq: event.seq,
      sourceMessageId: messageId,
    }
  }
  return undefined
}

/**
 * `/pin` handler.
 * @param invocation - receiving agent and raw args.
 * @returns command result.
 */
function executePin(invocation: CommandInvocation): CommandResult {
  const raw = invocation.rawInput.trim()
  const session = invocation.agent.session

  if (raw.length === 0 || raw === 'last') {
    const capture = captureFromLog(session, 'last')
    if (!capture) {
      return { kind: 'error', text: 'Nothing to pin: no recent tool result or assistant message.' }
    }
    return commitPin(session, capture)
  }

  if (raw === 'tool' || raw === 'assistant') {
    const capture = captureFromLog(session, raw)
    if (!capture) {
      return { kind: 'error', text: `Nothing to pin: no recent ${raw} message with text.` }
    }
    return commitPin(session, capture)
  }

  if (raw.startsWith('msg ') || raw.startsWith('msg\t')) {
    const messageId = raw.slice('msg'.length).trim()
    if (messageId.length === 0) {
      return { kind: 'error', text: `Message id required.\n${USAGE}` }
    }
    const existing = foldPins(session).filter(pin => pin.sourceMessageId === messageId)
    if (existing.length > 0) {
      for (const pin of existing) {
        session.append('pin/remove', { pinId: pin.pinId })
      }
      const ids = existing.map(pin => pin.pinId).join(', ')
      return { kind: 'success', text: `Unpinned ${ids}` }
    }
    const capture = captureByMessageId(session, messageId)
    if (!capture) {
      return { kind: 'error', text: `No assistant message with id "${messageId}" (or it has no text).` }
    }
    return commitPin(session, capture)
  }

  if (raw.startsWith('status ') || raw.startsWith('status\t')) {
    const messageId = raw.slice('status'.length).trim()
    if (messageId.length === 0) {
      return { kind: 'error', text: `Message id required.\n${USAGE}` }
    }
    const existing = foldPins(session).find(pin => pin.sourceMessageId === messageId)
    if (existing !== undefined) {
      return { kind: 'success', text: `Pinned ${existing.pinId}` }
    }
    return { kind: 'success', text: 'Not pinned' }
  }

  if (raw.startsWith('text ') || raw.startsWith('text\t')) {
    const body = raw.slice('text'.length).trim()
    if (body.length === 0) {
      return { kind: 'error', text: `Pin text is required.\n${USAGE}` }
    }
    return commitPin(session, {
      title: 'manual',
      body,
      sourceKind: 'manual',
    })
  }

  return { kind: 'error', text: `Unknown /pin arguments.\n${USAGE}` }
}

/**
 * `/pins` handler.
 * @param invocation - receiving agent.
 * @returns listing or an empty-state notice.
 */
function executePins(invocation: CommandInvocation): CommandResult {
  const pins = foldPins(invocation.agent.session)
  if (pins.length === 0) {
    return { kind: 'success', text: 'No pins in this session. Use /pin to capture one.' }
  }
  const lines = pins.map(pin => {
    const preview = pin.body.length > 80 ? `${pin.body.slice(0, 77)}…` : pin.body
    const src = pin.sourceSeq === undefined ? pin.sourceKind : `${pin.sourceKind}@${pin.sourceSeq}`
    const msg = pin.sourceMessageId === undefined ? '' : `  msg=${pin.sourceMessageId}`
    return `- ${pin.pinId}  [${src}]  ${pin.title}${msg}\n  ${preview.replaceAll('\n', ' ')}`
  })
  return { kind: 'success', text: `Pins (${pins.length}):\n${lines.join('\n')}` }
}

/**
 * Format one pin as model-facing recall text.
 * @param pin - folded pin.
 * @returns markdown-ish block for inject.
 */
function formatRecall(pin: Pin): string {
  return [
    `<pinned id="${pin.pinId}" kind="${pin.sourceKind}" title="${pin.title}">`,
    pin.body,
    '</pinned>',
  ].join('\n')
}

/**
 * `/recall` handler — queues pinned context, then wakes the agent unless quiet.
 * @param invocation - receiving agent and optional pin id / quiet flag.
 * @returns acknowledgement.
 */
function executeRecall(invocation: CommandInvocation): CommandResult {
  const tokens = invocation.rawInput.trim().split(/\s+/u).filter(Boolean)
  const quiet = tokens.includes('quiet') || tokens.includes('--quiet')
  const id = tokens.find(token => token !== 'quiet' && token !== '--quiet') ?? ''
  const pins = foldPins(invocation.agent.session)
  if (pins.length === 0) {
    return { kind: 'error', text: 'No pins to recall. Use /pin first.' }
  }

  const selected = id.length === 0
    ? pins
    : pins.filter(pin => pin.pinId === id)
  if (selected.length === 0) {
    return { kind: 'error', text: `Unknown pin id "${id}". Use /pins to list.` }
  }

  const body = selected.map(formatRecall).join('\n\n')
  try {
    invocation.agent.inject(createUserMessage({
      content: [{ type: 'text', text: body }],
      source: { kind: 'plugin', plugin: 'dsh-pin-recall' },
    }))
    if (!quiet) {
      invocation.agent.followup(createUserMessage({
        content: [{
          type: 'text',
          text: '请结合上方钉住的内容继续回答或执行任务。',
        }],
        source: { kind: 'plugin', plugin: 'dsh-pin-recall' },
      }))
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { kind: 'error', text: `Could not queue recall: ${message}` }
  }

  const ids = selected.map(pin => pin.pinId).join(', ')
  if (quiet) {
    return {
      kind: 'success',
      text: `Queued ${ids} for the next model turn (quiet: send a message to use it).`,
    }
  }
  return {
    kind: 'success',
    text: `Recalled ${ids} and woke the agent.`,
  }
}

/**
 * `/unpin` handler.
 * @param invocation - receiving agent and id / `all`.
 * @returns command result.
 */
function executeUnpin(invocation: CommandInvocation): CommandResult {
  const arg = invocation.rawInput.trim()
  if (arg.length === 0) {
    return { kind: 'error', text: `Pin id required.\n${USAGE}` }
  }
  const session = invocation.agent.session
  const pins = foldPins(session)

  if (arg === 'all') {
    if (pins.length === 0) {
      return { kind: 'success', text: 'No pins to remove.' }
    }
    for (const pin of pins) {
      session.append('pin/remove', { pinId: pin.pinId })
    }
    return { kind: 'success', text: `Removed ${pins.length} pin(s).` }
  }

  if (!pins.some(pin => pin.pinId === arg)) {
    return { kind: 'error', text: `Unknown pin id "${arg}". Use /pins to list.` }
  }
  session.append('pin/remove', { pinId: arg })
  return { kind: 'success', text: `Removed ${arg}.` }
}

/** Register global pin/recall commands for every composed command adapter. */
export function apply(ctx: Context): void {
  ctx.effect(() => ctx.commands.register({
    name: 'pin',
    description: 'pin a tool result, assistant reply, or free-form text',
    input: { hint: '[last|tool|assistant|msg <id>|status <id>|text <body>]' },
    recordInput: false,
    handler: executePin,
  }))
  ctx.effect(() => ctx.commands.register({
    name: 'pins',
    description: 'list pins in this session',
    handler: executePins,
  }))
  ctx.effect(() => ctx.commands.register({
    name: 'recall',
    description: 'queue pinned evidence for the next model turn',
    input: { hint: '[id] [quiet]' },
    handler: executeRecall,
  }))
  ctx.effect(() => ctx.commands.register({
    name: 'unpin',
    description: 'remove one pin or all pins',
    input: { hint: '<id|all>' },
    recordInput: false,
    handler: executeUnpin,
  }))
}

/** Exported for tests: inspect capturable events without mutating the session. */
export function debugCapture(session: Session, target: CaptureTarget = 'last'): Capture | undefined {
  return captureFromLog(session, target)
}
