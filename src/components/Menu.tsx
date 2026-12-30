import { useTexts } from '../lib/texts'
import { Icon, type IconName } from './Icon'
import { UpdateRow } from './UpdateRow'

export type MenuChoice = 'cards' | 'backup' | 'guide' | 'settings' | 'offline' | 'about'

/** What «تنظیمات» opens. The way back is «خونه», in the bottom row. */
export function Menu({ onChoose }: { onChoose: (choice: MenuChoice) => void }) {
  const t = useTexts()
  const choices: [MenuChoice, IconName, string][] = [
    ['cards', 'cards', t.myCards],
    ['backup', 'backup', t.backup],
    ['guide', 'question', t.seeGuide],
    ['settings', 'settings', t.more],
    ['offline', 'download', t.offline],
    // Right above the version of the app.
    ['about', 'info', t.about],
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
