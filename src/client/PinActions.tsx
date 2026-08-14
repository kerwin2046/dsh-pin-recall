/**
 * Assistant-message Pin + Recall controls for the assistant-actions strip.
 */

import { createElement, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react'

export interface PinActionProps {
  messageId: string
  /** Toggle pin for this message. Resolves to 'pinned' | 'unpinned' or an error string. */
  togglePin: (messageId: string) => Promise<'pinned' | 'unpinned' | string>
  /** Recall all pins and wake the agent. Resolves null on success, else error text. */
  recallAll: () => Promise<string | null>
}

const btnStyle = (active: boolean, pending: boolean): CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: 28,
  minWidth: 28,
  padding: active ? '0 8px' : 6,
  border: 'none',
  borderRadius: 28,
  background: 'transparent',
  color: active
    ? 'var(--dsw-alias-label-primary, #2b2b33)'
    : 'var(--dsw-alias-label-tertiary, #8b8b96)',
  cursor: pending ? 'default' : 'pointer',
  opacity: pending ? 0.4 : 1,
  fontSize: 12,
  lineHeight: '28px',
})

/**
 * Pin toggle + recall controls for one finalized assistant message.
 * @param props - message identity and command verbs.
 * @returns IconActions-compatible controls.
 */
export function PinActions({ messageId, togglePin, recallAll }: PinActionProps): ReactElement {
  const [pending, setPending] = useState(false)
  const [active, setActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const onToggle = useCallback(() => {
    setPending(true)
    setError(null)
    void togglePin(messageId).then((outcome) => {
      if (!alive.current) return
      setPending(false)
      if (outcome === 'pinned') {
        setActive(true)
        return
      }
      if (outcome === 'unpinned') {
        setActive(false)
        return
      }
      setError(outcome)
    })
  }, [messageId, togglePin])

  const onRecall = useCallback(() => {
    setPending(true)
    setError(null)
    void recallAll().then((failure) => {
      if (!alive.current) return
      setPending(false)
      if (failure === null) return
      setError(failure)
    })
  }, [recallAll])

  const pinLabel = active ? '取消钉住' : '钉住此回复'
  return createElement(
    'span',
    { style: { display: 'inline-flex', alignItems: 'center', gap: 2 } },
    createElement(
      'button',
      {
        type: 'button',
        title: pinLabel,
        'aria-label': pinLabel,
        'aria-pressed': active,
        disabled: pending,
        onClick: onToggle,
        style: btnStyle(active, pending),
      },
      createElement(
        'svg',
        {
          width: 16,
          height: 16,
          viewBox: '0 0 16 16',
          fill: 'none',
          'aria-hidden': true,
        },
        createElement('path', {
          d: 'M8.5 1.5 10 5.2l4 .3-3.1 2.6.9 3.9L8.5 10l-3.3 2 0.9-3.9L3 5.5l4-.3L8.5 1.5Z',
          fill: active ? 'currentColor' : 'none',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinejoin: 'round',
        }),
      ),
    ),
    createElement(
      'button',
      {
        type: 'button',
        title: '召回全部钉住内容并继续',
        'aria-label': '召回钉住',
        disabled: pending,
        onClick: onRecall,
        style: btnStyle(false, pending),
      },
      '召回',
    ),
    error === null
      ? null
      : createElement(
        'span',
        {
          style: {
            color: 'var(--dsw-alias-state-error-primary, #c62828)',
            fontSize: 12,
            maxWidth: 160,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          },
          title: error,
        },
        error,
      ),
  )
}
