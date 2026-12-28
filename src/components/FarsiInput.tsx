import { useId, useState } from 'react'
import { useTexts } from '../lib/texts'
import { eraseLast, Keys, type Letters } from './Keys'

interface Props {
  label: string
  detail?: string
  value: string
  letters: Letters
  maxLength: number
  onChange: (value: string) => void
}

/** A text box that also works on a device with no Farsi keyboard. */
export function FarsiInput({ label, detail, value, letters, maxLength, onChange }: Props) {
  const [showKeys, setShowKeys] = useState(false)
  const id = useId()
  const t = useTexts()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="text-row">
        <input
          id={id}
          type="text"
          dir="auto"
          autoComplete="off"
          // The device's own keyboard would cover these keys.
          inputMode={showKeys ? 'none' : 'text'}
          maxLength={maxLength}
          value={value}
          aria-describedby={detail ? `${id}-detail` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        <button type="button" className="choice" aria-pressed={showKeys} onClick={() => setShowKeys(!showKeys)}>
          {t.farsiKeyboard}
        </button>
      </div>
      {detail && (
        <p id={`${id}-detail`} className="detail">
          {detail}
        </p>
      )}
      {showKeys && (
        <Keys
          letters={letters}
          onKey={(character) => value.length < maxLength && onChange(value + character)}
          onErase={() => onChange(eraseLast(value))}
        />
      )}
    </div>
  )
}
