import { expect, it } from 'vitest'
import { findCategory } from './categories'
import { phraseFilters } from './phraseFilters'

it('has every phrase in exactly one filter, in the order of «جمله‌ها»', () => {
  const all = findCategory('phrases').parts.flat()
  const filtered = phraseFilters.flatMap(({ parts }) => parts.flat())
  expect(filtered.map(({ id }) => id).toSorted()).toEqual(all.map(({ id }) => id).toSorted())
  for (const { parts } of phraseFilters) expect(parts.flat()).toEqual(all.filter((item) => parts.flat().includes(item)))
})
