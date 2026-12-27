import { clipsNeeded } from '../data/board'
import { usePersonal } from '../lib/personal'
import { clipCount } from '../lib/player'
import type { ButtonSize, Settings } from '../lib/storage'
import { Dialog } from './Dialog'
import type { Letters } from './Keys'

interface Props {
  settings: Settings
  voiceName: string | undefined
  onChange: (settings: Settings) => void
  onEditBoard: () => void
  onName: () => void
  onClose: () => void
}

const switches: { key: 'polite' | 'sayEachWord' | 'showEnglish'; label: string; detail: string }[] = [
  { key: 'polite', label: 'با «شما» حرف بزن', detail: 'برای دکتر، معلم و غریبه‌ها' },
  { key: 'sayEachWord', label: 'هر کلمه رو همون موقع بگو', detail: 'وقتی خاموشه، فقط «بگو» حرف می‌زنه' },
  { key: 'showEnglish', label: 'انگلیسی رو هم نشون بده', detail: 'برای کسی که فارسی نمی‌خونه' },
]
const sizes: [ButtonSize, string][] = [['normal', 'معمولی'], ['large', 'بزرگ'], ['largest', 'خیلی بزرگ']]
const layouts: [Letters, string][] = [['standard', 'معمولی'], ['alphabet', 'الفبایی، بزرگ‌تر']]

const number = (value: number) => value.toLocaleString('fa')

export function SettingsDialog({ settings, voiceName, onChange, onEditBoard, onName, onClose }: Props) {
  const { name } = usePersonal()
  const clips = clipCount()
  const all = clipsNeeded()
  let voiceProgress = 'صدای برنامه کامله.'
  if (clips === 0) voiceProgress = 'صدای خود برنامه هنوز ساخته نشده.'
  else if (clips < all) voiceProgress = `${number(clips)} از ${number(all)} صدای برنامه آماده‌ست.`
  return (
    <Dialog title="تنظیمات" onClose={onClose}>
      <div className="stack">
        <button type="button" className="choice" onClick={onEditBoard}>
          دکمه اضافه کن یا تغییر بده
        </button>
        <button type="button" className="choice" onClick={onName}>
          {name ? `اسم من: ${name.text}` : 'اسم من رو بنویس'}
        </button>
      </div>
      <Choice
        title="اندازه‌ی دکمه‌ها"
        detail="دکمه‌ی بزرگ‌تر یعنی صفحه‌های بیشتر. بهتره یکی رو انتخاب کنی و عوضش نکنی، تا جاها یادت بمونه."
        options={sizes}
        value={settings.size}
        onChange={(size) => onChange({ ...settings, size })}
      />
      <Choice
        title="حرف‌های کیبورد"
        options={layouts}
        value={settings.letters}
        onChange={(letters) => onChange({ ...settings, letters })}
      />
      {switches.map(({ key, label, detail }) => (
        <label key={key} className="switch">
          <input
            type="checkbox"
            checked={settings[key]}
            onChange={(event) => onChange({ ...settings, [key]: event.target.checked })}
          />
          <span>
            {label}
            <small>{detail}</small>
          </span>
        </label>
      ))}
      <p>{voiceProgress}</p>
      <p>
        {voiceName ? (
          <>
            هر چی صدای آماده نداره، صدای فارسی این دستگاه می‌گه: <bdi>{voiceName}</bdi>
          </>
        ) : (
          'این دستگاه صدای فارسی نداره. چیزی که صدای آماده یا ضبط‌شده نداره، فقط نوشته می‌شه.'
        )}
      </p>
      <p>دکمه‌ها، عکس‌ها و صداهای تو فقط توی همین مرورگر می‌مونن و هنوز نسخه‌ی پشتیبان ندارن.</p>
      <p className="credits" lang="en" dir="ltr">
        Pictures: <a href="https://mulberrysymbols.org">Mulberry Symbols</a> © 2018-2026 Steve Lee, and{' '}
        <a href="https://openmoji.org">OpenMoji</a>, both{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Some are flipped to read
        right to left. The blue and orange diagrams were drawn for this app. Font: Vazirmatn, SIL Open Font
        License.
      </p>
      <button type="button" className="control" onClick={onClose}>
        بستن
      </button>
    </Dialog>
  )
}

interface ChoiceProps<T extends string> {
  title: string
  detail?: string
  options: [T, string][]
  value: T
  onChange: (value: T) => void
}

function Choice<T extends string>({ title, detail, options, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset className="field">
      <legend>{title}</legend>
      <div className="choices">
        {options.map(([option, label]) => (
          <label key={option} className="choice">
            <input
              type="radio"
              name={title}
              className="sr-only"
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {label}
          </label>
        ))}
      </div>
      {detail && <p className="detail">{detail}</p>}
    </fieldset>
  )
}
