import { findCategory, firstWords, mine, otherPeople, steps, whatCategories, type Category, type Step } from '../data/categories'
import { findFilter, ownPhrases, phraseFilters } from '../data/phraseFilters'
import { nameIn, useLanguage, useTexts } from '../lib/texts'
import { Icon } from './Icon'
import { CategoryButton, Grid, hue, Pages, Word, type Words } from './Words'

/** Where the person is: a step, and the category that is open in it. */
export interface Place {
  step: Step
  category?: string
  page: number
  /** In «جمله‌ها»: the group that is shown, and whether the person is choosing one. Both are gone when they leave the step, so a forgotten filter never hides a phrase. */
  filter?: string
  choosing?: boolean
}
export const topOf = (step: Step): Place => ({ step, page: 1 })

interface Props {
  words: Words
  place: Place
  onPlace: (place: Place) => void
}

/** The words of one question at a time. */
export function Steps({ words, place, onPlace }: Props) {
  const { settings, isPhone, onWord, onNew } = words
  const { step } = place
  const t = useTexts()
  const language = useLanguage()
  const { category } = place
  const open = (id: string) => onPlace({ step, category: id, page: 1 })

  /** Makes a card. Away from the button beside it, and with no color, so nobody presses it for that one. */
  const plus = (name: string, section?: string) => (
    <button type="button" className="make-card" aria-label={name} title={name} onClick={() => onNew(section)}><Icon name="plus" /></button>
  )
  /** The wide button over the cards, and the plus. They are in the same place in every step. */
  const over = (category: Category, name: string) => (
    <div className="first-row">
      <button type="button" className="opens" style={hue(category.hue)} onClick={() => open(category.id)}>{name}</button>
      {plus(t.makeCard)}
    </div>
  )

  let body
  if (step === 'phrases') {
    const all = findCategory('phrases')
    const shown = findFilter(place.filter) ?? all
    const show = (id?: string) => onPlace({ step, filter: id, page: 1 })
    const name = shown === all ? t.allPhrases : nameIn(language, shown)
    body = (
      <div key={step} className="first phrases">
        <div className="first-row">
          <button type="button" className="opens filtered" style={hue(shown.hue)} dir={t.dir} aria-label={t.filterPhrases(name)} aria-expanded={!!place.choosing} onClick={() => onPlace({ ...place, choosing: !place.choosing })}>
            <Icon name="filter" /><span>{place.choosing ? t.whichPhrases : name}</span>
          </button>
          {plus(t.makePhrase, 'phrases')}
        </div>
        {place.choosing ? (
          <div className="filters" data-arrows>
            {[...phraseFilters, ownPhrases].map((each) => <CategoryButton key={each.id} category={each} settings={settings} onPress={() => show(each.id)} />)}
            <button type="button" className="opens all" onClick={() => show()}>{t.allPhrases}</button>
          </div>
        ) : <Pages key={shown.id} words={words} category={shown} page={place.page} onPage={(page) => onPlace({ ...place, page })} />}
      </div>
    )
  } else if (category) {
    // From «کی؟», the six that it starts with don't come again.
    const shown = step === 'who' ? otherPeople : findCategory(category)
    body = <Pages key={category} words={words} category={shown} page={place.page} onPage={(page) => onPlace({ ...place, page })} />
  } else if (step === 'what') {
    const own = findCategory(mine)
    body = (
      <div key={step} className="first categories" data-arrows>
        {over(own, nameIn(language, own))}
        <Grid columns={isPhone ? 2 : 4} rows={isPhone ? 4 : 2}>
          {whatCategories.map((each) => <CategoryButton key={each.id} category={each} settings={settings} onPress={() => open(each.id)} />)}
        </Grid>
      </div>
    )
  } else {
    const first = step === 'do' ? firstWords.do : firstWords.who
    body = (
      <div key={step} className="first" data-arrows>
        {step === 'do' ? over(findCategory('do'), t.moreActions) : over(findCategory('people'), t.morePeople)}
        <Grid columns={isPhone ? 2 : 3} rows={isPhone ? 3 : 2}>
          {first.map((item) => <Word key={item.id} item={item} settings={settings} onPress={() => onWord(item)} />)}
        </Grid>
      </div>
    )
  }
  const shownHue = category ? findCategory(category).hue : steps.find(({ id }) => id === step)!.hue
  return (
    <main className="steps tinted" style={hue(shownHue)}>
      {body}
    </main>
  )
}

interface BandProps {
  place: Place
  /** Puts English under the names too. */
  showEnglish: boolean
  onPlace: (place: Place) => void
}

/** The questions, at the very bottom. Any of them can be pressed at any moment, so none has to be answered. */
export function StepBand({ place, showEnglish, onPlace }: BandProps) {
  const t = useTexts()
  const language = useLanguage()
  return (
    <nav className="band" aria-label={t.steps} data-arrows>
      {steps.map((each) => {
        const name = nameIn(language, each)
        const isNow = each.id === place.step
        // With a category open, the step's own button leads back to where the step starts.
        const back = isNow && !!place.category
        return (
          <button key={each.id} type="button" dir={t.dir} aria-label={back ? t.backTo(name) : name} style={hue(each.hue)} aria-current={isNow ? 'step' : undefined} onClick={() => onPlace(topOf(each.id))}>
            <span data-shown={!back}>
              {name}
              {showEnglish && language !== 'en' && <small lang="en" dir="ltr">{each.english}</small>}
            </span>
            {/* Its room is always there, so no button changes its size. The phrases open at once and have no way back. */}
            {each.id !== 'phrases' && (
              <span data-shown={back}>
                <span className="way-back"><Icon name="back" />{t.goBack}</span>
                {showEnglish && language !== 'en' && <small lang="en" dir="ltr">Back</small>}
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
