import { useId } from 'react'
import { usePersonal } from '../lib/personal'
import { useLanguage, useTexts, type Language } from '../lib/texts'
import { Icon, type IconName } from './Icon'

export type MenuChoice = 'keyboard' | 'history' | 'buttons' | 'name' | 'settings'

/** Each in its own language, so that anyone can find the way back. */
const languages: [Language, string][] = [['fa', 'فارسی'], ['en', 'English']]

interface Props {
  onLanguage: (language: Language) => void
  onChoose: (choice: MenuChoice) => void
  onClose: () => void
}

/** What «تنظیمات» opens. The way back is the last row, as wide as the others. */
export function Menu({ onLanguage, onChoose, onClose }: Props) {
  const { name } = usePersonal()
  const t = useTexts()
  const language = useLanguage()
  const id = useId()
  const choices: [MenuChoice, IconName, string][] = [
    ['keyboard', 'keyboard', t.keyboard],
    ['history', 'history', t.history],
    ['buttons', 'buttons', t.myButtons],
    ['name', 'name', name ? t.myName(name.text) : t.writeName],
    ['settings', 'settings', t.more],
  ]
  return (
    <div className="menu" dir={t.dir}>
      <div className="row" role="radiogroup" aria-labelledby={id}>
        <Icon name="language" />
        <span id={id}>{t.menuLanguage}</span>
        <div className="languages">
          {languages.map(([each, label]) => (
            <label key={each} lang={each}>
              <input type="radio" name="language" className="sr-only" checked={language === each} onChange={() => onLanguage(each)} />
              {label}
            </label>
          ))}
        </div>
      </div>
      {choices.map(([choice, icon, label]) => (
        <button key={choice} type="button" className="row" onClick={() => onChoose(choice)}><Icon name={icon} /><span>{label}</span></button>
      ))}
      <button type="button" className="row" onClick={onClose}><Icon name="back" /><span>{t.close}</span></button>
    </div>
  )
}
