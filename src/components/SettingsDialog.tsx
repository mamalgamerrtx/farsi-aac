import { useEffect, useRef } from 'react'
import { clipsNeeded } from '../data/board'
import { clipCount } from '../lib/player'
import type { Settings } from '../lib/storage'

interface Props {
  settings: Settings
  voiceName: string | undefined
  onChange: (settings: Settings) => void
  onClose: () => void
}

const switches: { key: keyof Settings; label: string; detail: string }[] = [
  { key: 'polite', label: 'با «شما» حرف بزن', detail: 'برای دکتر، معلم و غریبه‌ها' },
  { key: 'sayEachWord', label: 'هر کلمه رو همون موقع بگو', detail: 'وقتی خاموشه، فقط «بگو» حرف می‌زنه' },
  { key: 'showEnglish', label: 'انگلیسی رو هم نشون بده', detail: 'برای کسی که فارسی نمی‌خونه' },
]

const number = (value: number) => value.toLocaleString('fa')

export function SettingsDialog({ settings, voiceName, onChange, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
  }, [])

  const clips = clipCount()
  const all = clipsNeeded()
  let voiceProgress = 'صدای برنامه کامله.'
  if (clips === 0) voiceProgress = 'صدای خود برنامه هنوز ساخته نشده.'
  else if (clips < all) voiceProgress = `${number(clips)} از ${number(all)} صدای برنامه آماده‌ست.`
  return (
    <dialog ref={dialog} className="settings" aria-labelledby="settings-title" onClose={onClose}>
      <h2 id="settings-title">تنظیمات</h2>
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
      {clips < all && (
        <p>
          {voiceName ? (
            <>
              بقیه رو صدای فارسی این دستگاه می‌گه: <bdi>{voiceName}</bdi>
            </>
          ) : (
            'این دستگاه صدای فارسی نداره. کلمه‌های بی‌صدا فقط نوشته می‌شن.'
          )}
        </p>
      )}
      <p className="credits" lang="en" dir="ltr">
        Pictures: <a href="https://mulberrysymbols.org">Mulberry Symbols</a> © 2018-2026 Steve Lee, and{' '}
        <a href="https://openmoji.org">OpenMoji</a>, both{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Some are flipped to read
        right to left. The blue and orange diagrams were drawn for this app. Font: Vazirmatn, SIL Open Font
        License.
      </p>
      <button type="button" className="control" onClick={() => dialog.current?.close()}>
        بستن
      </button>
    </dialog>
  )
}
