import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { popWords, stopPops } from './pop'

let finish: (() => void)[] = []
const animate = vi.fn((_frames: unknown, _timing: { delay: number; duration: number }) => ({ finished: new Promise<void>((done) => finish.push(done)) }))
beforeEach(() => {
  finish = []
  animate.mockClear()
  document.documentElement.style.setProperty('--fade', '0.18s')
  HTMLElement.prototype.animate = animate as never
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 10, right: 110, top: 20, width: 100, height: 40 } as DOMRect)
})
afterEach(() => {
  stopPops()
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate
  document.documentElement.removeAttribute('style')
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})
const show = (words: string[]) => {
  document.body.innerHTML = `<div class="app"><div class="message">${words.map((word) => `<span class="box">${word}</span>`).join('')}</div></div>`
  return document.querySelector<HTMLElement>('.message')!
}
const pops = () => [...document.querySelectorAll('.pops > span')].map((each) => each.textContent)
/** When each word starts to pop. The first animation of every word is its own. */
const starts = () => [...new Set(animate.mock.calls.map(([, { delay }]) => delay))]

it('pops the words one after another, and leaves nothing behind', async () => {
  const message = show(['من', 'آب', 'می‌خوام'])
  popWords(message)
  expect(pops()).toEqual(['من', 'آب', 'می‌خوام'])
  expect(starts()).toEqual([0, 130, 260])
  finish.forEach((done) => done())
  await new Promise((done) => setTimeout(done))
  expect(document.querySelector('.pops')).toBeNull()
  expect(message.dataset.popping).toBeUndefined()
})

it('is over in a second and a half, however long the message is', () => {
  popWords(show(Array.from({ length: 40 }, () => 'آب')))
  expect(Math.max(...animate.mock.calls.map(([, { delay, duration }]) => delay + duration))).toBeLessThanOrEqual(1500)
})

it('makes room for a new word at once', () => {
  popWords(show(['من']))
  stopPops()
  expect(pops()).toEqual([])
})

it('moves nothing for someone who turned motion off', () => {
  document.documentElement.style.setProperty('--fade', '0s')
  popWords(show(['من']))
  expect(pops()).toEqual([])
})
