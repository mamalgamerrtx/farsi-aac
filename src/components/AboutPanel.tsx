import { boardClips } from '../data/board'
import { channel } from '../lib/guide'
import { hasClip } from '../lib/player'
import { contact } from '../lib/social'
import { useTexts } from '../lib/texts'
import { Icon } from './Icon'
import { hue } from './Words'

/** Who makes the app, and then the app itself. */
export function AboutPanel({ voiceName }: { voiceName: string | undefined }) {
  const t = useTexts()
  const [first, middle, last] = t.contact
  const needed = boardClips()
  const [clips, all] = [needed.filter(hasClip).length, needed.length]
  let voiceProgress = t.voiceDone
  if (clips === 0) voiceProgress = t.voiceNone
  else if (clips < all) voiceProgress = t.voicePart(t.number(clips), t.number(all))
  return (
    <div className="list" dir={t.dir}>
      <h3 className="about-me">{t.aboutMe}</h3>
      <p>{t.whatIMake}</p>
      <p>{t.myChannel}</p>
      <a className="opens channel" style={hue(15)} href={channel.address} target="_blank" rel="noopener noreferrer">
        <b><Icon name="video" />{t.channel}</b>
        <span lang="en" dir="ltr">{channel.name}</span>
      </a>
      <p className="contact">
        {first} <a lang="en" dir="ltr" href={`mailto:${contact.email}`}>{contact.email}</a>{' '}
        {middle} <a lang="en" dir="ltr" href={`https://t.me/${contact.telegram.slice(1)}`} target="_blank" rel="noopener noreferrer">{contact.telegram}</a>
        {last === '.' ? last : ` ${last}`}
      </p>
      <h3>{t.aboutApp}</h3>
      {/* It opens here and not in a new window, which an iPhone may show without a way back. The page
          leads back to the board, and the message is still there. */}
      <p><a className="what-it-is" href={t.dir === 'rtl' ? './about.html' : './about.html#english'}>{t.whatItIs}</a></p>
      <p>{voiceProgress}</p>
      <p>{voiceName ? <>{t.deviceVoice} <bdi>{voiceName}</bdi></> : t.noDeviceVoice}</p>
      <p>{t.onlyHere}</p>
      <p className="credits" lang="en" dir="ltr">
        Pictures: <a href="https://mulberrysymbols.org">Mulberry Symbols</a> © 2018-2026 Steve Lee, and{' '}
        <a href="https://openmoji.org">OpenMoji</a>, both{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Shown in softer colors, and some
        are flipped to read right to left. The blue and orange diagrams were drawn for this app. Font: Vazirmatn, SIL
        Open Font License.
      </p>
      <p className="credits" lang="en" dir="ltr">
        The Mana voice: <a href="https://github.com/mallahyari/tiny-ava">Powered by tiny-ava (Mehdi Allahyari / OncillaAI)</a>,{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, stored in half precision. It is a computer
        voice, from recordings of Nasl-e-Mana magazine in the <a href="https://github.com/MahtaFetrat/ManaTTS-Persian-Speech-Dataset">Mana-TTS</a> dataset, CC0.
      </p>
    </div>
  )
}
