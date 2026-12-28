import { useEffect, useRef } from 'react'
import { verbForms } from '../data/board'
import { applySlot, messageParts, messageText, tokenLabel, typed, verbText, type Token, type VerbToken } from '../lib/grammar'
import { typedText } from '../lib/message'

/** The part of a verb that changes: «درست نمی‌کنم» is shown as «نمی‌کنم», so that long verbs fit. */
function changingPart(verb: VerbToken) {
  const forms = verbForms(verb.verb)
  const base = (forms.present?.I ?? forms.past?.he_she ?? '').split(' ')
  return verbText(verb)?.split(' ').slice(base.length - 1).join(' ')
}

interface Props {
  tokens: Token[]
  verb: VerbToken | undefined
  polite: boolean
  canRestore: boolean
  /** Undefined when there is nothing in the history. */
  history: 'open' | 'closed' | undefined
  /** The message is being read aloud. */
  reading: boolean
  /** The keyboard is open, so show where the next letter goes. */
  typing: boolean
  /** The list of verb forms is open, so its two shortcuts are not needed. */
  choosingForm: boolean
  notice: string | undefined
  dark: boolean
  onDark: () => void
  onSpeak: () => void
  onStop: () => void
  onChangeVerb: (verb: VerbToken) => void
  onForms: () => void
  onDelete: () => void
  onClear: () => void
  onRestore: () => void
  onHistory: () => void
}

/** The message. What can't be used right now isn't shown, and its place stays empty, so nothing moves. */
export function Header(props: Props) {
  const { tokens, verb, reading, typing, choosingForm, notice } = props
  const box = useRef<HTMLDivElement>(null)
  // Keep the newest word in sight.
  useEffect(() => {
    // Farsi runs to the left, where scroll positions are negative.
    if (box.current) box.current.scrollLeft = -box.current.scrollWidth
  }, [tokens])

  const empty = tokens.length === 0
  const opposite = verb && applySlot(verb, 'negative', props.polite)
  // A button is one box. Typed text is a box for each word.
  const boxes = messageParts(tokens, tokenLabel).flatMap((text, i) =>
    tokens[i]!.kind === 'text' && tokens[i]!.id === typed ? text.split(/\s+/) : [text])
  // Behind the letters, or after a space where the next word starts.
  const caretInside = typing && /\S$/.test(typedText(tokens) ?? '')
  const caret = <span className="caret" />
  return (
    <header>
      <div className="said" role="group" aria-label="پیام">
        <div ref={box} className="message" aria-hidden="true">
          {empty && !typing && <p>یه کلمه رو بزن.</p>}
          {boxes.map((text, i) => (
            <span key={i} className="box">
              {text}
              {caretInside && i === boxes.length - 1 && caret}
            </span>
          ))}
          {typing && !caretInside && caret}
        </div>
        <span className="sr-only" aria-live="polite">
          {/* Not letter by letter: a screen reader would start over with each one. */}
          {typing && typedText(tokens) ? '' : messageText(tokens, tokenLabel)}
        </span>
        <p className="notice" role="status">{notice}</p>
      </div>
      {(!empty || reading) && (
        <button type="button" className="speak" onClick={reading ? props.onStop : props.onSpeak}>
          {reading ? 'توقف' : 'بگو'}
        </button>
      )}
      <button type="button" className="moon" aria-label="حالت تاریک" aria-pressed={props.dark} onClick={props.onDark}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2Z" /></svg>
      </button>
      <div className="tools">
        {opposite && !choosingForm && (
          <button type="button" aria-label={verbText(opposite)} onClick={() => props.onChangeVerb(opposite)}>{changingPart(opposite)}</button>
        )}
        {verb && !choosingForm && <button type="button" onClick={props.onForms}>شکل‌های دیگه</button>}
        {empty && props.history && (
          <button type="button" aria-expanded={props.history === 'open'} onClick={props.onHistory}>تاریخچه</button>
        )}
        <i />
        {!empty && <button type="button" onClick={props.onDelete}>یکی یکی پاک کن</button>}
        {!empty && <button type="button" onClick={props.onClear}>همه رو پاک کن</button>}
        {empty && props.canRestore && <button type="button" onClick={props.onRestore}>برگردوندن پیام</button>}
      </div>
    </header>
  )
}
