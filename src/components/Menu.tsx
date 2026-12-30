import { useTexts } from '../lib/texts'
import { Icon, type IconName } from './Icon'
import { UpdateRow } from './UpdateRow'

export type MenuChoice = 'keyboard' | 'history' | 'cards' | 'offline' | 'backup' | 'guide' | 'settings'

/** What «تنظیمات» opens. The way back is «خونه», in the bottom row. */
export function Menu({ onChoose }: { onChoose: (choice: MenuChoice) => void }) {
  const t = useTexts()
  const choices: [MenuChoice, IconName, string][] = [
    ['keyboard', 'keyboard', t.keyboard],
    ['history', 'history', t.history],
    ['cards', 'cards', t.myCards],
    ['backup', 'backup', t.backup],
    ['guide', 'question', t.seeGuide],
    ['settings', 'settings', t.more],
    // Next to the updates, because both get something from the internet.
    ['offline', 'download', t.offline],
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
