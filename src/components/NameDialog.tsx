import { useState, type FormEvent } from 'react'
import { deleteMedia, saveMedia } from '../lib/media'
import { nameSentence, saveName, usePersonal } from '../lib/personal'
import { speakMessage, voiceFor } from '../lib/speech'
import { useTexts } from '../lib/texts'
import { looseKey } from '../lib/typing'
import { Dialog } from './Dialog'
import { FarsiInput } from './FarsiInput'
import type { Letters } from './Keys'
import { NamePicker } from './NamePicker'
import { Recorder, stillFits, type Sound } from './Recorder'

/** The name that goes in «من … هستم». */
export function NameDialog({ letters, onClose }: { letters: Letters; onClose: () => void }) {
  const { name } = usePersonal()
  const t = useTexts()
  const [text, setText] = useState(name?.text ?? '')
  /** Only what was typed looks for names. Picking one leaves the others where they are. */
  const [typed, setTyped] = useState('')
  const [sound, setSound] = useState<Sound>(name?.sound)
  const [made, setMade] = useState(name?.made)
  const [recording, setRecording] = useState(false)
  const [problem, setProblem] = useState<string>()

  /** Says the whole sentence, because that is where the name is used. */
  function pick(picked: string) {
    // A recording of another name would be wrong here.
    if (looseKey(picked) !== looseKey(text)) {
      setSound(undefined)
      setMade(undefined)
    }
    setText(picked)
    if (voiceFor(picked) !== 'none') void speakMessage(nameSentence(picked, false))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    let added: string | undefined
    const fitting = stillFits(sound, made, text)
    try {
      if (fitting instanceof Blob) added = await saveMedia(fitting)
      const next = text.trim()
        ? { text: text.trim(), sound: added ?? (fitting as string | undefined), made: fitting && made }
        : undefined
      if (!saveName(next)) throw new Error('Not saved')
      if (!next) void deleteMedia(added)
      onClose()
    } catch {
      void deleteMedia(added)
      setProblem(t.notSaved)
    }
  }

  return (
    <Dialog title={t.nameTitle} onClose={onClose}>
      <form onSubmit={(event) => void save(event)}>
        <FarsiInput
          label={t.yourName}
          detail={t.yourNameDetail}
          value={text}
          letters={letters}
          maxLength={40}
          onChange={(next) => {
            setText(next)
            setTyped(next)
          }}
        />
        <NamePicker typed={typed} chosen={text} disabled={recording} onPick={pick} />
        <Recorder
          text={text}
          sound={sound}
          made={made}
          onChange={(next, madeFor) => {
            setSound(next)
            setMade(madeFor)
          }}
          onBusy={setRecording}
        />
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="dialog-buttons">
          <button type="submit" className="speak" disabled={recording}>
            {t.save}
          </button>
          <button type="button" onClick={onClose}>
            {t.cancel}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
