import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { pictureFor, type Item } from '../data/board'
import type { Category } from '../data/categories'
import { fadeIn } from '../lib/fade'
import { pagesOf, shapeOf, type Shape, type Slot } from '../lib/pages'
import { showButton, showItem, type Personal, type PersonalButton, type Shown } from '../lib/personal'
import type { Settings } from '../lib/storage'
import { nameIn, useLanguage, useTexts } from '../lib/texts'
import { useIsLow } from '../lib/useIsPhone'
import { useWheelPages } from '../lib/useWheelPages'
import { FitText } from './FitText'
import { Icon } from './Icon'
import { NameButton } from './Panels'
import { PictureView } from './PictureView'

// One rule holds on the board: a white button speaks, a colored button opens something. What is always there has colors of its own.

/** What every page of words needs to know. */
export interface Words {
  settings: Settings
  isPhone: boolean
  personal: Personal
  onWord: (item: Item) => void
  onPersonal: (button: PersonalButton) => void
  /** Makes a card. In «جمله‌ها» its section is known already. */
  onNew: (section?: string) => void
  onName: () => void
  /** The guide shows which way to scroll. */
  arrow?: 'down' | 'up'
}

export const hue = (value: number) => ({ '--h': value }) as CSSProperties

/** Only these need the small text. The other look-alikes are in different categories. */
const needsHint = new Set(['home-who', 'home-when', 'time-nine'])

function Face({ shown, settings, hint }: { shown: Shown; settings: Settings; hint?: string | null }) {
  const { picture, label, english } = shown
  // A color is the word itself, so it stays without pictures too.
  const drawing = settings.pictures || (picture && 'swatch' in picture) ? picture : undefined
  return (
    <>
      <PictureView picture={drawing} />
      <FitText text={label} />
      {hint && <small>{hint}</small>}
      {settings.showEnglish && english && <small className="english" lang="en" dir="ltr">{english}</small>}
    </>
  )
}

export function Word({ item, settings, onPress }: { item: Item; settings: Settings; onPress: () => void }) {
  const shown = showItem(item, settings.polite)
  return (
    <button type="button" className="word" data-id={item.id} lang="fa" aria-label={shown.hint ? `${shown.label} (${shown.hint})` : shown.label} onClick={onPress}>
      <Face shown={shown} settings={settings} hint={needsHint.has(item.id) ? shown.hint : undefined} />
    </button>
  )
}

/** Always the same number of rows, so buttons keep their size on a page that isn't full. */
export function Grid({ columns, rows, children }: Shape & { children: ReactNode }) {
  return <div className="grid" style={{ '--columns': columns, '--rows': rows } as CSSProperties}>{children}</div>
}

interface PagesProps {
  words: Words
  category: Category
  page: number
  onPage: (page: number) => void
}

/** The pages of a category, one above the other, and a number that leads straight to each. */
export function Pages({ words, category, page, onPage }: PagesProps) {
  const { settings, isPhone, personal, onWord, onPersonal } = words
  const t = useTexts()
  const language = useLanguage()
  const isLow = useIsLow()
  const shape = shapeOf(settings.size, isPhone, category.phrases, isLow)
  const pages = pagesOf(category, shape, personal.buttons)
  const area = useRef<HTMLElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  // Bigger buttons, a turned phone or a deleted button can leave fewer pages than before.
  const shownPage = Math.min(page, Math.max(1, pages.length))

  /** How far apart two pages are. */
  const step = () => {
    const [first, second] = scroller.current?.children ?? []
    return first && second ? second.getBoundingClientRect().top - first.getBoundingClientRect().top : 0
  }
  /** The page that a glide is on its way to. */
  const target = useRef<number>(undefined)
  const goTo = (next: number, glide = false) => {
    if (next < 1 || next > pages.length) return
    const top = (next - 1) * step()
    // A number leads straight there. Turning the wheel glides, unless the person has turned motion off.
    if (glide && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      target.current = next
      scroller.current?.scrollTo({ top, behavior: 'smooth' })
    } else if (scroller.current) {
      target.current = undefined
      scroller.current.scrollTop = top
    }
    onPage(next)
  }
  function onScroll() {
    const height = step()
    const now = height ? Math.round(scroller.current!.scrollTop / height) + 1 : 1
    if (target.current && target.current !== now) return
    target.current = undefined
    if (now !== shownPage) onPage(now)
  }
  useWheelPages(area, (by) => goTo(shownPage + by, true))
  // Coming back from a panel, or changing the button size, shows the same page.
  useLayoutEffect(() => goTo(shownPage), [settings.size, isPhone, isLow])
  // Many numbers don't all fit beside each other. The one of this page is always in sight.
  const numbers = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const now = numbers.current?.querySelector<HTMLElement>('[aria-current]')
    if (now) numbers.current!.scrollLeft = now.offsetLeft + (now.offsetWidth - numbers.current!.clientWidth) / 2
  }, [shownPage, pages.length])

  const show = (slot: Slot, i: number) => {
    if (slot && 'item' in slot) return <Word key={slot.item.id} item={slot.item} settings={settings} onPress={() => onWord(slot.item)} />
    const shown = slot && showButton(slot.button, settings.polite)
    if (!shown) return <span key={i} />
    return (
      <button key={slot.button.id} type="button" className="word own" data-id={slot.button.kind === 'word' ? slot.button.item : undefined} lang="fa" onClick={() => onPersonal(slot.button)}>
        <Face shown={shown} settings={settings} />
      </button>
    )
  }
  return (
    <section ref={area} className="pages" aria-label={nameIn(language, category)}>
      {pages.length > 0 ? (
        <div
          ref={scroller}
          className="scroller"
          onScroll={onScroll}
        >
          {pages.map((slots, i) => <Grid key={i} {...shape}>{slots.map(show)}</Grid>)}
        </div>
      ) : (
        <Invitation phrases={category.phrases} onNew={words.onNew} onName={words.onName} />
      )}
      {words.arrow && (words.arrow === 'down') === (shownPage === 1) && (
        <span key={words.arrow} className={`scroll-arrow ${words.arrow}`}><Icon name={words.arrow} /></span>
      )}
      <nav ref={numbers} className="numbers" aria-label={t.pages} data-arrows>
        {pages.length > 1 && pages.map((_, i) => (
          <button key={i} type="button" aria-label={t.page(t.number(i + 1))} aria-current={shownPage === i + 1 ? 'page' : undefined} onClick={() => {
            goTo(i + 1)
            if (shownPage !== i + 1) fadeIn(scroller.current)
          }}>
            <span>{t.number(i + 1)}</span>
          </button>
        ))}
      </nav>
    </section>
  )
}

function Invitation({ phrases, onNew, onName }: { phrases?: boolean; onNew: (section?: string) => void; onName: () => void }) {
  const t = useTexts()
  return (
    <div className="invitation" dir={t.dir}>
      <p>{phrases ? t.noPhrasesYet : t.collect}</p>
      <button type="button" className="opens" onClick={() => onNew(phrases ? 'phrases' : undefined)}>{phrases ? t.makePhrase : t.makeCard}</button>
      {!phrases && <NameButton onName={onName} />}
    </div>
  )
}

export function CategoryButton({ category, settings, onPress }: { category: Category; settings: Settings; onPress: () => void }) {
  const t = useTexts()
  const language = useLanguage()
  const name = nameIn(language, category)
  return (
    <button type="button" className="opens category" data-id={category.id} style={hue(category.hue)} aria-label={t.category(name)} onClick={onPress}>
      {settings.pictures && <PictureView picture={pictureFor(category.picture)} />}
      <span>
        <bdi>{name}</bdi>
        {settings.showEnglish && language !== 'en' && <small lang="en" dir="ltr">{category.english}</small>}
      </span>
    </button>
  )
}
