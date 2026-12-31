// Mana says a sentence with a word that has no clip. She herself is played by a stand-in worker here.
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import * as player from './lib/player'
import { splitText } from './lib/typing'

const { mana, clips } = vi.hoisted(() => ({
  mana: { here: true as boolean, make: undefined as unknown as (text: string) => Promise<Blob> },
  clips: { played: [] as string[], missing: new Set<string>() },
}))
vi.mock('./lib/mana', async (real) => ({
  ...(await real<object>()),
  useMana: () => ({ here: mana.here, loading: false, got: 0 }),
  isManaHere: () => mana.here,
  manaSeemsHere: () => mana.here,
  sentenceWithMana: (text: string) => mana.make(text),
}))
vi.mock('./lib/player', async (real) => ({
  ...(await real<typeof player>()),
  prepare: () => undefined,
  stopClips: () => undefined,
  playClips: async (steps: { clip: string }[]) => {
    if (steps.some(({ clip }) => clips.missing.has(clip))) throw new player.NotHere()
    clips.played.push(steps.map(({ clip }) => clip).join(' '))
  },
  playSound: async (sound: Blob) => void clips.played.push(`mana: ${await sound.text()}`),
}))

/** What she was asked to make, and the way to finish it. */
let asked: { text: string; finish: () => Promise<void>; fail: (error: Error) => Promise<void> }[]
let atOnce: boolean
beforeEach(() => {
  mana.here = true
  clips.played = []
  clips.missing.clear()
  asked = []
  atOnce = true
  mana.make = (text) =>
    new Promise<Blob>((done, fail) => {
      const finish = () => done(new Blob([text]))
      asked.push({ text, finish: () => act(async () => finish()), fail: (error) => act(async () => fail(error)) })
      if (atOnce) finish()
    })
  localStorage.setItem('farsi-aac:settings', JSON.stringify({ sayEachWord: false }))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = (name: string | RegExp) => userEvent.click(button(name))
const write = (text: string) => userEvent.type(screen.getByRole('textbox', { name: 'نوشتن پیام' }), text)
const notice = () => within(screen.getByRole('group', { name: 'پیام' })).getByRole('status').textContent
const heard = (text: string) => waitFor(() => expect(clips.played).toEqual([text]))

it('says the whole sentence, also the words that have a clip', async () => {
  render(<App />)
  await write('من زنبورک نمی‌خوام')
  await click('بگو')
  await heard('mana: من زنبورک نمی‌خوام')
  expect(notice()).toBe('')
})

it('leaves a sentence with a clip for every word to the app’s own voice', async () => {
  render(<App />)
  await write('من آب می‌خوام')
  await click('بگو')
  await waitFor(() => expect(clips.played).toHaveLength(1))
  expect(asked).toEqual([])
})

it('comes before the device’s own voice, which helps when she can’t', async () => {
  const speak = vi.fn((utterance: { onend: () => void }) => utterance.onend())
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text } })
  vi.stubGlobal('speechSynthesis', { getVoices: () => [{ lang: 'fa-IR', name: 'Test' }], cancel: () => undefined, speak })
  render(<App />)
  await write('زنبورک')
  await click('بگو')
  await heard('mana: زنبورک')
  expect(speak).not.toHaveBeenCalled()
  mana.make = async () => { throw new Error('No memory') }
  await click('بگو')
  await waitFor(() => expect(speak).toHaveBeenCalledTimes(1))
})

it('says a word whose clip isn’t on the device, without internet', async () => {
  render(<App />)
  await write('آب')
  clips.missing.add(splitText('آب')[0]!.clip!)
  await click('بگو')
  await heard('mana: آب')
})

it('can be stopped, and never speaks late: after a change, over «نه», or when the page was away', async () => {
  atOnce = false
  render(<App />)
  await write('زنبورک')
  await click('بگو')
  expect(asked).toHaveLength(1)
  await click('توقف')
  await asked[0]!.finish()
  expect(button('بگو')).toBeDefined()

  await click('بگو')
  await click('یکی یکی پاک کن')
  await asked[1]!.finish()

  await write('زنبورک')
  await click('بگو')
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  delete (document as unknown as { visibilityState?: string }).visibilityState
  await asked[2]!.finish()
  expect(clips.played).toEqual([])

  await click('بگو')
  await click('نه')
  await asked[3]!.finish()
  expect(clips.played).toHaveLength(1)
  expect(clips.played[0]).not.toContain('mana')
  expect(notice()).toBe('')
})

it('says that she is getting ready, but only when it takes a while', async () => {
  atOnce = false
  render(<App />)
  await write('زنبورک')
  await click('بگو')
  expect(notice()).toBe('')
  await waitFor(() => expect(notice()).toBe('مانا داره آماده می‌شه…'), { timeout: 2000 })
  await asked[0]!.finish()
  await heard('mana: زنبورک')
  expect(notice()).toBe('')
})

it('says which word it is when she isn’t sure of it, or can’t read it', async () => {
  const { CantSay } = await import('./lib/mana')
  atOnce = false
  render(<App />)
  await write('زنبورک نمی‌پرم')
  await click('بگو')
  await asked[0]!.fail(new CantSay('نمی‌پرم'))
  await waitFor(() => expect(notice()).toContain('«نمی‌پرم» هنوز صدا نداره'))
  await click('همه رو پاک کن')
  await write('من Max نیستم')
  await click('بگو')
  await waitFor(() => expect(notice()).toContain('«Max» هنوز صدا نداره'))
  expect(asked).toHaveLength(1)
  expect(clips.played).toEqual([])
})

it('gets a sentence ready while the person pauses, but not a word that may still get a clip', async () => {
  render(<App />)
  const pause = () => act(() => new Promise((done) => setTimeout(done, 900)))
  await write('من زنبورک')
  await pause()
  expect(asked.map(({ text }) => text)).toEqual(['من زنبورک'])
  // «می‌خ» can still become «می‌خوام».
  await write(' می‌خ')
  await pause()
  expect(asked).toHaveLength(1)
  await write('وام')
  await pause()
  expect(clips.played).toEqual([])
})

it('leads to her from the notice when she isn’t on the device, and downloads nothing by itself', async () => {
  mana.here = false
  Element.prototype.scrollIntoView = vi.fn() as never
  render(<App />)
  await write('زنبورک')
  await click('بگو')
  await waitFor(() => expect(notice()).toContain('«زنبورک» هنوز صدا نداره.'))
  await click('مانا بگه؟')
  expect(button(/دانلود، حدود/)).toBeDefined()
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
  // The message is still there afterwards.
  await click('خونه')
  expect(button('بگو')).toBeDefined()
})
