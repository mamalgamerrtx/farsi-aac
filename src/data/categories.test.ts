import { expect, it } from 'vitest'
import { folders, items } from './board'
import { categories, firstWords, steps, urgent, whatCategories } from './categories'

it('has every word and phrase in exactly one category', () => {
  const shown = categories.flatMap(({ parts }) => parts.flat().map(({ id }) => id))
  expect(shown.sort()).toEqual(items.map(({ id }) => id).sort())
})

it('leads to every category from a step', () => {
  const reached = new Set([...whatCategories.map(({ id }) => id), 'people', 'do', 'phrases'])
  expect(categories.filter(({ id }) => !reached.has(id))).toEqual([])
})

it('has a category for every page that own buttons can be saved in', () => {
  const pages = categories.flatMap(({ pages }) => pages)
  expect(new Set(pages).size).toBe(pages.length)
  expect(pages.sort()).toEqual(['favorites', ...folders.map(({ id }) => id)].sort())
})

it('puts the verb last, and knows all its first words', () => {
  expect(steps.map(({ id }) => id)).toEqual(['who', 'what', 'do', 'phrases'])
  expect([...firstWords.who, ...firstWords.do, ...urgent].every(Boolean)).toBe(true)
  expect(firstWords.do.every(({ verb }) => verb)).toBe(true)
})
