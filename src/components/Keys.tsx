import { useState } from 'react'
import type { Settings } from '../lib/storage'

export type Letters = Settings['letters']

interface Props {
  letters: Letters
  onKey: (character: string) => void
  onErase: () => void
}

const halfSpace = '\u200c'
const erase = 'erase'

// Every row reads from the left, like the keys of a Farsi phone or computer.
const standard = ['ض ص ث ق ف غ ع ه خ ح ج چ', 'ش س ی ب ل ا ت ن م ک گ', 'ظ ط ژ ز ر ذ د پ و ئ آ']
// Alphabetical rows read from the right. Seven keys to a row makes them much wider.
const alphabet = ['آ ا ب پ ت ث ج', 'چ ح خ د ذ ر ز', 'ژ س ش ص ض ط ظ', 'ع غ ف ق ک گ ل', 'م ن و ه ی ئ ء']
const signs = ['۱ ۲ ۳ ۴ ۵ ۶ ۷ ۸ ۹ ۰', '. ، ؟ ! : ؛ « » ( )', '- / + = ٪ ء ؤ أ ً ّ']

const names: Record<string, string> = {
  '.': 'نقطه', '،': 'ویرگول', '؟': 'علامت سؤال', '!': 'علامت تعجب', ':': 'دو نقطه', '؛': 'نقطه‌ویرگول',
  '«': 'گیومه‌ی باز', '»': 'گیومه‌ی بسته', '(': 'پرانتز باز', ')': 'پرانتز بسته',
  '-': 'خط تیره', '/': 'خط کج', '+': 'به‌علاوه', '=': 'مساوی', '٪': 'درصد', 'ء': 'همزه', 'ً': 'تنوین', 'ّ': 'تشدید',
}

/** The keys alone. They never move, whatever is typed. */
export function Keys({ letters, onKey, onErase }: Props) {
  const [showSigns, setShowSigns] = useState(false)
  const alphabetical = letters === 'alphabet'
  const rows = (showSigns ? signs : alphabetical ? alphabet : standard).map((row) => row.split(' '))
  if (!showSigns && !alphabetical) rows.at(-1)!.push(erase)

  const eraseKey = (
    <button key={erase} type="button" className="key wide" aria-label="پاک کردن یه حرف" onClick={onErase}>
      ⌫
    </button>
  )
  return (
    <div className="keys" role="group" aria-label="صفحه‌کلید فارسی">
      {rows.map((row, i) => (
        <div key={i} className="key-row" dir={!showSigns && alphabetical ? 'rtl' : 'ltr'}>
          {row.map((character) =>
            character === erase ? (
              eraseKey
            ) : (
              <button
                key={character}
                type="button"
                className="key"
                aria-label={names[character]}
                onClick={() => onKey(character)}
              >
                {/* Marks like «ّ» need a letter to sit on. */}
                {/\p{M}/u.test(character) ? `ـ${character}` : character}
              </button>
            ),
          )}
        </div>
      ))}
      <div className="key-row" dir="ltr">
        <button type="button" className="key wide" onClick={() => setShowSigns(!showSigns)}>
          {showSigns ? 'الفبا' : '۱۲۳ ؟'}
        </button>
        <button type="button" className="key half" onClick={() => onKey(halfSpace)}>
          نیم‌فاصله
        </button>
        <button type="button" className="key space" onClick={() => onKey(' ')}>
          فاصله
        </button>
        {(showSigns || alphabetical) && eraseKey}
      </div>
    </div>
  )
}

/** Takes off the last letter, or a half-space together with the letter before it. */
export const eraseLast = (text: string) => [...text.replace(/\u200c+$/, '')].slice(0, -1).join('')
