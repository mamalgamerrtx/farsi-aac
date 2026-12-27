import { useState, type FormEvent } from 'react'
import { deleteMedia, saveMedia } from '../lib/media'
import { deleteButton, saveButton, showButton, type OwnButton, type PersonalButton } from '../lib/personal'
import { Dialog } from './Dialog'
import { FarsiInput } from './FarsiInput'
import type { Letters } from './Keys'
import { PicturePicker, type PictureDraft } from './PicturePicker'
import { Recorder, type Sound } from './Recorder'

interface Props {
  button: PersonalButton
  isNew: boolean
  letters: Letters
  onMove: () => void
  onClose: () => void
}

export const notSaved = 'ذخیره نشد. شاید حافظه‌ی دستگاه پره، یا مرورگر تو حالت خصوصیه.'

/** Makes or changes one of the person's own buttons. */
export function ButtonDialog(props: Props) {
  const { button, isNew, onClose } = props
  return (
    <Dialog title={isNew ? 'دکمه‌ی تازه' : 'این دکمه'} onClose={onClose}>
      {button.kind === 'own' ? (
        <OwnButtonForm {...props} button={button} />
      ) : (
        <>
          <p>{showButton(button, false)?.label}</p>
          <button type="button" className="control" onClick={onClose}>
            بستن
          </button>
        </>
      )}
      {!isNew && <MoveOrDelete {...props} />}
    </Dialog>
  )
}

function OwnButtonForm({ button, letters, onClose }: Props & { button: OwnButton }) {
  const [label, setLabel] = useState(button.label)
  const [say, setSay] = useState(button.say ?? '')
  const [picture, setPicture] = useState<PictureDraft>(button.picture)
  const [sound, setSound] = useState<Sound>(button.sound)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string>()

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!label.trim()) return setProblem('اول بنویس روی دکمه چی باشه.')
    setSaving(true)
    const added: string[] = []
    const keep = async (blob: Blob) => {
      const key = await saveMedia(blob)
      added.push(key)
      return key
    }
    try {
      const next: OwnButton = {
        ...button,
        label: label.trim(),
        say: say.trim() && say.trim() !== label.trim() ? say.trim() : undefined,
        picture: picture instanceof Blob ? { photo: await keep(picture) } : picture,
        sound: sound instanceof Blob ? await keep(sound) : sound,
      }
      if (!saveButton(next)) throw new Error('Not saved')
      onClose()
    } catch {
      for (const key of added) void deleteMedia(key)
      setProblem(notSaved)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(event) => void save(event)}>
      <FarsiInput label="روی دکمه چی باشه؟" value={label} letters={letters} maxLength={60} onChange={setLabel} />
      <FarsiInput
        label="چی بگه؟"
        detail="اگه خالی باشه، همون نوشته‌ی روی دکمه رو می‌گه."
        value={say}
        letters={letters}
        maxLength={300}
        onChange={setSay}
      />
      <PicturePicker picture={picture} onChange={setPicture} />
      <Recorder text={say.trim() || label} sound={sound} onChange={setSound} />
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="dialog-buttons">
        <button type="submit" className="control save" disabled={saving}>
          ذخیره
        </button>
        <button type="button" className="control" onClick={onClose}>
          لغو
        </button>
      </div>
    </form>
  )
}

function MoveOrDelete({ button, onMove, onClose }: Props) {
  const [sure, setSure] = useState(false)
  const [problem, setProblem] = useState<string>()
  if (sure) {
    return (
      <div className="field" role="group" aria-label="حذف دکمه">
        <p>این دکمه برای همیشه حذف بشه؟</p>
        <div className="choices">
          <button
            type="button"
            className="choice danger"
            onClick={() => (deleteButton(button) ? onClose() : setProblem(notSaved))}
          >
            آره، حذفش کن
          </button>
          <button type="button" className="choice" onClick={() => setSure(false)}>
            نه، بمونه
          </button>
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
      </div>
    )
  }
  return (
    <div className="field choices">
      <button type="button" className="choice" onClick={onMove}>
        جاشو عوض کن
      </button>
      <button type="button" className="choice" onClick={() => setSure(true)}>
        حذف دکمه
      </button>
    </div>
  )
}
