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
  /** Beside a notice about a word with no voice: Mana could say it, but isn't here yet. */
  onMana: (() => void) | undefined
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
  onSettings: () => void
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
  const opposite = verb && applySlot(verb, 'negative', props.polite)
  return (
    <div ref={bar} className="message-bar" data-arrows>
      <div ref={fadesOut} className={canSpeak ? 'said' : 'said wide'} role="group" aria-label={t.message}>
        <div className="write-box">
          <MessageBox tokens={tokens} ownKeyboard={props.ownKeyboard} locked={props.locked} input={props.input} onWrite={props.onWrite} onType={props.onType} />
          {/* Beside the box and not in it, or a press here would open the device's keyboard too. */}
          <button type="button" className="own-keys" aria-label={t.keyboard} aria-expanded={props.ownKeyboard} onClick={props.onKeyboard}><Icon name="keyboard" /></button>
        </div>
        <p className="notice" role="status" dir={t.dir}>
          {notice && <span key={notice}>{notice}</span>}
          {notice && props.onMana && <button type="button" onClick={props.onMana}>{t.letMana}</button>}
        </p>
      </div>
      {canSpeak && (
        <button ref={fadesOut} type="button" className="speak" onClick={reading ? props.onStop : props.onSpeak}>
          <span key={String(reading)}>{reading ? t.stop : t.speak}</span>
        </button>
      )}
      <div className="tools">
        {opposite && (
          <button ref={fadesOut} type="button" className="changes" lang="fa" aria-label={verbText(opposite)} onClick={() => props.onChangeVerb(opposite)}>{changingPart(opposite)}</button>
        )}
        {verb && (
          <button ref={fadesOut} type="button" className="changes" aria-label={choosingForm ? t.close : t.otherForms} aria-expanded={choosingForm} onClick={props.onForms}>
            <Either second={choosingForm} names={[t.otherForms, t.close]} />
          </button>
        )}
        {props.canRestoreWord && <button ref={fadesOut} type="button" className="with-icon bring-back" dir={t.dir} aria-label={t.restoreWord} onClick={props.onRestoreWord}><Icon name="restore" /><span>{t.restoreWord}</span></button>}
        {empty && props.canRestore && !props.canRestoreWord && <button ref={fadesOut} type="button" className="with-icon bring-back" dir={t.dir} onClick={props.onRestore}><Icon name="restore" /><span>{t.restore}</span></button>}
        <i />
        {!empty && <button ref={fadesOut} type="button" className="delete-last" onClick={props.onDelete}>{t.deleteLast}</button>}
        {!empty && <button ref={fadesOut} type="button" className="clear" onClick={props.onClear}>{t.clear}</button>}
        {(inHistory || (empty && atHome && props.hasHistory)) && (
          <button ref={fadesOut} type="button" dir={t.dir} aria-label={inHistory ? t.close : t.history} aria-expanded={inHistory} onClick={props.onHistory}>
            <Either second={inHistory} names={[<span className="with-icon"><Icon name="history" />{t.history}</span>, t.close]} />
          </button>
        )}
        {/* Always in this corner. Beside the buttons of a message, a phone has only room for its picture. */}
        <button type="button" className="with-icon open-settings" dir={t.dir} aria-label={t.settings} onClick={props.onSettings}><Icon name="settings" /><span>{t.settings}</span></button>
      </div>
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
