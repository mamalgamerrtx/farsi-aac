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

it('has what is always there first, then the words, the message and the steps', () => {
  render(<App />)
  const order = [button('نه'), onBoard('من'), onBoard('آدم‌های دیگه'), screen.getByRole('textbox'), button('کیبورد'), button('تنظیمات'), onBoard('کی؟')]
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
  // «خونه» comes to where the settings were opened.
  at(button('تنظیمات'), 40, 750)
  at(button('خونه'), 40, 760)
  expect(button('خونه')).toBeDefined()
  at(button('خونه'), 40, 820)
  // «نه» is never held back.
  at(button('نه'), 40, 820)
  expect(words()).toEqual(['س', 'نه'])
})

it('has the settings in the corner beside the history, with or without a message', async () => {
  forgetAll()
  render(<App />)
  const row = () => [...document.querySelectorAll('.tools button')].map((each) => each.getAttribute('aria-label') ?? each.textContent)
  // Nothing is kept yet, so there is no history.
  expect(row()).toEqual(['تنظیمات'])
  await click('من', 'چیکار؟', 'می‌خوام')
  expect(row()).toEqual(['نمی‌خوام', 'شکل‌های دیگه', 'یکی یکی پاک کن', 'همه رو پاک کن', 'تنظیمات'])
  await userEvent.click(button('همه رو پاک کن'))
  expect(row()).toEqual(['برگردوندن پیام', 'تاریخچه', 'تنظیمات'])
  await userEvent.click(button('تاریخچه'))
  expect(row()).toEqual(['بستن', 'تنظیمات'])
  await userEvent.click(button('تنظیمات'))
  expect(screen.getByRole('main', { name: 'تنظیمات' })).toBeDefined()
  await userEvent.click(button('خونه'))
  expect(onBoard('من')).toBeDefined()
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
  let lift = 0
  const read = () => (lift = parseFloat(bar.style.getPropertyValue('--lift')) || 0)
  // Like a browser, `offsetTop` has the lift in it.
  Object.defineProperty(bar, 'offsetHeight', { value: 112 })
  Object.defineProperty(bar, 'offsetTop', { get: () => 664 - read() })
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
  expect(bar.hasAttribute('data-lifted')).toBe(true)
  // An iPhone slides the page too, and its keyboard changes its height.
  expect(see(508, 100)).toBe(776 + 8 - 608)
  expect(see(460)).toBe(776 + 8 - 460)
  // It comes down with the press on a word, also when the iPhone still tells the old height.
  await click('من')
  expect(read()).toBe(0)
  expect(bar.hasAttribute('data-lifted')).toBe(false)
  expect(see(820)).toBe(0)
  expect(lift).toBe(0)
})
