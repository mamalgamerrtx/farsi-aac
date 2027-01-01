import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { guideSteps } from './lib/guide'
import { reloadHistory } from './lib/history'
import { reloadPersonal } from './lib/personal'
import { texts } from './lib/texts'

vi.mock('./data/voice.json', () => ({ default: {} }))
const { guideSteps: says } = texts.fa

/** What the voice said, in order. */
let spoken: string[]
beforeEach(() => {
  localStorage.clear()
  reloadPersonal()
  reloadHistory()
  spoken = []
  device(false)
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; onend?: () => void; constructor(text: string) { this.text = text } })
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => [{ lang: 'fa-IR', name: 'Test voice' }],
    cancel: vi.fn(),
    speak: (utterance: { text: string; onend: () => void }) => {
      spoken.push(utterance.text)
      setTimeout(() => utterance.onend(), 0)
    },
  })
})
afterEach(() => vi.unstubAllGlobals())
const device = (computer: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({
  matches: computer ? query.includes('hover') : query.includes('coarse'), addEventListener: vi.fn(), removeEventListener: vi.fn(),
}))

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = async (...names: (string | RegExp)[]) => {
  for (const name of names) await userEvent.click(button(name))
}
const bar = () => screen.queryByRole('region', { name: 'راهنما' })
const instruction = () => within(bar()!).getByRole('status').firstChild!.firstChild!.textContent
const ringed = () => [...document.querySelectorAll('[data-now="this"]')].map((each) => each.getAttribute('aria-label') ?? each.textContent)
const boxes = () => [...document.querySelectorAll('.message .box')].map((each) => each.textContent)
const saved = (key: string) => JSON.parse(localStorage.getItem(`farsi-aac:${key}`) ?? 'null')
const start = async () => {
  render(<App />)
  await click(/تازه‌واردم/)
}
const next = async (times: number) => {
  for (let i = 0; i < times; i++) await click('بعدی')
}

/** The two ways in. */
const ways = () => screen.getAllByRole('button').flatMap((each) => each.querySelector('b')?.textContent ?? [])

it('starts with one page in Farsi, with a language and two ways in', async () => {
  render(<App />)
  expect(ways()).toEqual(['من تازه‌واردم', 'قبلاً اینجا بودم'])
  await userEvent.click(screen.getByRole('radio', { name: 'English' }))
  expect(ways()).toEqual(['I’m new here', 'I’ve been here before'])
  await click(/been here before/)
  // The same setting as in the menu.
  expect(button('Settings')).toBeDefined()
  expect(saved('settings').language).toBe('en')
})

it('asks only once, and gives someone who was here before their message back', async () => {
  localStorage.setItem('farsi-aac:message', JSON.stringify({ tokens: [{ kind: 'text', id: 'typed', text: 'سلام' }], cleared: [] }))
  const { unmount } = render(<App />)
  await userEvent.keyboard('{Escape}')
  await click(/قبلاً اینجا بودم/)
  expect(bar()).toBeNull()
  expect(boxes()).toEqual(['سلام'])
  unmount()
  render(<App />)
  expect(screen.queryByText('قبلاً اینجا بودم')).toBeNull()
  expect(boxes()).toEqual(['سلام'])
})

it('leads through a sentence on a phone, one press at a time', async () => {
  await start()
  expect(instruction()).toBe(says.who)
  expect(ringed()).toEqual(['من'])
  await click('من')
  expect(instruction()).toBe(says.open)
  expect(ringed()).toEqual(['دسته خوراکی‌ها'])
  await click('دسته خوراکی‌ها')
  expect(instruction()).toBe(says.scroll)
  // Not before the person has seen that there is more.
  await click('آب')
  expect(document.querySelector('.scroll-arrow.down')).not.toBeNull()
  await click('صفحه ۲')
  expect(instruction()).toBe(says.what)
  expect(document.querySelector('.scroll-arrow.up')).not.toBeNull()
  await click('آب')
  expect(instruction()).toBe(says.do)
  await click('می‌خوام')
  expect(instruction()).toBe(says.speak)
  await click('بگو')
  expect(spoken.at(-1)).toBe('من آب می‌خوام')
  await screen.findByText(says.change)
  expect(ringed()).toEqual(['نمی‌خوام', 'شکل‌های دیگه'])
  await click('شکل‌های دیگه')
  await click('گذشته: می‌خواستم')
  // The changed sentence stays.
  expect(instruction()).toBe(says.delete)
  expect(boxes()).toEqual(['من', 'آب', 'می‌خواستم'])
  await click('یکی یکی پاک کن')
  expect(instruction()).toBe(says.always)
  expect(boxes()).toEqual([])
  // One of them, whichever, and an arrow shows where they are.
  expect(ringed()).toEqual(['نه', 'آره', 'بسه', 'کمک', 'فوری'])
  expect(document.querySelector('.always-arrow')).not.toBeNull()
  await click('آره')
  await screen.findByText(says.write)
  await userEvent.click(screen.getByRole('textbox', { name: 'نوشتن پیام' }))
  await userEvent.keyboard('خ')
  // Any letter goes on, after a moment to see it.
  expect(instruction()).toBe(says.write)
  await screen.findByText(says.feel, undefined, { timeout: 2000 })
  expect(ringed()).toEqual(['حس من'])
  expect(document.activeElement).toBe(document.body)
  // It only shows where it is. The guide stays on the board.
  await click('حس من')
  expect(instruction()).toBe(says.settings)
  expect(button('نه')).toBeDefined()
  expect(boxes()).toEqual([])
  await click('تنظیمات')
  // The last page: a welcome, the YouTube channel, and the way to the board.
  expect(bar()).toBeNull()
  expect(screen.getByRole('heading').textContent).toBe('خوش اومدی!')
  expect(screen.getByRole('link').getAttribute('href')).toBe('https://www.youtube.com/@donyayeotism')
  await click('عالیه! بزن بریم')
  expect(screen.queryByRole('link')).toBeNull()
  expect(document.querySelector('[data-now]')).toBeNull()
  // All of it was practice.
  expect(boxes()).toEqual([])
  expect(saved('history')).toBeNull()
  expect(saved('welcomed')).toBe(true)
})

it('gets to every step with «بعدی» too, with the right sentence and something to press', async () => {
  for (const computer of [false, true]) {
    device(computer)
    const { unmount } = render(<App />)
    await click(/تازه‌واردم/)
    for (const step of guideSteps(computer)) {
      expect(instruction()).toBe(says[step.text])
      expect(boxes().length, step.text).toBe(step.tokens.length)
      expect(document.querySelector('[data-now]'), step.text).not.toBeNull()
      await click('بعدی')
    }
    expect(screen.getByRole('heading').textContent).toBe('خوش اومدی!')
    unmount()
    localStorage.clear()
  }
})

it('leaves what a step is not about alone, but always speaks for no, yes, stop, help and urgent', async () => {
  await start()
  await click('تو', 'جمله‌ها', 'تنظیمات')
  await userEvent.click(screen.getByRole('textbox', { name: 'نوشتن پیام' }))
  await userEvent.keyboard('ن{Escape}{Backspace}')
  expect(instruction()).toBe(says.who)
  expect(boxes()).toEqual([])
  expect(spoken).toEqual([])
  await click('من', 'کمک')
  expect(spoken.at(-1)).toBe('کمک')
  await click('فوری')
  await click('درد دارم')
  expect(spoken).toHaveLength(3)
  await click('فوری')
  // Still at the same step, with the same sentence.
  expect(instruction()).toBe(says.open)
  expect(boxes()).toEqual(['من'])
  expect(ringed()).toEqual(['دسته خوراکی‌ها'])
})

it('can be left at any moment, and starts again from the settings without touching the message', async () => {
  await start()
  await click('من', 'رد کن')
  expect(bar()).toBeNull()
  expect(boxes()).toEqual([])
  await click('ما', 'تنظیمات', 'راهنما رو دوباره ببین')
  expect(instruction()).toBe(says.who)
  expect(boxes()).toEqual([])
  await click('من')
  // Closing the page now would not lose it.
  expect(saved('message').tokens).toHaveLength(1)
  expect(saved('message').tokens[0].id).toBe('home-we')
  await click('رد کن')
  expect(boxes()).toEqual(['ما'])
})

it('goes back to every step with «قبلی», as it was at its start', async () => {
  await start()
  expect(screen.queryByRole('button', { name: 'قبلی' })).toBeNull()
  const steps = guideSteps(false)
  await next(steps.length - 1)
  for (const step of steps.slice(0, -1).reverse()) {
    await click('قبلی')
    expect(instruction()).toBe(says[step.text])
    expect(boxes().length, step.text).toBe(step.tokens.length)
  }
  // Scrolled down, on, and back again: the first words are there again.
  await click('من', 'دسته خوراکی‌ها', 'صفحه ۲', 'قبلی')
  expect(instruction()).toBe(says.scroll)
  expect(button('صفحه ۱').getAttribute('aria-current')).toBe('page')
  // From right to left: skip, back, next.
  expect(within(bar()!).getAllByRole('button').map((each) => each.textContent)).toEqual(['رد کن', 'قبلی', 'بعدی'])
})

it('teaches the keys on a computer, and each key works only in its own step', async () => {
  device(true)
  await start()
  await next(6)
  expect(instruction()).toBe(says.changeWithKeys)
  await userEvent.keyboard('{Backspace}{Escape}')
  expect(boxes()).toHaveLength(3)

  vi.useFakeTimers()
  fireEvent.keyDown(document.body, { key: ' ', code: 'Space' })
  act(() => void vi.advanceTimersByTime(300))
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
  const area = document.querySelector('.wheel')!
  vi.spyOn(document.querySelector('.disc')!, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 500, height: 500 } as DOMRect)
  for (const y of [250, 140]) fireEvent(area, new MouseEvent('pointermove', { bubbles: true, clientX: 250, clientY: y }))
  fireEvent.keyUp(document.activeElement!, { key: ' ', code: 'Space' })
  vi.useRealTimers()

  expect(instruction()).toBe(says.deleteWithKeys)
  expect(boxes()).toEqual(['من', 'آب', 'نمی‌خوام'])
  await userEvent.keyboard('{Backspace}')
  expect(instruction()).toBe(says.clearWithKeys)
  expect(boxes()).toEqual(['من', 'آب'])
  await userEvent.keyboard('{Escape}')
  expect(instruction()).toBe(says.arrows)
  expect(ringed()).toEqual([])
  button('تو').focus()
  await userEvent.keyboard('{Enter}')
  expect(instruction()).toBe(says.always)
})

it('lets a finger rest on the verb in the step that is about changing it', async () => {
  await start()
  const hold = async (element: Element) => {
    fireEvent.pointerDown(element, { isPrimary: true, pointerType: 'touch' })
    await act(() => new Promise((done) => setTimeout(done, 800)))
    fireEvent.pointerUp(element)
    await act(() => new Promise((done) => setTimeout(done, 450)))
  }
  const verb = () => [...document.querySelectorAll('.message .box')].at(-1)!
  await next(5)
  expect(instruction()).toBe(says.speak)
  await hold(verb())
  expect(screen.queryByRole('dialog')).toBeNull()
  await next(1)
  expect(instruction()).toBe(says.change)
  await hold(screen.getByRole('main').querySelector('.word')!)
  expect(screen.queryByRole('dialog')).toBeNull()
  await hold(verb())
  await click('گذشته: می‌خواستم')
  expect(instruction()).toBe(says.delete)
  expect(boxes()).toEqual(['من', 'آب', 'می‌خواستم'])
}, 15_000)

it('shows what a tap does, for someone who has chosen that', async () => {
  localStorage.setItem('farsi-aac:settings', JSON.stringify({ opensForms: 'tap' }))
  device(false)
  await start()
  const calm = () => act(() => new Promise((done) => setTimeout(done, 450)))
  await click('من', 'دسته خوراکی‌ها', 'صفحه ۲', 'آب')
  expect(instruction()).toBe(says.doWithTap)
  // Only the verb of this step.
  await click('می‌رم')
  expect(screen.queryByRole('dialog')).toBeNull()
  await click('می‌خوام')
  await calm()
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'می‌خوام' }))
  expect(instruction()).toBe(says.speak)
  expect(boxes()).toEqual(['من', 'آب', 'می‌خوام'])
  const verb = () => [...document.querySelectorAll('.message .box')].at(-1)!
  await userEvent.click(verb())
  expect(screen.queryByRole('dialog')).toBeNull()
  await next(1)
  expect(instruction()).toBe(says.changeWithTap)
  await userEvent.click(verb())
  await calm()
  await click('گذشته: می‌خواستم')
  expect(instruction()).toBe(says.delete)
  expect(boxes()).toEqual(['من', 'آب', 'می‌خواستم'])
}, 15_000)
