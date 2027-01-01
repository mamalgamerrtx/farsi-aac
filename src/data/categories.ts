// What each step of the board shows. Every word and phrase of words.json is in
// exactly one category, in the order it has there. The places in words.json say
// what comes first, so moving a word here never changes its id or its clip.
import { findItem, items, type Item } from './board'

export type Step = 'who' | 'what' | 'do' | 'phrases'

export interface Category {
  id: string
  label: string
  english: string
  /** An entry in pictures.json. */
  picture: string
  /** The hue of its color. All categories are equally light. */
  hue: number
  /** Whole sentences need wide buttons. */
  phrases?: boolean
  /** Each part starts on a new page. */
  parts: Item[][]
  /** Where the person's own buttons in it are saved. The first is where a new one goes. */
  pages: string[]
  /** Of the person's own buttons only those of this filter, right after the words. */
  ownGroup?: string
}

const pick = (...ids: string[]) => ids.map((id) => findItem(id)!)
const byRow = (a: Item, b: Item) =>
  a.tablet.row - b.tablet.row || a.tablet.column_from_right - b.tablet.column_from_right
const byColumn = (a: Item, b: Item) =>
  a.tablet.column_from_right - b.tablet.column_from_right || a.tablet.row - b.tablet.row
const folder = (id: string, but: Item[] = []) =>
  items.filter((item) => item.folder === id && !but.includes(item)).sort(byRow)
/** The columns of the home page each hold one kind of word. */
const home = (from: number, to = from, but: Item[] = []) =>
  items
    .filter((item) => {
      const column = item.tablet.column_from_right
      return item.folder === 'home' && column >= from && column <= to && !but.includes(item)
    })
    .sort(byColumn)

const manners = pick('phrase-41', 'phrase-42', 'phrase-44')
const nowAndLater = pick('home-now', 'home-later')
const howMuch = pick('words-how-much')
const numbers = folder('time').filter((item) => item.type === 'number')

export const mine = 'mine'

export const categories: Category[] = [
  { id: 'phrases', label: 'جمله‌ها', english: 'Phrases', picture: 'folder-phrases', hue: 215, phrases: true, pages: ['phrases'], parts: [[...home(1), ...manners, ...folder('phrases', manners)]] },
  { id: 'people', label: 'آدم‌ها', english: 'People', picture: 'folder-people', hue: 85, pages: ['people'], parts: [[...home(2), ...folder('people')]] },
  { id: 'do', label: 'کارها', english: 'Actions', picture: 'folder-actions', hue: 150, pages: ['actions'], parts: [[...home(4, 7), ...folder('actions')]] },
  { id: 'food', label: 'خوراکی‌ها', english: 'Food and drink', picture: 'folder-food', hue: 55, pages: ['food'], parts: [folder('food')] },
  { id: 'feel', label: 'حس و بدن', english: 'Feelings and body', picture: 'folder-feelings', hue: 15, pages: ['feelings', 'body'], parts: [folder('feelings'), folder('body')] },
  { id: 'place', label: 'جا و زمان', english: 'Places and time', picture: 'folder-places', hue: 255, pages: ['places', 'time'], parts: [folder('places'), [...nowAndLater, ...folder('time', numbers)]] },
  { id: 'things', label: 'چیزها', english: 'Things, colors, numbers', picture: 'folder-things', hue: 115, pages: ['things'], parts: [[...folder('things'), ...numbers]] },
  { id: 'activities', label: 'سرگرمی‌ها', english: 'Activities', picture: 'folder-activities', hue: 280, pages: ['activities'], parts: [folder('activities')] },
  { id: 'ask', label: 'سؤال‌ها', english: 'Questions', picture: 'home-what', hue: 305, pages: [], parts: [[...home(3), ...howMuch]] },
  { id: 'words', label: 'کلمه‌ها', english: 'Words', picture: 'folder-words', hue: 335, pages: ['words'], parts: [[...home(8, 10, nowAndLater), ...folder('words', howMuch)]] },
  { id: mine, label: 'کارت‌های من', english: 'My cards', picture: 'folder-interests', hue: 185, pages: ['favorites', 'interests'], parts: [] },
]
export const findCategory = (id: string) => categories.find((category) => category.id === id)!
export const categoryOfPage = (page: string) => categories.find(({ pages }) => pages.includes(page))

/** From the right. Farsi puts the verb last: «من آب می‌خوام». */
export const steps: { id: Step; label: string; english: string; hue: number }[] = [
  { id: 'who', label: 'کی؟', english: 'Who?', hue: findCategory('people').hue },
  { id: 'what', label: 'چی؟ / کجا؟', english: 'What? Where?', hue: findCategory('place').hue },
  { id: 'do', label: 'چیکار؟', english: 'Doing what?', hue: findCategory('do').hue },
  { id: 'phrases', label: 'جمله‌ها', english: 'Phrases', hue: findCategory('phrases').hue },
]

/** The six words a step starts with. The rest are one press away, in their category. */
export const firstWords: Record<'who' | 'do', Item[]> = {
  who: pick('home-i', 'home-you-informal', 'home-he-she', 'home-we', 'home-you-polite', 'home-they'),
  do: pick('home-verb-want', 'home-verb-like', 'home-verb-can', 'home-verb-go', 'home-verb-have', 'home-verb-be'),
}
/** «آدم‌های دیگه», behind the six of «کی؟»: everyone but those six. From «چی؟» the category has them all. */
export const otherPeople: Category = {
  ...findCategory('people'),
  parts: findCategory('people').parts.map((part) => part.filter((item) => !firstWords.who.includes(item))),
}
/** «چی؟ / کجا؟». People remember where a category is, so a new one goes last. «کارت‌های من» is the wide button over them. */
export const whatCategories = ['food', 'people', 'place', 'things', 'feel', 'ask', 'words', 'activities'].map(findCategory)

/** «با», «و» and «این» need another word after them, so they don't move on to the verb. */
export const staysAfter = 'words'

/** Always there, at the top. These speak at once, from everywhere but the settings. */
export const alwaysThere = pick('home-no', 'home-yes', 'home-enough', 'home-help')

/** Behind «فوری». «بسه» and «کمک» are always there, so they aren't here again. */
export const urgent = pick(
  'phrase-27', 'phrase-30', 'phrase-11', 'feelings-im-getting-overwhelmed', 'phrase-15',
)
