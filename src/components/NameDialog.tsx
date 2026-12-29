import { useState, type FormEvent } from 'react'
import { deleteMedia, saveMedia } from '../lib/media'
import { saveName, usePersonal } from '../lib/personal'
import { useTexts } from '../lib/texts'
import { Dialog } from './Dialog'
import { FarsiInput } from './FarsiInput'
import type { Letters } from './Keys'
import { Recorder, type Sound } from './Recorder'

/** The name that goes in «من … هستم». */
export function NameDialog({ letters, onClose }: { letters: Letters; onClose: () => void }) {
  const { name } = usePersonal()
  const t = useTexts()
  const [text, setText] = useState(name?.text ?? '')
  const [sound, setSound] = useState<Sound>(name?.sound)
  const [recording, setRecording] = useState(false)
  const [problem, setProblem] = useState<string>()

  async function save(event: FormEvent) {
    event.preventDefault()
    let added: string | undefined
    try {
      if (sound instanceof Blob) added = await saveMedia(sound)
      const next = text.trim() ? { text: text.trim(), sound: added ?? (sound as string | undefined) } : undefined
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
          onChange={setText}
        />
        <Recorder text={text} sound={sound} onChange={setSound} onBusy={setRecording} />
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
