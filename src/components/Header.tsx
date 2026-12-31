import type { RefObject } from 'react'
import { verbForms } from '../data/board'
import { fadesOut } from '../lib/fade'
import { applySlot, verbText, type Token, type VerbToken } from '../lib/grammar'
import { useTexts } from '../lib/texts'
import { Icon } from './Icon'
import { MessageBox } from './MessageBox'
import { Moon } from './Moon'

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
  /** Nobody writes a message there, so only the moon is left. */
  inSettings: boolean
  /** There is a cleared message, and this is the place to bring it back. */
  canRestore: boolean
  hasHistory: boolean
  /** The message is being read aloud. */
  reading: boolean
  /** The app's own keyboard is open. */
  ownKeyboard: boolean
  /** The list of verb forms is open, so its two shortcuts are not needed. */
  choosingForm: boolean
  notice: string | undefined
  dark: boolean
  /** The text box can't be used in this step of the guide. */
  locked: boolean
  input: RefObject<HTMLInputElement | null>
  onWrite: () => void
  /** Opens the app's own keyboard, or closes it. */
  onKeyboard: () => void
  onType: (text: string) => void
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
  const { tokens, verb, reading, choosingForm, notice, atHome, inSettings } = props
  const t = useTexts()
  const empty = tokens.length === 0
  const canSpeak = !empty || reading
  const opposite = verb && applySlot(verb, 'negative', props.polite)
  return (
    <header>
      {!inSettings && (
        <div ref={fadesOut} className={canSpeak ? 'said' : 'said wide'} role="group" aria-label={t.message}>
          <div className="write-box">
            <MessageBox tokens={tokens} ownKeyboard={props.ownKeyboard} locked={props.locked} input={props.input} onWrite={props.onWrite} onType={props.onType} />
            {/* Beside the box and not in it, or a press here would open the device's keyboard too. */}
            <button type="button" className="own-keys" aria-label={t.keyboard} aria-expanded={props.ownKeyboard} onClick={props.onKeyboard}><Icon name="keyboard" /></button>
          </div>
          <p className="notice" role="status" dir={t.dir}>{notice && <span key={notice}>{notice}</span>}</p>
        </div>
      )}
      {canSpeak && !inSettings && (
        <button ref={fadesOut} type="button" className="speak" onClick={reading ? props.onStop : props.onSpeak}>
          <span key={String(reading)}>{reading ? t.stop : t.speak}</span>
        </button>
      )}
      <Moon dark={props.dark} onDark={props.onDark} />
      {!inSettings && (
        <div className="tools">
          {opposite && !choosingForm && (
            <button ref={fadesOut} type="button" className="changes" lang="fa" aria-label={verbText(opposite)} onClick={() => props.onChangeVerb(opposite)}>{changingPart(opposite)}</button>
          )}
          {verb && !choosingForm && <button ref={fadesOut} type="button" className="changes" onClick={props.onForms}>{t.otherForms}</button>}
          {empty && props.canRestore && <button ref={fadesOut} type="button" className="with-icon bring-back" dir={t.dir} onClick={props.onRestore}><Icon name="restore" /><span>{t.restore}</span></button>}
          <i />
          {!empty && <button ref={fadesOut} type="button" className="delete-last" onClick={props.onDelete}>{t.deleteLast}</button>}
          {!empty && <button ref={fadesOut} type="button" className="clear" onClick={props.onClear}>{t.clear}</button>}
          {empty && atHome && props.hasHistory && <button ref={fadesOut} type="button" className="with-icon" dir={t.dir} onClick={props.onHistory}><Icon name="history" /><span>{t.history}</span></button>}
        </div>
      )}
    </header>
  )
}
