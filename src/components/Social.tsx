import { social } from '../lib/social'
import { useTexts } from '../lib/texts'
import { Icon } from './Icon'

/** The pages of «دنیای اوتیسم». Each opens beside the app, so the board stays as it was. */
export function Social() {
  const t = useTexts()
  return (
    <div className="social" role="group" aria-label={t.channel}>
      {social.map(({ name, icon, address }) => (
        <a key={name} href={address} target="_blank" rel="noopener noreferrer" title={t.social[name]} aria-label={t.opensOutside(t.social[name])}>
          <Icon name={icon} />
        </a>
      ))}
    </div>
  )
}
