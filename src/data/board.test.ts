import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { findItem, folders, items, pictureFor, thatFormAfter, verbForms } from './board'

it('gives every button its own place', () => {
  const places = [
    ...items.map((item) => `${item.folder} ${item.tablet.row} ${item.tablet.column_from_right}`),
    ...folders.map(({ position }) => `home ${position.row} ${position.column_from_right}`),
  ]
  expect(new Set(places).size).toBe(places.length)
})

it('keeps folder buttons free on every page', () => {
  const taken = new Set(folders.map(({ position }) => `${position.row} ${position.column_from_right}`))
  const clashes = items.filter((item) => taken.has(`${item.tablet.row} ${item.tablet.column_from_right}`))
  expect(clashes).toEqual([])
})

it('has a file for every picture', () => {
  for (const id of [...items.map((item) => item.id), ...folders.map((folder) => `folder-${folder.id}`)]) {
    const picture = pictureFor(id)
    if (picture && 'file' in picture) expect(existsSync(`public/symbols/${picture.file}`), id).toBe(true)
  }
})

it('shows each verb button as the voice says it', () => {
  for (const item of items.filter((item) => item.verb)) {
    const forms = verbForms(item.verb!)
    expect(forms.present?.I ?? forms.past?.he_she, item.id).toBe(item.label)
  }
})

it('knows the words named in the verb rules', () => {
  for (const id of thatFormAfter) expect(findItem(id), id).toBeDefined()
})
