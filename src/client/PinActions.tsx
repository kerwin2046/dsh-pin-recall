/**
 * Assistant-message Pin + Recall controls for the assistant-actions strip.
 */

import {
  createElement,
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
} from 'react'

export interface PinActionProps {
  messageId: string
  /** Whether this message is already pinned (session truth on mount). */
  checkPinned: (messageId: string) => Promise<boolean>
  /** Toggle pin for this message. Resolves to 'pinned' | 'unpinned' or an error string. */
  togglePin: (messageId: string) => Promise<'pinned' | 'unpinned' | string>
  /** Recall all pins and wake the agent. Resolves null on success, else error text. */
  recallAll: () => Promise<string | null>
}

/** Match MessageIconActions hit target (28×28); glyph slightly larger than host 16. */
const btnStyle = (active: boolean, pending: boolean): CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 28,
  height: 28,
  padding: 4,
  border: 'none',
  borderRadius: 28,
  background: 'transparent',
  color: active
    ? 'var(--dsw-alias-label-primary, #2b2b33)'
    : 'var(--dsw-alias-label-tertiary, #8b8b96)',
  cursor: pending ? 'default' : 'pointer',
  opacity: pending ? 0.4 : 1,
  boxSizing: 'border-box',
})

const iconProps = {
  width: 20,
  height: 20,
  viewBox: '0 0 16 16',
  fill: 'none',
  'aria-hidden': true as const,
}

/** Filled outline star — same optical weight as host ic_ds_* glyphs. */
function StarIcon({ filled }: { filled: boolean }): ReactElement {
  // Outer star fills the 16 canvas; evenodd hole keeps an outline when idle.
  const outer =
    'M8 0.9 9.734 5.613 14.753 5.806 10.806 8.912 12.173 13.744 8 10.95 3.827 13.744 5.194 8.912 1.247 5.806 6.266 5.613Z'
  const hole =
    'M8 2.65 9.264 6.261 13.088 6.347 10.045 8.664 11.145 12.328 8 10.15 4.855 12.328 5.955 8.664 2.912 6.347 6.736 6.261Z'
  return createElement(
    'svg',
    iconProps,
    createElement('path', {
      d: filled ? outer : `${outer} ${hole}`,
      fill: 'currentColor',
      fillRule: filled ? 'nonzero' : 'evenodd',
      clipRule: filled ? undefined : 'evenodd',
    }),
  )
}

/** Filled corner-down-left — inject pins back into the turn. */
function RecallIcon(): ReactElement {
  return createElement(
    'svg',
    iconProps,
    createElement('path', {
      // ~1.5px stem + arrowhead, sized to fill the 16 box like IconBranchOutline16.
      d: 'M12.5 2.25c0-.414-.336-.75-.75-.75s-.75.336-.75.75V9.5H5.56l1.72-1.72a.75.75 0 1 0-1.06-1.06l-3 3a.75.75 0 0 0 0 1.06l3 3a.75.75 0 1 0 1.06-1.06L5.56 11H12.5a.75.75 0 0 0 .75-.75V2.25Z',
      fill: 'currentColor',
    }),
  )
}

/**
 * Pin toggle + recall controls for one finalized assistant message.
 * @param props - message identity and command verbs.
 * @returns IconActions-compatible controls.
 */
export function PinActions({
  messageId,
  checkPinned,
  togglePin,
  recallAll,
}: PinActionProps): ReactElement {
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

  useEffect(() => {
    let cancelled = false
    void checkPinned(messageId).then((pinned) => {
      if (cancelled || !alive.current) return
      setActive(pinned)
    })
    return () => {
      cancelled = true
    }
  }, [messageId, checkPinned])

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
    Fragment,
    null,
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
      createElement(StarIcon, { filled: active }),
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
      createElement(RecallIcon),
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
