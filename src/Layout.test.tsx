import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { forgetAll } from './lib/history'
import { onBoard } from './test-board'

vi.mock('./data/voice.json', () => ({ default: {} }))
afterEach(() => vi.unstubAllGlobals())

const button = (name: string) => screen.getByRole('button', { name })
const click = async (...names: string[]) => {
  for (const name of names) await userEvent.click(onBoard(name))
}
const isAfter = (one: Element, other: Element) => !!(other.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING)
const words = () => [...document.querySelectorAll('.message .box')].map((each) => each.textContent)

it('has the wide button first, then the words, the message, what is always there, the steps and the three parts', () => {
  render(<App />)
  const order = [onBoard('آدم‌های دیگه'), onBoard('کارت تازه بساز'), onBoard('من'), screen.getByRole('textbox'), button('کیبورد'), button('نه'), onBoard('کی؟'), button('حس من'), button('تنظیمات')]
  for (const [i, each] of order.entries()) if (i > 0) expect(isAfter(each, order[i - 1]!)).toBe(true)
})

it('keeps the steps in sight beside the forms and the history, and one press leads there', async () => {
  render(<App />)
  await click('من', 'چیکار؟', 'می‌خوام')
  await userEvent.click(button('شکل‌های دیگه'))
  expect(screen.getByRole('main', { name: 'شکل فعل' })).toBeDefined()
  await click('کی؟')
  expect(onBoard('تو')).toBeDefined()
  // Nobody needs them while writing or in the settings.
  await userEvent.click(button('کیبورد'))
  expect(screen.queryByRole('navigation', { name: 'قدم‌ها' })).toBeNull()
  expect(screen.queryByRole('navigation', { name: 'بخش‌های برنامه' })).toBeNull()
  await userEvent.click(button('بستن'))
  await userEvent.click(button('تنظیمات'))
  expect(screen.queryByRole('navigation', { name: 'قدم‌ها' })).toBeNull()
})

it('opens and closes the forms and the history with the same button', async () => {
  render(<App />)
  await click('من', 'چیکار؟', 'می‌خوام')
  const forms = button('شکل‌های دیگه')
  await userEvent.click(forms)
  expect(forms.getAttribute('aria-label')).toBe('بستن')
  await userEvent.click(forms)
  expect(onBoard('می‌خوام')).toBeDefined()
  await userEvent.click(button('همه رو پاک کن'))
  const history = button('تاریخچه')
  await userEvent.click(history)
  expect(screen.getByRole('main', { name: 'تاریخچه' })).toBeDefined()
  await userEvent.click(history)
  expect(onBoard('من')).toBeDefined()
})

it('lets a trembling finger press twice when something else has moved to that place', () => {
  render(<App />)
  const at = (element: Element, x: number, y: number) => fireEvent.click(element, { clientX: x, clientY: y })
  at(button('کیبورد'), 40, 700)
  at(button('ظ'), 44, 703)
  expect(words()).toEqual([])
  // Somewhere else, it is a press like any other.
  at(button('س'), 300, 600)
  expect(words()).toEqual(['س'])
  at(button('بستن'), 40, 740)
  // The list of the settings comes to where the board was.
  at(button('تنظیمات'), 40, 500)
  at(button('درباره'), 42, 502)
  expect(screen.getByRole('main', { name: 'تنظیمات' })).toBeDefined()
  at(button('گویا'), 200, 750)
  // «نه» is never held back.
  at(button('نه'), 200, 750)
  expect(words()).toEqual(['س', 'نه'])
})

it('has the forms and the delete buttons only with a message, and what can come back in the place of «بگو»', async () => {
  forgetAll()
  render(<App />)
  const names = (selector: string) => [...document.querySelectorAll(selector)].map((each) => each.getAttribute('aria-label') ?? each.textContent)
  const row = () => names('.tools button')
  const beside = () => names('.message-bar > .speak, .write-box button')
  // Nothing is kept yet, so there is no history.
  expect([row(), beside()]).toEqual([[], ['کیبورد']])
  await click('من', 'چیکار؟', 'می‌خوام')
  expect(row()).toEqual(['نمی‌خوام', 'شکل‌های دیگه', 'یکی یکی پاک کن', 'همه رو پاک کن'])
  expect(beside()).toEqual(['کیبورد', 'بگو'])
  await userEvent.click(button('همه رو پاک کن'))
  expect(row()).toEqual([])
  expect(beside()).toEqual(['تاریخچه', 'کیبورد', 'برگردوندن پیام'])
})

it('doesn’t open the history with one press too many on a delete button', () => {
  render(<App />)
  fireEvent.click(onBoard('من'))
  fireEvent.click(button('یکی یکی پاک کن'), { clientX: 150, clientY: 750 })
  fireEvent.click(button('تاریخچه'), { clientX: 152, clientY: 751 })
  expect(screen.queryByRole('main', { name: 'تاریخچه' })).toBeNull()
})

it('goes up above the phone’s own keyboard, and down again when it closes', async () => {
  const sight = Object.assign(new EventTarget(), { height: 844, offsetTop: 0, scale: 1 })
  vi.stubGlobal('visualViewport', sight)
  vi.stubGlobal('scrollTo', vi.fn())
  render(<App />)
  const bar = document.querySelector<HTMLElement>('.message-bar')!
  // «نه» and the others stand under the message, and go up with it.
  const five = document.querySelector<HTMLElement>('.always')!
  let lift = 0
  const read = () => (lift = parseFloat(bar.parentElement!.style.getPropertyValue('--lift')) || 0)
  // Like a browser, `offsetTop` has the lift in it.
  Object.defineProperty(five, 'offsetHeight', { value: 56 })
  Object.defineProperty(five, 'offsetTop', { get: () => 720 - read() })
  const see = (height: number, offsetTop = 0) => {
    Object.assign(sight, { height, offsetTop })
    sight.dispatchEvent(new Event('resize'))
    return read()
  }
  // Without the text box, a lower screen is something else.
  expect(see(500)).toBe(0)
  see(844)
  await userEvent.click(screen.getByRole('textbox'))
  expect(see(508)).toBe(776 + 8 - 508)
  expect([bar, five].map((each) => each.hasAttribute('data-lifted'))).toEqual([true, true])
  // An iPhone slides the page too, and its keyboard changes its height.
  expect(see(508, 100)).toBe(776 + 8 - 608)
  expect(see(460)).toBe(776 + 8 - 460)
  // It comes down with the press on a word, also when the iPhone still tells the old height.
  await click('من')
  expect(read()).toBe(0)
  expect([bar, five].map((each) => each.hasAttribute('data-lifted'))).toEqual([false, false])
  expect(see(820)).toBe(0)
  expect(lift).toBe(0)
})
