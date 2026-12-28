import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { textToken, type Token, type VerbToken } from './grammar'
import { byDay, forget, getHistory, mostToKeep, reloadHistory, remember, saidText } from './history'

const said = (text: string): Token[] => [textToken('typed', text)]
const texts = () => getHistory().map(({ tokens }) => saidText(tokens))
const minutes = (count: number) => new Date(2026, 11, 28, 12, count).getTime()

beforeEach(reloadHistory)
afterEach(() => vi.restoreAllMocks())

it('makes one message of the same words said again right away, but not later or after something else', () => {
  remember(said('کمک'), false, minutes(0))
  remember(said('کمک'), true, minutes(1))
  expect(getHistory()).toMatchObject([{ at: minutes(1), aloud: true }])
  remember(said('کمک'), true, minutes(20))
  remember(said('نه'), true, minutes(20))
  remember(said('کمک'), true, minutes(20))
  expect(texts()).toEqual(['کمک', 'نه', 'کمک', 'کمک'])
})

it('stays after a reload, and adds to what another tab has saved', () => {
  const id = remember(said('سلام'), true)
  localStorage['farsi-aac:history'] = JSON.stringify([{ id: 'other', at: 1, tokens: said('از اون یکی'), aloud: false }, ...getHistory()])
  remember(said('ممنون'), true)
  reloadHistory()
  expect(texts()).toEqual(['ممنون', 'از اون یکی', 'سلام'])
  forget(id)
  expect(texts()).toEqual(['ممنون', 'از اون یکی'])
})

it('survives broken saved data and words that are gone', () => {
  const tokens = [{ kind: 'word', id: 'no-such-word', polite: false }]
  localStorage['farsi-aac:history'] = JSON.stringify([null, 5, { id: 'a', at: 1 }, { id: 'b', at: 1, tokens }, { id: 'c', at: 'x', tokens: said('x') }])
  reloadHistory()
  expect(getHistory()).toEqual([])
})

it('drops the oldest at the limit, which takes less than half of the storage', () => {
  const verb: VerbToken = { kind: 'verb', id: 'home-verb-want', verb: 'want', form: 'that_form', negative: true, person: 'you_plural', startForm: 'present', startPerson: 'you_plural' }
  const long: Token[] = [...Array(5).fill({ kind: 'word', id: 'home-you-informal', polite: false }), verb]
  localStorage['farsi-aac:history'] = JSON.stringify(Array.from({ length: mostToKeep }, (_, i) => ({ id: `mx${i}abcdefg`, at: 1e12, tokens: long, aloud: true })))
  remember(said('تازه'), true)
  expect(getHistory()).toHaveLength(mostToKeep)
  expect(texts()[0]).toBe('تازه')
  // Browsers allow about 5 MB, and some count two bytes for each letter.
  expect(localStorage['farsi-aac:history'].length * 2).toBeLessThan(2.5e6)
})

it('makes room for the newest when the storage is full', () => {
  for (let i = 0; i < 8; i++) remember(said(`پیام ${i}`), true)
  const realSet = Storage.prototype.setItem
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (JSON.parse(value).length > 4) throw new Error('Full')
    realSet.call(this, key, value)
  })
  remember(said('تازه'), true)
  expect(texts()).toEqual(['تازه', 'پیام 7', 'پیام 6', 'پیام 5'])
})

it('groups by day', () => {
  const at = (day: number, hour: number) => ({ id: `${day}-${hour}`, at: new Date(2026, 11, day, hour).getTime(), tokens: said('x'), aloud: true })
  const days = byDay([at(28, 9), at(28, 0), at(27, 23), at(20, 8)], 'fa', new Date(2026, 11, 28, 12).getTime())
  expect(days.map(({ name, said }) => [name, said.length])).toEqual([['امروز', 2], ['دیروز', 1], [expect.stringContaining('یکشنبه'), 1]])
})
