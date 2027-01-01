import { useState, type FormEvent } from 'react'
import { deleteMedia, saveMedia } from '../lib/media'
import { deleteButton, saveButton, showButton, type OwnButton, type PersonalButton } from '../lib/personal'
import { useTexts } from '../lib/texts'
import { Dialog } from './Dialog'
import { FarsiInput } from './FarsiInput'
import type { Letters } from './Keys'
import { PicturePicker, type PictureDraft } from './PicturePicker'
import { Recorder, stillFits, type Sound } from './Recorder'
import { isWhole, moved, Sections, spotOfCard, type Spot } from './Sections'

interface Props {
  button: PersonalButton
  isNew: boolean
  /** Where a new one goes, if that is known already. */
  section?: string
  letters: Letters
  onClose: () => void
}

/** Makes or changes one of the person's own cards. In the code they are still called buttons. */
export function ButtonDialog(props: Props) {
  const { button, isNew, onClose } = props
  const t = useTexts()
  return (
    <Dialog title={!isNew ? t.thisCard : props.section ? t.newPhrase : t.newCard} onClose={onClose}>
      {button.kind === 'own' ? (
        <OwnButtonForm {...props} button={button} />
      ) : (
        <KeptButton button={button} onClose={onClose} />
      )}
      {!isNew && <Delete button={button} onClose={onClose} />}
    </Dialog>
  )
}

/** A second button for a word, or a whole message. Only its section can change. */
function KeptButton({ button, onClose }: { button: PersonalButton; onClose: () => void }) {
  const t = useTexts()
  const [spot, setSpot] = useState(() => spotOfCard(button))
  const [problem, setProblem] = useState<string>()
  function save() {
    if (!isWhole(spot)) return setProblem(t.sectionFirst)
    const next = moved(button, spot)
    if (!next) return setProblem(t.sectionFull)
    if (saveButton(next)) onClose()
    else setProblem(t.notSaved)
  }
  return (
    <>
      <p lang="fa" dir="rtl">{showButton(button, false)?.label}</p>
      <Sections spot={spot} onChange={setSpot} />
      {problem && <p className="problem" role="alert">{problem}</p>}
      <Actions onSave={save} onClose={onClose} />
    </>
  )
}

function Actions({ onSave, onClose, saving }: { onSave: () => void; onClose: () => void; saving?: boolean }) {
  const t = useTexts()
  return (
    <div className="dialog-buttons">
      <button type="button" className="speak" disabled={saving} onClick={onSave}>{t.save}</button>
      <button type="button" onClick={onClose}>{t.cancel}</button>
    </div>
  )
}

const parts = ['section', 'text', 'picture', 'sound'] as const
type Part = (typeof parts)[number]

/** One question at a time. A new card starts with «کدوم بخش؟», and nothing is chosen for the person. The picture and the sound can be skipped, so it can be saved from any part. */
function OwnButtonForm({ button, isNew, section: known, letters, onClose }: Props & { button: OwnButton }) {
  const t = useTexts()
  const [part, setPart] = useState<Part>(isNew ? 'section' : 'text')
  const [label, setLabel] = useState(button.label)
  const [say, setSay] = useState(button.say ?? '')
  const [spot, setSpot] = useState<Spot>(() => (isNew ? {} : spotOfCard(button)))
  const [picture, setPicture] = useState<PictureDraft>(button.picture)
  const [sound, setSound] = useState<Sound>(button.sound)
  const [made, setMade] = useState(button.made)
  const [saving, setSaving] = useState(false)
  const [recording, setRecording] = useState(false)
  const [problem, setProblem] = useState<string>()

  function go(next: Part) {
    setProblem(undefined)
    setPart(next)
  }

  async function save() {
    if (!isWhole(spot)) {
      setPart('section')
      return setProblem(known ? t.groupFirst : t.sectionFirst)
    }
    if (!label.trim()) {
      setPart('text')
      return setProblem(t.labelFirst)
    }
    const placed = moved(button, spot)
    if (!placed) {
      setPart('section')
      return setProblem(t.sectionFull)
    }
    setSaving(true)
    const fitting = stillFits(sound, made, say.trim() || label)
    const added: string[] = []
    const keep = async (blob: Blob) => {
      const key = await saveMedia(blob)
      added.push(key)
      return key
    }
    try {
      const next: OwnButton = {
        ...placed,
        label: label.trim(),
        say: say.trim() && say.trim() !== label.trim() ? say.trim() : undefined,
        picture: picture instanceof Blob ? { photo: await keep(picture) } : picture,
        sound: fitting instanceof Blob ? await keep(fitting) : fitting,
        made: fitting && made,
      }
      if (!saveButton(next)) throw new Error('Not saved')
      onClose()
    } catch {
      for (const key of added) void deleteMedia(key)
      setProblem(t.notSaved)
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        void save()
      }}
    >
      <nav className="parts" aria-label={t.cardParts}>
        {parts.map((id) => (
          <button key={id} type="button" aria-current={part === id ? 'step' : undefined} onClick={() => go(id)}>{id === 'section' && known ? t.group : t[id]}</button>
        ))}
      </nav>
      {part === 'section' && (
        <Sections
          spot={spot}
          isPhrase={!!known}
          onChange={(next) => {
            setSpot(next)
            setProblem(undefined)
            if (isWhole(next) && !label.trim()) go('text')
          }}
        />
      )}
      {part === 'text' && <FarsiInput label={known ? t.phraseLabel : t.label} value={label} letters={letters} maxLength={60} onChange={setLabel} />}
      {part === 'picture' && <PicturePicker picture={picture} onChange={setPicture} />}
      {part === 'sound' && (
        <>
          <FarsiInput
            label={t.whatToSay}
            detail={t.whatToSayDetail}
            value={say}
            letters={letters}
            maxLength={300}
            onChange={setSay}
          />
          <Recorder
            text={say.trim() || label}
            sound={sound}
            made={made}
            onChange={(next, madeFor) => {
              setSound(next)
              setMade(madeFor)
            }}
            onBusy={setRecording}
          />
        </>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <Actions onSave={() => void save()} onClose={onClose} saving={saving || recording} />
    </form>
  )
}

function Delete({ button, onClose }: { button: PersonalButton; onClose: () => void }) {
  const t = useTexts()
  const [sure, setSure] = useState(false)
  const [problem, setProblem] = useState<string>()
  if (!sure) {
    return <button type="button" className="choice delete" onClick={() => setSure(true)}>{t.deleteCard}</button>
  }
  return (
    <div className="field" role="group" aria-label={t.deleteCard}>
      <p>{t.deleteCardSure}</p>
      <div className="choices">
        <button type="button" className="choice danger" onClick={() => (deleteButton(button) ? onClose() : setProblem(t.notSaved))}>
          {t.yesDeleteCard}
        </button>
        <button type="button" className="choice" onClick={() => setSure(false)}>{t.keep}</button>
      </div>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </div>
  )
}
