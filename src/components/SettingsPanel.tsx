import { useState } from 'react'
import { clipsNeeded } from '../data/board'
import { clipCount } from '../lib/player'
import type { ButtonSize, Settings } from '../lib/storage'
import type { Letters } from './Keys'
import { number } from './Words'

interface Props {
  settings: Settings
  voiceName: string | undefined
  onChange: (settings: Settings) => void
}

type SwitchKey = { [Key in keyof Settings]: Settings[Key] extends boolean ? Key : never }[keyof Settings]
const looks: [SwitchKey, string, string?][] = [
  ['pictures', 'عکس‌ها'],
  ['manyColors', 'هر دسته یه رنگ'],
  ['showEnglish', 'انگلیسی رو هم نشون بده', 'برای کسی که فارسی نمی‌خونه'],
]
const speech: [SwitchKey, string, string?][] = [
  ['nextStep', 'خودش بره قدم بعدی', 'وقتی خاموشه، خودت قدم بعدی رو می‌زنی'],
  ['sayEachWord', 'هر کلمه رو همون موقع بگو', 'وقتی خاموشه، فقط «بگو» حرف می‌زنه'],
  ['polite', 'با «شما» حرف بزن', 'برای دکتر، معلم و غریبه‌ها'],
  ['history', 'تاریخچه رو نگه دار', 'وقتی خاموشه، پیام تازه‌ای نگه نمی‌داره. قبلی‌ها می‌مونن تا پاکشون کنی'],
]
const sizes: [ButtonSize, string][] = [['normal', 'معمولی'], ['large', 'بزرگ'], ['largest', 'خیلی بزرگ']]
const layouts: [Letters, string][] = [['standard', 'معمولی'], ['alphabet', 'الفبایی']]
const parts = [['look', 'ظاهر'], ['speech', 'حرف زدن'], ['about', 'درباره']] as const

/** Three short pages instead of one long one. */
export function SettingsPanel({ settings, voiceName, onChange }: Props) {
  const [part, setPart] = useState<(typeof parts)[number][0]>('look')
  const switches = (list: typeof looks) => list.map(([key, label, detail]) => (
    <button key={key} type="button" className="switch" role="switch" aria-checked={settings[key]} aria-label={label} onClick={() => onChange({ ...settings, [key]: !settings[key] })}>
      <span>{label}{detail && <small>{detail}</small>}</span>
      <i />
    </button>
  ))
  return (
    <div className="settings">
      <nav className="parts" aria-label="بخش‌های تنظیمات">
        {parts.map(([id, label]) => <button key={id} type="button" aria-current={part === id ? 'page' : undefined} onClick={() => setPart(id)}>{label}</button>)}
      </nav>
      <div className="list">
        {part === 'look' && (
          <>
            {switches(looks)}
            <Choice title="اندازه‌ی دکمه‌ها" options={sizes} value={settings.size} onChange={(size) => onChange({ ...settings, size })} />
            <Choice title="حرف‌های کیبورد" options={layouts} value={settings.letters} onChange={(letters) => onChange({ ...settings, letters })} />
          </>
        )}
        {part === 'speech' && switches(speech)}
        {part === 'about' && <About voiceName={voiceName} />}
      </div>
    </div>
  )
}

function About({ voiceName }: { voiceName: string | undefined }) {
  const clips = clipCount()
  const all = clipsNeeded()
  let voiceProgress = 'صدای برنامه کامله.'
  if (clips === 0) voiceProgress = 'صدای خود برنامه هنوز ساخته نشده.'
  else if (clips < all) voiceProgress = `${number(clips)} از ${number(all)} صدای برنامه آماده‌ست.`
  return (
    <>
      <p>{voiceProgress}</p>
      <p>
        {voiceName ? (
          <>هر چی صدای آماده نداره، صدای فارسی این دستگاه می‌گه: <bdi>{voiceName}</bdi></>
        ) : (
          'این دستگاه صدای فارسی نداره. چیزی که صدای آماده یا ضبط‌شده نداره، فقط نوشته می‌شه.'
        )}
      </p>
      <p>دکمه‌ها، عکس‌ها، صداها و تاریخچه‌ی تو فقط توی همین مرورگر می‌مونن و هنوز نسخه‌ی پشتیبان ندارن.</p>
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

interface ChoiceProps<T extends string> {
  title: string
  options: [T, string][]
  value: T
  onChange: (value: T) => void
}

function Choice<T extends string>({ title, options, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset className="options">
      <legend>{title}</legend>
      <div>
        {options.map(([option, label]) => (
          <label key={option}>
            <input type="radio" name={title} className="sr-only" checked={value === option} onChange={() => onChange(option)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
