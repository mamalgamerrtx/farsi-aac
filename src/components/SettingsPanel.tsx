import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { findItem, type Item } from '../data/board'
import { shapeOf } from '../lib/pages'
import type { ButtonSize, Settings } from '../lib/storage'
import { useTexts, type Texts } from '../lib/texts'
import type { MotionChoice } from '../lib/motion'
import { hasTouch } from '../lib/useHold'
import { canMove, isApple } from '../lib/useMotion'
import { Choice } from './Choice'
import { Keys, type Letters } from './Keys'
import { MotionTry } from './MotionTry'
import { Grid, Word } from './Words'

interface Props {
  settings: Settings
  isPhone: boolean
  onChange: (settings: Settings) => void
  /** The card to try holding with was pressed. */
  onTry: (item: Item) => void
  /** Shaking or tilting was turned on. An iPhone asks its owner about it, from this press. */
  onMotionOn: () => void
  /** What the iPhone's owner said. */
  motion: { allowed: boolean; refused: boolean }
  motionChoice: MotionChoice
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
const shaking: typeof speech = [['shake', 'shake', 'shakeDetail']]
const tilting: typeof speech = [['tilt', 'tilt', 'tiltDetail']]
const strengths: Settings['shakeStrength'][] = ['gentle', 'normal', 'hard']
const tilts: Settings['tiltSize'][] = ['small', 'normal', 'big']
const sizes: ButtonSize[] = ['normal', 'large', 'largest']
const layouts: Letters[] = ['standard', 'alphabet']
/** For the sample of a size. As many are shown as there are in a row of the board. */
const samples = ['home-i', 'food-water', 'home-verb-want', 'home-verb-go', 'home-you-informal'].map((id) => findItem(id)!)
const waysToOpen = ['hold', 'tap', 'off'] as const
const holds = ['fast', 'normal', 'slow', 'slowest'] as const
/** A card to try holding or tapping with. */
const toTry = findItem('home-verb-go')!
const parts = ['look', 'speech'] as const

/** Two short pages instead of one long one. */
export function SettingsPanel({ settings, isPhone, onChange, onTry, onMotionOn, motion, motionChoice }: Props) {
  const t = useTexts()
  const [part, setPart] = useState<(typeof parts)[number]>('look')
  const opens = settings.opensForms === 'tap' ? 'tap' : settings.hold === 'off' ? 'off' : 'hold'
  function openWith(way: (typeof waysToOpen)[number]) {
    if (way === 'tap') onChange({ ...settings, opensForms: 'tap' })
    else onChange({ ...settings, opensForms: 'hold', hold: way === 'off' ? 'off' : settings.hold === 'off' ? 'normal' : settings.hold })
  }
  const { columns, rows } = shapeOf(settings.size, isPhone)
  const switches = (list: typeof looks) => list.map(([key, label, detail]) => (
    <button key={key} type="button" className="switch" role="switch" aria-checked={settings[key]} aria-label={t[label]} onClick={() => {
      onChange({ ...settings, [key]: !settings[key] })
      if ((key === 'shake' || key === 'tilt') && !settings[key]) onMotionOn()
    }}>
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
            {canMove() && (
              <>
                {switches(shaking)}
                {settings.shake && <Choice title={t.shakeStrength} options={strengths.map((strength) => [strength, t.shakeStrengths[strength]])} value={settings.shakeStrength} onChange={(shakeStrength) => onChange({ ...settings, shakeStrength })} />}
                {switches(tilting)}
                {settings.tilt && <Choice title={t.tiltSize} options={tilts.map((size) => [size, t.tiltSizes[size]])} value={settings.tiltSize} onChange={(tiltSize) => onChange({ ...settings, tiltSize })} />}
                {(settings.shake || settings.tilt) && (
                  <>
                    <MotionTry choice={motionChoice} allowed={motion.allowed} />
                    {isApple() && <p className="detail">{t.motionAsks}</p>}
                  </>
                )}
                {!settings.shake && !settings.tilt && motion.refused && <p className="detail" role="status">{t.motionRefused}</p>}
              </>
            )}
            {hasTouch() && (
              <>
                <Choice title={t.opensForms} options={waysToOpen.map((way) => [way, t.waysToOpen[way]])} value={opens} onChange={openWith} />
                <p className="detail">{t.waysToOpenDetail[opens]}</p>
                {/* A tap has no speed. */}
                {opens === 'hold' && settings.hold !== 'off' && (
                  <>
                    <Choice title={t.holdSpeed} options={holds.map((hold) => [hold, t.holds[hold]])} value={settings.hold} onChange={(hold) => onChange({ ...settings, hold })} />
                    <p className="detail">{t.holdSpeedDetail}</p>
                  </>
                )}
                {opens !== 'off' && (
                  <div className="try">
                    <Word item={toTry} settings={settings} onPress={() => onTry(toTry)} />
                    <p>{t.tryHold}</p>
                  </div>
                )}
              </>
            )}
          </>
        )}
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
