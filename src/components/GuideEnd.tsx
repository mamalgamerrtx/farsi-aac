import { channel } from '../lib/guide'
import { useTexts } from '../lib/texts'
import { Icon } from './Icon'
import { hue } from './Words'

/** After the last step: a welcome, where to find more, and the way to the board. */
export function GuideEnd({ manyColors, onBegin }: { manyColors: boolean; onBegin: () => void }) {
  const t = useTexts()
  return (
    <div className="app welcome" data-colors={manyColors ? 'many' : 'one'}>
      <main className="end" dir={t.dir}>
        <div className="hello">
          <h1>{t.welcome}</h1>
          <p>{t.encouragement}</p>
        </div>
        <div className="ways">
          <button type="button" className="opens way" style={hue(150)} onClick={onBegin}><b>{t.letsGo}</b></button>
          <a className="opens way" style={hue(15)} href={channel.address} target="_blank" rel="noopener noreferrer">
            <span>{t.moreHelp}</span>
            <b><Icon name="video" />{t.channel}</b>
            <span lang="en" dir="ltr">{channel.name}</span>
          </a>
        </div>
      </main>
    </div>
  )
}
