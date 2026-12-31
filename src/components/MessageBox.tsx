import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { messageParts, messageText, tokenLabel, typed, type Token } from '../lib/grammar'
import { typedText } from '../lib/message'
import { stopPops } from '../lib/pop'
import { useTexts } from '../lib/texts'

interface Props {
  tokens: Token[]
  /** The app's own keyboard is open, so show where its next letter goes. */
  ownKeyboard: boolean
  /** Nothing can be written now. */
  locked: boolean
  input: RefObject<HTMLInputElement | null>
  /** The person pressed the box to write in it, with the device's own keyboard. */
  onWrite: () => void
  onType: (text: string) => void
}

/**
 * The message as a text box. Every word is a box in it. While the person writes, what
 * they typed last is plain text in a real text box behind the words, because only that
 * opens a phone's keyboard, with its own suggestions, dictation and cursor.
 */
export function MessageBox({ tokens, ownKeyboard, locked, input, onWrite, onType }: Props) {
  const t = useTexts()
  const row = useRef<HTMLDivElement>(null)
  const [writing, setWriting] = useState(false)
  const text = typedText(tokens) ?? ''
  const typing = writing || ownKeyboard

  // Keep the newest word in sight. Farsi runs to the left, where scroll positions are negative.
  useEffect(() => {
    if (row.current) row.current.scrollLeft = -row.current.scrollWidth
  }, [tokens, writing])
  // A new word needs the place of the one that pops.
  const words = messageText(tokens, tokenLabel)
  const before = useRef(words)
  useLayoutEffect(() => {
    if (words && !before.current.startsWith(words)) stopPops()
    before.current = words
  }, [words])
  // What was typed before is in the text box again, so go on behind it.
  useLayoutEffect(() => {
    if (writing) input.current?.setSelectionRange(text.length, text.length)
  }, [writing])

  // A button is one box. Typed text is a box for each word, unless it is being written.
  const shown = writing && text ? tokens.slice(0, -1) : tokens
  const boxes = messageParts(shown, tokenLabel).flatMap((label, at) =>
    (shown[at]!.kind === 'text' && shown[at]!.id === typed ? label.split(/\s+/) : [label]).map((word) => ({ word, at })))
  // Behind the letters, or after a space where the next word starts.
  const caretInside = ownKeyboard && /\S$/.test(text)
  const caret = <span className="caret" />
  return (
    <div
      ref={row}
      className="message"
      lang="fa"
      onClick={() => {
        // From the tap itself, or an iPhone keeps its keyboard closed.
        input.current?.focus()
        onWrite()
      }}
    >
      {boxes.map(({ word, at }, i) => (
        <span key={i} className="box" data-at={at} aria-hidden="true">
          {word}
          {caretInside && i === boxes.length - 1 && caret}
        </span>
      ))}
      {ownKeyboard && !caretInside && caret}
      {/* The text once more, unseen, makes the text box as wide as what is in it. */}
      <span className="writing" data-text={writing ? text : ''}>
        <input
          ref={input}
          type="text"
          readOnly={locked}
          dir="rtl"
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="done"
          aria-label={t.write}
          placeholder={tokens.length === 0 && !typing ? t.start : undefined}
          value={writing ? text : ''}
          onFocus={() => {
            setWriting(true)
            onWrite()
          }}
          onBlur={() => setWriting(false)}
          onChange={(event) => onType(event.target.value.trimStart())}
          onKeyDown={(event) => event.key === 'Enter' && !event.nativeEvent.isComposing && event.currentTarget.blur()}
        />
      </span>
      <span className="sr-only" aria-live="polite">
        {/* Not letter by letter: a screen reader would start over with each one. */}
        {typing && text ? '' : messageText(tokens, tokenLabel)}
      </span>
    </div>
  )
}
