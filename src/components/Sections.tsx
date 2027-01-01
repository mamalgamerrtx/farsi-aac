import { categories, categoryOfPage, type Category } from '../data/categories'
import { ownPhrases, phraseFilters } from '../data/phraseFilters'
import { nextPlace } from '../lib/pages'
import { getPersonal, type PersonalButton } from '../lib/personal'
import { nameIn, useLanguage, useTexts } from '../lib/texts'
import { hue } from './Words'

/** Where a card goes: its section, and in «جمله‌ها» its group too. */
export interface Spot {
  section?: string
  group?: string
}
const phrases = 'phrases'
export const isWhole = ({ section, group }: Spot) => !!section && (section !== phrases || !!group)
export const spotOfCard = (button: PersonalButton): Spot => {
  const section = categoryOfPage(button.page)?.id
  return { section, group: section === phrases ? button.group ?? ownPhrases.id : undefined }
}

/** Puts a card there. In the section where it is already, it keeps its place. */
export function moved<T extends PersonalButton>(button: T, { section, group }: Spot): T | undefined {
  const next = categoryOfPage(button.page)?.id === section ? {} : nextPlace(section!, getPersonal().buttons)
  return next && { ...button, ...next, group: group === ownPhrases.id ? undefined : group }
}

const sections = categories.filter(({ pages }) => pages.length > 0)
/** The last one is for a sentence that fits nowhere. Each of them is in «جمله‌های من» anyway. */
const groups: Category[] = [...phraseFilters, { ...ownPhrases, label: 'فقط جمله‌های من', english: 'Only my phrases' }]

interface Props {
  spot: Spot
  /** The card is made in «جمله‌ها», so only the group is asked. */
  isPhrase?: boolean
  onChange: (spot: Spot) => void
}

/** «کدوم بخش؟»: every section a card can go in, with its own name and color. For «جمله‌ها» it asks for the group after that. */
export function Sections({ spot, isPhrase, onChange }: Props) {
  const t = useTexts()
  const language = useLanguage()
  const asksGroup = isPhrase || spot.section === phrases
  const question = asksGroup ? t.whichGroup : t.whichSection
  return (
    <div className="field" role="group" aria-label={question}>
      {asksGroup && !isPhrase && (
        <button type="button" className="other-section" onClick={() => onChange({})}>{t.otherSection}</button>
      )}
      <p className="asks">{question}</p>
      <div key={question} className="sections">
        {(asksGroup ? groups : sections).map((each) => (
          <button
            key={each.id}
            type="button"
            style={hue(each.hue)}
            aria-pressed={(asksGroup ? spot.group : spot.section) === each.id}
            onClick={() => onChange(asksGroup ? { section: phrases, group: each.id } : { section: each.id })}
          >
            {nameIn(language, each)}
          </button>
        ))}
      </div>
    </div>
  )
}
