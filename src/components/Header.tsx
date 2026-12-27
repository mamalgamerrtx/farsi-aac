import { useEffect, useRef } from 'react'
import { verbForms } from '../data/board'
import { applySlot, messageText, tokenLabel, verbText, type Token, type VerbToken } from '../lib/grammar'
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
  /** The message is being read aloud. */
  reading: boolean
  /** The keyboard is open, so show where the next letter goes. */
  typing: boolean
  /** The list of verb forms is open, so its two shortcuts are not needed. */
  choosingForm: boolean
  notice: string | undefined
  onSpeak: () => void
  onStop: () => void
  onChangeVerb: (verb: VerbToken) => void
  onForms: () => void
  onDelete: () => void
  onClear: () => void
  onRestore: () => void
}

/** The message. What can't be used right now isn't shown, and its place stays empty, so nothing moves. */
export function Header(props: Props) {
  const { tokens, verb, reading, typing, choosingForm, notice } = props
  const box = useRef<HTMLParagraphElement>(null)
  // Keep the newest word in sight.
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [tokens, notice])

  const empty = tokens.length === 0
  const opposite = verb && applySlot(verb, 'negative', props.polite)
  return (
    <header>
      <div className="said" role="group" aria-label="پیام">
        <p ref={box} className={empty && !typing ? 'message start' : 'message'} aria-hidden="true">
          {empty && !typing ? 'یه کلمه رو بزن.' : messageText(tokens, (token) => (token.kind === 'text' ? token.text : tokenLabel(token)))}
          {typing && <span className="caret" />}
        </p>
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
      <div className="tools">
        {opposite && !choosingForm && (
          <button type="button" aria-label={verbText(opposite)} onClick={() => props.onChangeVerb(opposite)}>{changingPart(opposite)}</button>
        )}
        {verb && !choosingForm && <button type="button" onClick={props.onForms}>شکل‌های دیگه</button>}
        <i />
        {!empty && <button type="button" onClick={props.onDelete}>حذف</button>}
        {!empty && <button type="button" onClick={props.onClear}>پاک همه</button>}
        {empty && props.canRestore && <button type="button" onClick={props.onRestore}>برگردوندن پیام</button>}
      </div>
    </header>
  )
}
