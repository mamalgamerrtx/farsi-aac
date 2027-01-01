// Cuts a category into pages of buttons that fit on the screen. Buttons never move
// for the size that a person uses, and a number leads straight to each page.
import type { Item, Position } from '../data/board'
import { findCategory, type Category } from '../data/categories'
import { freePlaces, type PersonalButton } from './personal'
import type { ButtonSize } from './storage'

export interface Shape { columns: number; rows: number }

/** Each size is bigger than the one before it both ways, or the change would be hard to see. */
const words: Record<'phone' | 'wide', Record<ButtonSize, Shape>> = {
  phone: { normal: { columns: 3, rows: 3 }, large: { columns: 2, rows: 3 }, largest: { columns: 2, rows: 2 } },
  wide: { normal: { columns: 5, rows: 3 }, large: { columns: 4, rows: 2 }, largest: { columns: 3, rows: 2 } },
}
const phrases: Record<ButtonSize, Shape> = {
  normal: { columns: 2, rows: 5 }, large: { columns: 2, rows: 4 }, largest: { columns: 1, rows: 4 },
}
/** A phone on its side is wide and low. Five rows would be too thin to read there. */
const lowPhrases = (size: ButtonSize, isPhone: boolean): Shape => ({ columns: size === 'largest' ? 2 : 3, rows: isPhone ? 2 : 3 })
export const shapeOf = (size: ButtonSize, isPhone: boolean, forPhrases = false, isLow = false) =>
  forPhrases ? (isLow ? lowPhrases(size, isPhone) : phrases[size]) : words[isPhone ? 'phone' : 'wide'][size]

/** An empty slot stays empty until a new button goes there, so the others keep their places. */
export type Slot = { item: Item } | { button: PersonalButton } | undefined

function cut<T>(list: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))
}

const isAt = (page: string, row: number, column: number) => (button: PersonalButton) =>
  button.page === page && button.place.row === row && button.place.column_from_right === column

/** The words of a category, then the person's own buttons in it. */
export function pagesOf({ parts, pages, ownGroup }: Category, { columns, rows }: Shape, buttons: PersonalButton[]): Slot[][] {
  const size = columns * rows
  if (ownGroup) {
    const ofGroup = buttons.filter((button) => pages.includes(button.page) && button.group === ownGroup)
    return cut<Slot>([...parts.flat().map((item) => ({ item })), ...ofGroup.map((button) => ({ button }))], size)
  }
  const own = pages.map((page) => {
    const slots: Slot[] = freePlaces(page, []).map(({ row, column_from_right }) => {
      const button = buttons.find(isAt(page, row, column_from_right))
      return button && { button }
    })
    return slots.slice(0, slots.findLastIndex(Boolean) + 1)
  })
  return [...parts.map((part): Slot[] => part.map((item) => ({ item }))), ...own].flatMap((list) => cut(list, size))
}

/** Where a new button in a category goes, or undefined when the category is full. */
export function nextPlace(category: string, buttons: PersonalButton[]): { page: string; place: Position } | undefined {
  for (const page of findCategory(category).pages) {
    const [place] = freePlaces(page, buttons)
    if (place) return { page, place }
  }
  return undefined
}
