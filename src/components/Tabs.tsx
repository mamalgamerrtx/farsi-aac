import { useTexts } from '../lib/texts'
import { Icon, type IconName } from './Icon'

export type Tab = 'feel' | 'talk' | 'settings'

/** The three parts of the app, at the very bottom. «گویا» is in the middle, and the settings are where they always were, on the left. */
export function Tabs({ now, onTab }: { now: Tab; onTab: (tab: Tab) => void }) {
  const t = useTexts()
  const tabs: [Tab, IconName, string][] = [['feel', 'heart', t.feelTab], ['talk', 'speech', t.talkTab], ['settings', 'settings', t.settings]]
  return (
    <nav className="tabs" aria-label={t.tabs} dir="rtl" data-arrows>
      {tabs.map(([tab, icon, name]) => (
        <button key={tab} type="button" className={tab === 'talk' ? undefined : `open-${tab}`} aria-current={now === tab ? 'page' : undefined} onClick={() => onTab(tab)}>
          <Icon name={icon} />
          <span>{name}</span>
        </button>
      ))}
    </nav>
  )
}
