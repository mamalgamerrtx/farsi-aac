import { useTexts } from '../lib/texts'
import { Icon } from './Icon'

/** One button with a sun and a moon. The one that is on is lit, and a press anywhere on it changes to the other. */
export function SunMoon({ dark, onDark }: { dark: boolean; onDark: () => void }) {
  const t = useTexts()
  return (
    <button type="button" className="sun-moon" role="switch" aria-label={t.dark} aria-checked={dark} onClick={onDark}>
      <span data-on={!dark}><Icon name="sun" /></span>
      <span data-on={dark}><Icon name="moon" /></span>
    </button>
  )
}
