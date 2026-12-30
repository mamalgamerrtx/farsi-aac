import { usePersonal } from '../lib/personal'
import { useTexts } from '../lib/texts'
import { Icon, type IconName } from './Icon'
import { UpdateRow } from './UpdateRow'

export type MenuChoice = 'keyboard' | 'history' | 'cards' | 'name' | 'offline' | 'backup' | 'guide' | 'settings'

/** What «تنظیمات» opens. The way back is «خونه», in the bottom row. */
export function Menu({ onChoose }: { onChoose: (choice: MenuChoice) => void }) {
  const { name } = usePersonal()
  const t = useTexts()
  const choices: [MenuChoice, IconName, string][] = [
    ['keyboard', 'keyboard', t.keyboard],
    ['history', 'history', t.history],
    ['cards', 'cards', t.myCards],
    ['name', 'name', name ? t.myName(name.text) : t.writeName],
    ['offline', 'download', t.offline],
    ['backup', 'backup', t.backup],
    ['guide', 'question', t.seeGuide],
    ['settings', 'settings', t.more],
  ]
  return (
    <div className="menu" dir={t.dir}>
      {choices.map(([choice, icon, label]) => (
        <button key={choice} type="button" className="row" onClick={() => onChoose(choice)}><Icon name={icon} /><span>{label}</span></button>
      ))}
      <UpdateRow />
    </div>
  )
}
