import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { boardClips, names, voiceData } from '../data/board'
import { allClips } from './clips'
import { findNames } from './names'
import { looseKey } from './typing'

const found = (typed: string) => findNames(typed).map(({ label }) => label)

it('finds a name by its start, and by other ways to write it', () => {
  expect(found('')).toHaveLength(names.length)
  expect(found('مر').slice(0, 2).every((name) => name.startsWith('مر'))).toBe(true)
  for (const [typed, name] of [
    ['صحر', 'سحر'], ['حصین', 'حسین'], ['مهدي', 'مهدی'], ['مرتضا', 'مرتضی'], ['مایده', 'مائده'], ['محمد رضا', 'محمدرضا'],
    ['رؤیا', 'رویا'], ['فاطمة', 'فاطمه'], ['Husain', 'حسین'], ['Fatima', 'فاطمه'], ['Zaynab', 'زینب'], ['mahyar', 'مهیار'],
    ['Soroosh', 'سروش'], ['Said', 'سعید'],
  ] as const) expect(found(typed)[0], typed).toBe(name)
  expect(found('مکس')).toEqual([])
  expect(found('?')).toEqual([])
})

it('has every name once, and nobody has to say who they are to find theirs', () => {
  for (const key of [names.map(({ id }) => id), names.map(({ label }) => looseKey(label))]) expect(new Set(key).size).toBe(key.length)
  expect(names.every((name) => Object.keys(name).every((key) => ['id', 'label', 'romanized', 'also'].includes(key)))).toBe(true)
})

it('makes the clips of the names last, and keeps them apart from the board', () => {
  const clips = allClips(voiceData)
  const board = boardClips()
  expect(clips.slice(0, board.length).map(({ id }) => id)).toEqual(board)
  const rest = clips.slice(board.length)
  expect(rest.every(({ id, stage }) => id.startsWith('name-') && stage === 4)).toBe(true)
  // «هستی» is said by the board's own clip.
  expect(rest).toHaveLength(names.length - 1)
})

it('reads the names with vowel marks that belong to them', () => {
  const say = JSON.parse(readFileSync('voice/say.json', 'utf8')) as Record<string, { text: string }>
  const labels = new Map(names.map(({ id, label }) => [id, label]))
  for (const [id, { text }] of Object.entries(say)) if (id.startsWith('name-')) expect(text, id).toBe(labels.get(id))
})
