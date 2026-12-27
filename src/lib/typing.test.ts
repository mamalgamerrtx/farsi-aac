import { afterEach, beforeEach, expect, it } from 'vitest'
import { voiceData } from '../data/board'
import { allClips } from './clips'
import { reloadPersonal, saveButton, saveName, type OwnButton } from './personal'
import { splitText, suggest } from './typing'

beforeEach(reloadPersonal)
afterEach(() => localStorage.clear())

const clips = allClips(voiceData)
const textOf = new Map(clips.map((clip) => [clip.id, clip.text]))
const said = (text: string) => splitText(text).map((part) => (part.clip ? (textOf.get(part.clip) ?? part.clip) : `?${part.text}`))
const own = (label: string, more: Partial<OwnButton> = {}): OwnButton => ({
  kind: 'own', id: `own-${label}`, page: 'food', place: { row: 1, column_from_right: 6 }, label, type: 'thing', ...more,
})

it('says a typed sentence with the clips, however the half-spaces are typed', () => {
  for (const text of ['من آب می‌خوام', 'من آب می خوام', 'من آب ميخوام', ' من  آب می‌خوام. ']) {
    expect(said(text)).toEqual(['من', 'آب', 'می‌خوام'])
  }
})

it('uses the longest clip, and whole phrases', () => {
  expect(said('درست نمی‌کنم')).toEqual(['درست نمی‌کنم'])
  expect(said('نه ممنون')).toEqual(['نه، ممنون'])
  expect(said('حالت چطوره')).toEqual(['حالت چطوره؟'])
})

it('says every clip with its own words when they are typed as written', () => {
  const plain = (text: string) => text.replace(/[\s\u200c،؟.!]/g, '')
  const twoWays = ['کی', 'بده', 'بدی', 'بدم', 'بدین', 'نرم', 'نره', 'ببر']
  for (const { text } of clips) {
    if (twoWays.includes(text)) continue
    expect(plain(said(text).join('')), text).toBe(plain(text))
  }
})

it('keeps look-alikes apart, and never guesses at a word that is read in two ways', () => {
  expect(splitText('نه')[0]!.clip).toBe('home-no')
  expect(splitText('نُه')[0]!.clip).toBe('time-nine')
  expect(splitText('می‌شه؟')[0]!.clip).toBe('home-may')
  expect(splitText('کِی')[0]!.clip).toBe('home-when')
  expect(said('این بده')).toEqual(['این', '?بده'])
  expect(said('کی')).toEqual(['?کی'])
})

it('reads digits up to ten', () => {
  expect(said('ساعت ۳')).toEqual(['ساعت', 'سه'])
  expect(said('10')).toEqual(['ده'])
  expect(said('۱۲')).toEqual(['?۱۲'])
})

it('names the word that has no voice', () => {
  expect(said('من سوشی، می‌خوام')).toEqual(['من', '?سوشی', 'می‌خوام'])
})

it("uses the person's own recordings, also for typed text", () => {
  saveButton(own('سوشی', { sound: 'abc' }))
  saveName({ text: 'مکس', sound: 'def' })
  expect(said('من مکس هستم')).toEqual(['من', 'own:def', 'هستم'])
  expect(said('سوشی می‌خوام')).toEqual(['own:abc', 'می‌خوام'])
})

it('has nothing to say for marks alone', () => {
  expect(splitText(' ؟ ')).toEqual([])
  expect(splitText('')).toEqual([])
})

it('suggests words from the board, with the most useful first', () => {
  expect(suggest('می', 3).map(({ word }) => word)).toContain('می‌خوام')
  expect(suggest('من آ', 5).every(({ text }) => text.startsWith('من آ') && text.endsWith(' '))).toBe(true)
  expect(suggest('درست م', 1)[0]).toEqual({ word: 'درست می‌کنم', text: 'درست می‌کنم ' })
  expect(suggest('من ', 3)).toEqual([])
})

it("suggests the person's own words before the board's", () => {
  saveButton(own('سوشی'))
  expect(suggest('س', 3)[0]!.word).toBe('سوشی')
})
