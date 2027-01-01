import { useEffect, useRef, useState } from 'react'
import { BackupError, makeBackup, readBackup, type Backup, type BackupTrouble, type MadeBackup } from '../lib/backup'
import { bringBack, planOf, type Plan } from '../lib/bringBack'
import { pastFeelings, useHistory } from '../lib/history'
import { getPersonal, usePersonal } from '../lib/personal'
import { downloadFile, hasShareSheet, shareFile } from '../lib/saveFile'
import type { Settings } from '../lib/storage'
import { useLanguage, useTexts } from '../lib/texts'
import { Icon } from './Icon'

const troubleOf = (error: unknown): BackupTrouble => (error instanceof BackupError ? error.kind : 'failed')

/** Everything in one file, and back. Once one of the two has begun, the other is out of the way. */
export function BackupPanel({ onSettings }: { onSettings: (settings: Partial<Settings>) => void }) {
  const t = useTexts()
  const [begun, setBegun] = useState<'saving' | 'bringing'>()
  return (
    <div className="list backup" dir={t.dir}>
      {begun !== 'bringing' && <Save onBegun={(on) => setBegun(on ? 'saving' : undefined)} />}
      {begun !== 'saving' && (
        <>
          <h3>{t.bringBack}</h3>
          <BringBack onBegun={(on) => setBegun(on ? 'bringing' : undefined)} onSettings={onSettings} />
        </>
      )}
    </div>
  )
}

interface PartProps {
  onBegun: (begun: boolean) => void
}
type Done = [done: number, all: number]

function Working({ text, done: [done, all] }: { text: string; done: Done }) {
  return (
    <div className="loading">
      <p role="status">{text}</p>
      <progress max={Math.max(1, all)} value={done} aria-label={text} />
    </div>
  )
}

function Switch({ on, label, detail, onChange }: { on: boolean; label: string; detail: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" className="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>
      <span>{label}<small>{detail}</small></span>
      <i />
    </button>
  )
}

// ---------- Making the file ----------

function Save({ onBegun }: PartProps) {
  const t = useTexts()
  const hasHistory = useHistory().length + pastFeelings.use().length > 0
  const [withHistory, setWithHistory] = useState(false)
  const [working, setWorking] = useState<Done>()
  const [made, setMade] = useState<MadeBackup>()
  const [trouble, setTrouble] = useState<BackupTrouble>()

  async function make() {
    setTrouble(undefined)
    setWorking([0, 1])
    onBegun(true)
    try {
      setMade(await makeBackup(hasHistory && withHistory, (...done) => setWorking(done)))
    } catch (error) {
      setTrouble(troubleOf(error))
      onBegun(false)
    }
    setWorking(undefined)
  }

  if (working) return <Working text={t.makingBackup} done={working} />
  if (made) return <Ready made={made} />
  return (
    <>
      <p>{t.backupWhat}</p>
      <p className="detail">{t.backupPrivate}</p>
      {hasHistory && <Switch on={withHistory} label={t.withHistory} detail={t.withHistoryDetail} onChange={setWithHistory} />}
      {trouble && <p className="problem" role="alert">{t.backupTroubles[trouble]}</p>}
      <button type="button" className="opens get" onClick={() => void make()}><b>{t.makeBackup}</b></button>
    </>
  )
}

/** Making it takes a while, and a phone only saves a file right after a tap. So saving is a second press. */
function Ready({ made }: { made: MadeBackup }) {
  const t = useTexts()
  const { file } = made
  const [sheet, setSheet] = useState(() => hasShareSheet(file))
  const [given, setGiven] = useState<'shared' | 'downloaded' | 'notShared'>()

  async function save() {
    if (!sheet) {
      downloadFile(file)
      return setGiven('downloaded')
    }
    const result = await shareFile(file)
    if (result === 'given') setGiven('shared')
    if (result === 'failed') {
      setGiven('notShared')
      setSheet(false)
    }
  }

  return (
    <>
      <p className="state" data-ready role="status"><Icon name="check" /><span>{given && given !== 'notShared' ? t[given] : t.backupReady}</span></p>
      <ul>
        <li>{t.cardsInside(t.number(made.cards))}</li>
        {made.name && <li><bdi>{t.myName(made.name)}</bdi></li>}
        {made.messages > 0 && <li>{t.messagesInside(t.number(made.messages))}</li>}
        {made.feelings > 0 && <li>{t.feelingsInside(t.number(made.feelings))}</li>}
        {made.messages + made.feelings === 0 && <li>{t.noHistoryInside}</li>}
        <li>{t.megabytes(t.number(Math.max(1, Math.round(file.size / 1e6))))}</li>
      </ul>
      {made.gone > 0 && <p className="problem">{t.mediaGone(t.number(made.gone))}</p>}
      {made.leftOut > 0 && <p className="problem">{t.cardsLeftOut(t.number(made.leftOut))}</p>}
      {given === 'notShared' && <p className="problem" role="alert">{t.notShared}</p>}
      {sheet && !given && <p>{t.toFiles}</p>}
      {/* It takes the place of the button that was pressed, so the keys go on here. */}
      <button type="button" className="opens get" autoFocus onClick={() => void save()}><b><Icon name="download" />{t.saveBackup}</b></button>
    </>
  )
}

// ---------- Bringing it back ----------

function BringBack({ onBegun, onSettings }: PartProps & { onSettings: (settings: Partial<Settings>) => void }) {
  const t = useTexts()
  const [found, setFound] = useState<{ backup: Backup; plan: Plan }>()
  const [working, setWorking] = useState<{ text: string; done: Done }>()
  const [trouble, setTrouble] = useState<BackupTrouble>()
  const [done, setDone] = useState(false)

  async function work(text: string, job: (onProgress: (...done: Done) => void) => Promise<void>) {
    setTrouble(undefined)
    setWorking({ text, done: [0, 1] })
    onBegun(true)
    try {
      await job((...done) => setWorking({ text, done }))
    } catch (error) {
      setTrouble(troubleOf(error))
    }
    setWorking(undefined)
  }

  function leave() {
    setFound(undefined)
    onBegun(false)
  }

  const look = (file: File) => {
    setDone(false)
    setFound(undefined)
    return work(t.checkingBackup, async (onProgress) => {
      try {
        const backup = await readBackup(file, onProgress)
        setFound({ backup, plan: planOf(backup) })
      } catch (error) {
        leave()
        throw error
      }
    })
  }

  const bring = (backup: Backup, withSettings: boolean) =>
    work(t.bringingBack, async (onProgress) => {
      await bringBack(backup, onProgress)
      if (withSettings) onSettings(backup.settings)
      leave()
      setDone(true)
    })

  if (working) return <Working {...working} />
  if (found) {
    return (
      <Found
        {...found}
        trouble={trouble}
        onBring={(withSettings) => void bring(found.backup, withSettings)}
        onCancel={() => {
          setTrouble(undefined)
          leave()
        }}
      />
    )
  }
  return (
    <>
      {done && <p className="state" data-ready role="status"><Icon name="check" /><span>{t.broughtBack}</span></p>}
      {!done && <p>{t.bringBackWhat}</p>}
      {trouble && <p className="problem" role="alert">{t.backupTroubles[trouble]}</p>}
      {/* Without a list of kinds: an iPhone doesn't know ours, and would let nobody choose it. */}
      <label className="opens">
        <b>{t.chooseBackup}</b>
        <input
          type="file"
          className="sr-only"
          onChange={(event) => {
            const [file] = event.target.files ?? []
            if (file) void look(file)
            // So that choosing the same file again still counts.
            event.target.value = ''
          }}
        />
      </label>
    </>
  )
}

interface FoundProps {
  backup: Backup
  plan: Plan
  trouble: BackupTrouble | undefined
  onBring: (withSettings: boolean) => void
  onCancel: () => void
}

/** Says what will happen before anything does. */
function Found({ backup, plan, trouble, onBring, onCancel }: FoundProps) {
  const t = useTexts()
  const language = useLanguage()
  const own = usePersonal()
  // On a new device the settings come along. Someone who has settled in here keeps theirs.
  const [withSettings, setWithSettings] = useState(() => getPersonal().buttons.length === 0 && !own.name)
  const top = useRef<HTMLHeadingElement>(null)
  useEffect(() => top.current?.focus(), [])
  const date = new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR' : 'en-US', { dateStyle: 'long' }).format(backup.made)
  const count = (value: number, text: (count: string) => string) => value > 0 && <li>{text(t.number(value))}</li>
  const isNew = plan.add.length > 0 || !!plan.name || plan.history.length + plan.feelings.length > 0
  return (
    <section>
      <h4 ref={top} tabIndex={-1}>{t.backupFrom(date)}</h4>
      <ul>
        {count(plan.add.length, t.willAdd)}
        {count(plan.versions, t.bothStay)}
        {count(plan.same, t.alreadyHere)}
        {plan.name && <li>{own.name ? t.nameSound : t.nameComes(plan.name.text)}</li>}
        {plan.keepsName && own.name && <li>{t.nameStays(own.name.text)}</li>}
        {count(plan.history.length, t.messagesCome)}
        {count(plan.feelings.length, t.feelingsCome)}
        {count(plan.hidden, t.cardsHidden)}
        {count(plan.unknown, t.cardsUnknown)}
      </ul>
      <p>{isNew ? t.nothingGoes : t.nothingNew}</p>
      <Switch on={withSettings} label={t.settingsToo} detail={t.settingsTooDetail} onChange={setWithSettings} />
      {trouble && <p className="problem" role="alert">{t.backupTroubles[trouble]}</p>}
      <div className="choices">
        <button type="button" className="choice yes" disabled={!isNew && !withSettings} onClick={() => onBring(withSettings)}>{t.doBringBack}</button>
        <button type="button" className="choice plain" onClick={onCancel}>{t.cancel}</button>
      </div>
    </section>
  )
}
