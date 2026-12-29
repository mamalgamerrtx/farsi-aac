import { useId } from 'react'
import { usePersonal } from '../lib/personal'
import { useTexts, type Language } from '../lib/texts'
import { Icon, type IconName } from './Icon'
import { Languages } from './Languages'

export type MenuChoice = 'keyboard' | 'history' | 'buttons' | 'name' | 'settings'

interface Props {
  onLanguage: (language: Language) => void
  onChoose: (choice: MenuChoice) => void
  onClose: () => void
}

/** What «تنظیمات» opens. The way back is the last row, as wide as the others. */
export function Menu({ onLanguage, onChoose, onClose }: Props) {
  const { name } = usePersonal()
  const t = useTexts()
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
      <div className="row">
        <Icon name="language" />
        <span id={id}>{t.menuLanguage}</span>
        <Languages labelledBy={id} onLanguage={onLanguage} />
      </div>
      {choices.map(([choice, icon, label]) => (
        <button key={choice} type="button" className="row" onClick={() => onChoose(choice)}><Icon name={icon} /><span>{label}</span></button>
      ))}
      <button type="button" className="row" onClick={onClose}><Icon name="back" /><span>{t.close}</span></button>
    </div>
  )
}
