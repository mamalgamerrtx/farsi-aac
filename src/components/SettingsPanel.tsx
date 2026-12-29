import { useState } from 'react'
import { clipsNeeded } from '../data/board'
import { clipCount } from '../lib/player'
import type { ButtonSize, Settings } from '../lib/storage'
import { useTexts, type Texts } from '../lib/texts'
import { Choice } from './Choice'
import type { Letters } from './Keys'

interface Props {
  settings: Settings
  voiceName: string | undefined
  onChange: (settings: Settings) => void
  onGuide: () => void
}

type SwitchKey = { [Key in keyof Settings]: Settings[Key] extends boolean ? Key : never }[keyof Settings]
type TextKey = { [Key in keyof Texts]: Texts[Key] extends string ? Key : never }[keyof Texts]
const looks: [SwitchKey, TextKey, TextKey?][] = [
  ['pictures', 'pictures'],
  ['manyColors', 'manyColors'],
  ['showEnglish', 'showEnglish', 'showEnglishDetail'],
]
const speech: [SwitchKey, TextKey, TextKey?][] = [
  ['nextStep', 'nextStep', 'nextStepDetail'],
  ['sayEachWord', 'sayEachWord', 'sayEachWordDetail'],
  ['polite', 'polite', 'politeDetail'],
  ['history', 'keepHistory', 'keepHistoryDetail'],
]
const sizes: ButtonSize[] = ['normal', 'large', 'largest']
const layouts: Letters[] = ['standard', 'alphabet']
const parts = ['look', 'speech', 'about'] as const

/** Three short pages instead of one long one. */
export function SettingsPanel({ settings, voiceName, onChange, onGuide }: Props) {
  const t = useTexts()
  const [part, setPart] = useState<(typeof parts)[number]>('look')
  const switches = (list: typeof looks) => list.map(([key, label, detail]) => (
    <button key={key} type="button" className="switch" role="switch" aria-checked={settings[key]} aria-label={t[label]} onClick={() => onChange({ ...settings, [key]: !settings[key] })}>
      <span>{t[label]}{detail && <small>{t[detail]}</small>}</span>
      <i />
    </button>
  ))
  return (
    <div className="settings" dir={t.dir}>
      <nav className="parts" aria-label={t.parts}>
        {parts.map((id) => <button key={id} type="button" aria-current={part === id ? 'page' : undefined} onClick={() => setPart(id)}>{t[id]}</button>)}
      </nav>
      <div className="list">
        {part === 'look' && (
          <>
            {switches(looks)}
            <Choice title={t.buttonSize} options={sizes.map((size) => [size, t.sizes[size]])} value={settings.size} onChange={(size) => onChange({ ...settings, size })} />
            <Choice title={t.letters} options={layouts.map((layout) => [layout, t.layouts[layout]])} value={settings.letters} onChange={(letters) => onChange({ ...settings, letters })} />
          </>
        )}
        {part === 'speech' && switches(speech)}
        {part === 'about' && <About voiceName={voiceName} onGuide={onGuide} />}
      </div>
    </div>
  )
}

function About({ voiceName, onGuide }: { voiceName: string | undefined; onGuide: () => void }) {
  const t = useTexts()
  const clips = clipCount()
  const all = clipsNeeded()
  let voiceProgress = t.voiceDone
  if (clips === 0) voiceProgress = t.voiceNone
  else if (clips < all) voiceProgress = t.voicePart(t.number(clips), t.number(all))
  return (
    <>
      <button type="button" className="opens" onClick={onGuide}>{t.seeGuide}</button>
      <p>{voiceProgress}</p>
      <p>{voiceName ? <>{t.deviceVoice} <bdi>{voiceName}</bdi></> : t.noDeviceVoice}</p>
      <p>{t.onlyHere}</p>
      <p className="credits" lang="en" dir="ltr">
        Pictures: <a href="https://mulberrysymbols.org">Mulberry Symbols</a> © 2018-2026 Steve Lee, and{' '}
        <a href="https://openmoji.org">OpenMoji</a>, both{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Shown in softer colors, and some
        are flipped to read right to left. The blue and orange diagrams were drawn for this app. Font: Vazirmatn, SIL
        Open Font License.
      </p>
    </>
  )
}
