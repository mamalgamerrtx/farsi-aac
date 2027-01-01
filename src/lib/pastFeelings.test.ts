import { beforeEach, expect, it, vi } from 'vitest'
import { bringBack } from './bringBack'
import { makeBackup, readBackup } from './backup'
import { textToken } from './grammar'
import { forgetAll, getHistory, pastFeelings, rememberFeeling, saidText } from './history'

vi.mock('./media', async (original) => ({ ...(await original<object>()), askToKeep: vi.fn(), deleteMedia: vi.fn(), findMedia: vi.fn() }))

const found = (text: string) => [textToken('typed', text)]
const texts = () => pastFeelings.get().map(({ tokens }) => saidText(tokens))
const minute = 60 * 1000

beforeEach(() => {
  pastFeelings.forgetAll()
  forgetAll()
})

it('keeps one feeling for each round, and an answer that was changed right away changes it', () => {
  const id = rememberFeeling(found('نگران'), undefined, 1000 * minute)
  expect(rememberFeeling(found('مضطرب'), id, 1005 * minute)).toBe(id)
  expect(texts()).toEqual(['مضطرب'])
  // Much later it is another feeling, and so is one from a new round.
  rememberFeeling(found('آروم'), id, 1030 * minute)
  rememberFeeling(found('خسته'), undefined, 1031 * minute)
  expect(texts()).toEqual(['خسته', 'آروم', 'مضطرب'])
  expect(getHistory()).toEqual([])
})

it('makes a new one when the person deleted what this round was kept as', () => {
  const id = rememberFeeling(found('نگران'), undefined, 1000 * minute)
  pastFeelings.forget(id)
  rememberFeeling(found('مضطرب'), id, 1001 * minute)
  expect(texts()).toEqual(['مضطرب'])
})

it('goes into a backup with the history, comes back once, and stays out when the person wants that', async () => {
  rememberFeeling(found('خوشحال'))
  const without = await readBackup((await makeBackup(false)).file)
  expect(without.feelings).toBeUndefined()
  const made = await makeBackup(true)
  expect(made.feelings).toBe(1)
  pastFeelings.forgetAll()
  const backup = await readBackup(made.file)
  await bringBack(backup)
  await bringBack(backup)
  expect(texts()).toEqual(['خوشحال'])
})
