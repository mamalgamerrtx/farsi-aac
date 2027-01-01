// The groups that «جمله‌ها» can be narrowed down to. words.json has twelve small groups
// of five. Close ones are together here, because twelve are too many to choose from.
// Every phrase is in exactly one. A name can be changed here without changing anything else.
import type { Item } from './board'
import { findCategory, mine, type Category } from './categories'

interface Filter {
  id: string
  label: string
  english: string
  picture: string
  hue: number
  /** The groups of words.json. */
  groups: string[]
  /** What isn't in a group there, or fits better here. */
  also?: string[]
}

const filters: Filter[] = [
  { id: 'greetings', label: 'سلام و احوال‌پرسی', english: 'Greetings and thanks', picture: 'home-hello', hue: 55, groups: ['Greetings', 'Courtesy', 'Persian occasions'], also: ['home-hello'] },
  { id: 'refusing', label: 'نه گفتن', english: 'Saying no', picture: 'home-no', hue: 15, groups: ['Refusing', 'My decision'], also: ['home-no', 'home-dont-do-that', 'home-enough'] },
  { id: 'rest', label: 'نیاز به استراحت', english: 'Needing a rest', picture: 'home-verb-rest', hue: 255, groups: ['Time and space'] },
  { id: 'talking', label: 'حرف زدن با من', english: 'Talking with me', picture: 'home-verb-talk', hue: 150, groups: ['How to talk with me', 'Understanding'], also: ['phrase-34', 'phrase-35'] },
  { id: 'body', label: 'بدنم', english: 'My body', picture: 'folder-body', hue: 335, groups: ['Body and senses'] },
  { id: 'help', label: 'کمک و امنیت', english: 'Help and safety', picture: 'home-help', hue: 85, groups: ['Safety and about me'], also: ['home-help', 'home-something-wrong'] },
  { id: 'chatting', label: 'گپ زدن', english: 'Chatting', picture: 'folder-phrases', hue: 280, groups: ['Chatting', 'Sharing and fixing'], also: ['home-yes'] },
]

const all = findCategory('phrases')
const chosenByHand = new Set(filters.flatMap(({ also = [] }) => also))
const fits = ({ groups, also }: Filter) => (item: Item) =>
  also?.includes(item.id) || (!chosenByHand.has(item.id) && !!item.group && groups.includes(item.group))

export const phraseFilters: Category[] = filters.map((filter) => ({
  ...filter, phrases: true, pages: all.pages, ownGroup: filter.id, parts: [all.parts.flat().filter(fits(filter))],
}))
/** «جمله‌های من»: all that the person made here. */
export const ownPhrases: Category = { ...findCategory(mine), id: 'own', label: 'جمله‌های من', english: 'My phrases', phrases: true, pages: all.pages, parts: [] }
export const findFilter = (id: string | undefined) => [...phraseFilters, ownPhrases].find((filter) => filter.id === id)
