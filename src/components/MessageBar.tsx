import { useEffect, useRef } from 'react'
import { messageText, tokenLabel, type Token } from '../lib/grammar'
import { typedText } from '../lib/message'
import { tokenPicture } from '../lib/personal'
import { PictureView } from './PictureView'

interface Props {
  tokens: Token[]
  /** The verb that the strip changes, underlined. */
  activeIndex: number
  canRestore: boolean
  /** The message is being read aloud. */
  reading: boolean
  /** The keyboard is open, so show where the next letter goes. */
  typing: boolean
  onSpeak: () => void
  onStop: () => void
  onDelete: () => void
  onClear: () => void
  onRestore: () => void
}

export function MessageBar(props: Props) {
  const { tokens, activeIndex, canRestore, reading, typing } = props
  const end = useRef<HTMLSpanElement>(null)

  // Keep the newest word in sight. The braces matter: newer browsers return a
  // promise from scrollIntoView, and React must not take it for a clean-up.
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [tokens])

  const empty = tokens.length === 0
  return (
    <header className="message-bar">
      <div className="message" role="group" aria-label="پیام">
        {empty && !typing && canRestore && (
          <button type="button" className="restore" onClick={props.onRestore}>
            برگردوندن پیام پاک‌شده
          </button>
        )}
        {tokens.map((token, i) => (
          <span key={i} className={i === activeIndex ? 'token active' : 'token'} aria-hidden="true">
            <PictureView picture={tokenPicture(token)} />
            <span>{token.kind === 'text' ? token.text : tokenLabel(token)}</span>
          </span>
        ))}
        {typing && <span className="caret" aria-hidden="true" />}
        <span ref={end} />
        <span className="sr-only" aria-live="polite">
          {/* Not letter by letter: a screen reader would start over with each one. */}
          {typing && typedText(tokens) ? '' : messageText(tokens, tokenLabel)}
        </span>
      </div>
      <button
        type="button"
        className="control speak"
        disabled={empty && !reading}
        onClick={reading ? props.onStop : props.onSpeak}
      >
        {reading ? 'توقف' : 'بگو'}
      </button>
      <button type="button" className="control" disabled={empty} onClick={props.onDelete}>
        حذف
      </button>
      <button type="button" className="control" disabled={empty} onClick={props.onClear}>
        پاک همه
      </button>
    </header>
  )
}
