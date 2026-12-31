import { findCategory, firstWords, otherPeople, steps, whatCategories, type Step } from '../data/categories'
import { nameIn, useLanguage, useTexts } from '../lib/texts'
import { Icon } from './Icon'
import { CategoryButton, Grid, hue, Pages, Word, type Words } from './Words'

/** Where the person is: a step, and the category that is open in it. */
export interface Place {
  step: Step
  category?: string
  page: number
}
export const topOf = (step: Step): Place => ({ step, page: 1 })

interface Props {
  words: Words
  place: Place
  onPlace: (place: Place) => void
}

/** The words of one question at a time. */
export function Steps({ words, place, onPlace }: Props) {
  const { settings, isPhone, onWord } = words
  const { step } = place
  const t = useTexts()
  const category = step === 'phrases' ? 'phrases' : place.category
  const open = (id: string) => onPlace({ step, category: id, page: 1 })

  let body
  if (category) {
    // From «کی؟», the six that it starts with don't come again.
    const shown = step === 'who' ? otherPeople : findCategory(category)
    body = <Pages key={category} words={words} category={shown} page={place.page} onPage={(page) => onPlace({ ...place, page })} />
  } else if (step === 'what') {
    body = (
      <div className="categories" data-arrows>
        <Grid columns={isPhone ? 2 : 3} rows={isPhone ? 5 : 3}>
          {whatCategories.map((each) => <CategoryButton key={each.id} category={each} settings={settings} onPress={() => open(each.id)} />)}
        </Grid>
      </div>
    )
  } else {
    const first = step === 'do' ? firstWords.do : firstWords.who
    const more = findCategory(step === 'do' ? 'do' : 'people')
    body = (
      <div key={step} className="first" data-arrows>
        <Grid columns={isPhone ? 2 : 3} rows={isPhone ? 3 : 2}>
          {first.map((item) => <Word key={item.id} item={item} settings={settings} onPress={() => onWord(item)} />)}
        </Grid>
        <button type="button" className="opens" style={hue(more.hue)} onClick={() => open(more.id)}>
          {step === 'do' ? t.moreActions : t.morePeople}
        </button>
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
