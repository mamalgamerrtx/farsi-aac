import { useTexts } from '../lib/texts'
import { Icon } from './Icon'

/** Turns the dark mode on and off. It is on the first page too, before anything else is asked. */
export function Moon({ dark, onDark }: { dark: boolean; onDark: () => void }) {
  const t = useTexts()
  return <button type="button" className="moon" aria-label={t.dark} aria-pressed={dark} onClick={onDark}><Icon name="moon" /></button>
}
