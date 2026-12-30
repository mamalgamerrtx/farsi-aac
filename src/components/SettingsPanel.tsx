import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { boardClips, findItem, type Item } from '../data/board'
import { channel } from '../lib/guide'
import { shapeOf } from '../lib/pages'
import { hasClip } from '../lib/player'
import type { ButtonSize, Settings } from '../lib/storage'
import { useTexts, type Texts } from '../lib/texts'
import { Choice } from './Choice'
import { Icon } from './Icon'
import { Keys, type Letters } from './Keys'
import { Grid, hue, Word } from './Words'

interface Props {
  settings: Settings
  isPhone: boolean
  voiceName: string | undefined
  onChange: (settings: Settings) => void
  /** The card to try the speed of holding with was pressed. */
  onTry: (item: Item) => void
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
/** For the sample of a size. As many are shown as there are in a row of the board. */
const samples = ['home-i', 'food-water', 'home-verb-want', 'home-verb-go', 'home-you-informal'].map((id) => findItem(id)!)
const holds: Settings['hold'][] = ['off', 'fast', 'normal', 'slow', 'slowest']
/** A card to try the speed of holding with. */
const toTry = findItem('home-verb-go')!
/** With only a mouse there is nothing to hold with. */
const hasTouch = () => window.matchMedia?.('(any-pointer: coarse)').matches ?? true
const parts = ['look', 'speech', 'about'] as const

/** Three short pages instead of one long one. */
export function SettingsPanel({ settings, isPhone, voiceName, onChange, onTry }: Props) {
  const t = useTexts()
  const [part, setPart] = useState<(typeof parts)[number]>('look')
  const { columns, rows } = shapeOf(settings.size, isPhone)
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
      {/* Each part starts at its top. */}
      <div key={part} className="list">
        {part === 'look' && (
          <>
            {switches(looks)}
            <Choice title={t.buttonSize} options={sizes.map((size) => [size, t.sizes[size]])} value={settings.size} onChange={(size) => onChange({ ...settings, size })} />
            <Sample of={settings.size}>
              <div className="size-sample" style={{ '--of': rows } as CSSProperties}>
                <Grid columns={columns} rows={1}>
                  {samples.slice(0, columns).map((item) => <Word key={item.id} item={item} settings={settings} onPress={() => {}} />)}
                </Grid>
              </div>
            </Sample>
            <Choice title={t.letters} options={layouts.map((layout) => [layout, t.layouts[layout]])} value={settings.letters} onChange={(letters) => onChange({ ...settings, letters })} />
            <Sample of={settings.letters}><Keys letters={settings.letters} onKey={() => {}} onErase={() => {}} /></Sample>
          </>
        )}
        {part === 'speech' && (
          <>
            {switches(speech)}
            {hasTouch() && (
              <>
                <Choice title={t.holdWord} options={holds.map((hold) => [hold, t.holds[hold]])} value={settings.hold} onChange={(hold) => onChange({ ...settings, hold })} />
                <p className="detail">{t.holdWordDetail}</p>
                {settings.hold !== 'off' && (
                  <div className="try">
                    <Word item={toTry} settings={settings} onPress={() => onTry(toTry)} />
                    <p>{t.tryHold}</p>
                  </div>
                )}
              </>
            )}
          </>
        )}
        {part === 'about' && <About voiceName={voiceName} />}
      </div>
    </div>
  )
}

/** What a choice looks like, right under it. It is only to look at. */
function Sample({ of, children }: { of: string; children: ReactNode }) {
  const area = useRef<HTMLDivElement>(null)
  const before = useRef(of)
  // On a small screen it may be below the edge.
  useEffect(() => {
    if (before.current !== of) area.current?.scrollIntoView?.({ block: 'nearest' })
    before.current = of
  }, [of])
  return <div ref={area} className="sample" inert aria-hidden="true">{children}</div>
}

/** Who makes the app, and then the app itself. */
function About({ voiceName }: { voiceName: string | undefined }) {
  const t = useTexts()
  const needed = boardClips()
  const [clips, all] = [needed.filter(hasClip).length, needed.length]
  let voiceProgress = t.voiceDone
  if (clips === 0) voiceProgress = t.voiceNone
  else if (clips < all) voiceProgress = t.voicePart(t.number(clips), t.number(all))
  return (
    <>
      <h3 className="about-me">{t.aboutMe}</h3>
      <p>{t.whatIMake}</p>
      <p>{t.myChannel}</p>
      <a className="opens channel" style={hue(15)} href={channel.address} target="_blank" rel="noopener noreferrer">
        <b><Icon name="video" />{t.channel}</b>
        <span lang="en" dir="ltr">{channel.name}</span>
      </a>
      <h3>{t.aboutApp}</h3>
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
      <p className="credits" lang="en" dir="ltr">
        The Mana voice: <a href="https://github.com/mallahyari/tiny-ava">Powered by tiny-ava (Mehdi Allahyari / OncillaAI)</a>,{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, stored in half precision. It is a computer
        voice, from recordings of Nasl-e-Mana magazine in the <a href="https://github.com/MahtaFetrat/ManaTTS-Persian-Speech-Dataset">Mana-TTS</a> dataset, CC0.
      </p>
    </>
  )
}
