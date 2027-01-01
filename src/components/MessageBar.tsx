import { useRef, type ReactNode, type RefObject } from 'react'
import { verbForms } from '../data/board'
import { fadesOut } from '../lib/fade'
import { applySlot, verbText, type Token, type VerbToken } from '../lib/grammar'
import { useTexts } from '../lib/texts'
import { useAboveKeyboard } from '../lib/useAboveKeyboard'
import { Icon } from './Icon'
import { MessageBox } from './MessageBox'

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
  /** The steps are open. The history belongs there. */
  atHome: boolean
  /** There is a cleared message, and this is the place to bring it back. */
  canRestore: boolean
  /** The last word went with a tilt, and nothing has changed since. */
  canRestoreWord: boolean
  hasHistory: boolean
  /** The message is being read aloud. */
  reading: boolean
  /** The app's own keyboard is open. */
  ownKeyboard: boolean
  /** The list of verb forms is open. */
  choosingForm: boolean
  /** The history is open. */
  inHistory: boolean
  notice: string | undefined
  /** A way on beside the notice, like the one to Mana. */
  way: { name: string; go: () => void } | undefined
  /** The text box can't be used in this step of the guide. */
  locked: boolean
  input: RefObject<HTMLInputElement | null>
  onWrite: () => void
  /** Opens the app's own keyboard, or closes it. */
  onKeyboard: () => void
  onType: (text: string) => void
  onSpeak: () => void
  onStop: () => void
  onChangeVerb: (verb: VerbToken) => void
  /** Opens the list of verb forms, or closes it. */
  onForms: () => void
  onDelete: () => void
  onClear: () => void
  onRestore: () => void
  onRestoreWord: () => void
  /** Opens the history, or closes it. */
  onHistory: () => void
}

/**
 * The message, under the words, where a thumb reaches it. What can't be used right now isn't
 * shown, and its place stays empty, so nothing moves. A button that opens something closes it too.
 */
export function MessageBar(props: Props) {
  const { tokens, verb, reading, choosingForm, inHistory, notice, atHome } = props
  const bar = useRef<HTMLDivElement>(null)
  useAboveKeyboard(bar, props.input)
  const t = useTexts()
  const empty = tokens.length === 0
  const canSpeak = !empty || reading
  const { canRestoreWord } = props
  /** What was cleared can come back. «بگو» has nothing to say then, so this takes its place. */
  const back = !canSpeak && (canRestoreWord ? { name: t.restoreWord, go: props.onRestoreWord } : props.canRestore ? { name: t.restore, go: props.onRestore } : undefined)
  const opposite = verb && applySlot(verb, 'negative', props.polite)
  return (
    <div ref={bar} className="message-bar" data-arrows>
      <div ref={fadesOut} className={canSpeak || back ? 'said' : 'said wide'} role="group" aria-label={t.message}>
        <div className="write-box">
          <MessageBox tokens={tokens} ownKeyboard={props.ownKeyboard} locked={props.locked} input={props.input} onWrite={props.onWrite} onType={props.onType} />
          {/* Beside the box and not in it, or a press here would open the device's keyboard too. */}
          {(inHistory || (empty && atHome && props.hasHistory)) && (
            <button ref={fadesOut} type="button" className="own-keys open-history" aria-label={inHistory ? t.close : t.history} aria-expanded={inHistory} onClick={props.onHistory}><Icon name="history" /></button>
          )}
          <button type="button" className="own-keys"  aria-label={t.keyboard} aria-expanded={props.ownKeyboard} onClick={props.onKeyboard}><Icon name="keyboard" /></button>
        </div>
        <p className="notice" role="status" dir={t.dir}>
          {notice && <span key={notice}>{notice}</span>}
          {notice && props.way && <button type="button" onClick={props.way.go}>{props.way.name}</button>}
        </p>
      </div>
      {canSpeak && (
        <button ref={fadesOut} type="button" className="speak" onClick={reading ? props.onStop : props.onSpeak}>
          <span key={String(reading)}>{reading ? t.stop : t.speak}</span>
        </button>
      )}
      {back && (
        <button ref={fadesOut} type="button" className="speak bring-back" dir={t.dir} aria-label={back.name} title={back.name} onClick={back.go}><Icon name="restore" /></button>
      )}
      {/* Over the box, so that the box and everything under it stay where they are when this row comes and goes. */}
      {!empty && <div className="tools">
        {opposite && (
          <button ref={fadesOut} type="button" className="changes" lang="fa" aria-label={verbText(opposite)} onClick={() => props.onChangeVerb(opposite)}>{changingPart(opposite)}</button>
        )}
        {verb && (
          <button ref={fadesOut} type="button" className="changes" aria-label={choosingForm ? t.close : t.otherForms} aria-expanded={choosingForm} onClick={props.onForms}>
            <Either second={choosingForm} names={[t.otherForms, t.close]} />
          </button>
        )}
        {canRestoreWord && <button ref={fadesOut} type="button" className="with-icon bring-back" dir={t.dir} aria-label={t.restoreWord} onClick={props.onRestoreWord}><Icon name="restore" /><span>{t.restoreWord}</span></button>}
        <i />
        <button ref={fadesOut} type="button" className="delete-last" onClick={props.onDelete}>{t.deleteLast}</button>
        <button ref={fadesOut} type="button" className="clear" onClick={props.onClear}>{t.clear}</button>
      </div>}
    </div>
  )
}

/** Two names in one place. Both take up room, so the button keeps its size. */
const Either = ({ second, names }: { second: boolean; names: [ReactNode, ReactNode] }) => (
  <span className="either">
    <span data-shown={!second}>{names[0]}</span>
    <span data-shown={second}>{names[1]}</span>
  </span>
)
