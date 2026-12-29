import { useTexts, type Language } from '../lib/texts'
import { Icon } from './Icon'
import { Languages } from './Languages'
import { Moon } from './Moon'
import { hue } from './Words'

interface Props {
  manyColors: boolean
  dark: boolean
  onLanguage: (language: Language) => void
  onDark: () => void
  onNew: () => void
  onReturning: () => void
}

/** The first page on a new device: a language, light or dark, and two ways in. */
export function Welcome({ manyColors, dark, onLanguage, onDark, onNew, onReturning }: Props) {
  const t = useTexts()
  const way = (color: number, label: string, detail: string, onPress: () => void) => (
    <button type="button" className="opens way" style={hue(color)} onClick={onPress}>
      <b>{label}</b>
      <span>{detail}</span>
    </button>
  )
  return (
    <div className="app welcome" data-colors={manyColors ? 'many' : 'one'}>
      <main dir={t.dir}>
        <div className="welcome-top">
          <Moon dark={dark} onDark={onDark} />
          <i />
          <Icon name="language" />
          <Languages onLanguage={onLanguage} />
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
