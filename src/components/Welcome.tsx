import { useId } from 'react'
import { useTexts, type Language } from '../lib/texts'
import { Icon } from './Icon'
import { Languages } from './Languages'
import { hue } from './Words'

interface Props {
  manyColors: boolean
  onLanguage: (language: Language) => void
  onNew: () => void
  onReturning: () => void
}

/** The first page on a new device: a language, and two ways in. */
export function Welcome({ manyColors, onLanguage, onNew, onReturning }: Props) {
  const t = useTexts()
  const id = useId()
  const way = (color: number, label: string, detail: string, onPress: () => void) => (
    <button type="button" className="opens way" style={hue(color)} onClick={onPress}>
      <b>{label}</b>
      <span>{detail}</span>
    </button>
  )
  return (
    <div className="app welcome" data-colors={manyColors ? 'many' : 'one'}>
      <main dir={t.dir}>
        <div className="welcome-language">
          <Icon name="language" />
          <span id={id} className="sr-only">{t.menuLanguage}</span>
          <Languages labelledBy={id} onLanguage={onLanguage} />
        </div>
        <div className="hello">
          <h1>{t.hello}</h1>
          <p>{t.whatItDoes}</p>
        </div>
        <div className="ways">
          {way(150, t.newHere, t.newHereDetail, onNew)}
          {way(215, t.beenHere, t.beenHereDetail, onReturning)}
        </div>
      </main>
    </div>
  )
}
