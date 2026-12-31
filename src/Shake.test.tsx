import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'

vi.mock('./data/voice.json', () => ({ default: {} }))
beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('coarse'), addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  vi.stubGlobal('DeviceMotionEvent', class {})
})
afterEach(() => void vi.unstubAllGlobals())

const save = (settings: object) => localStorage.setItem('farsi-aac:settings', JSON.stringify(settings))
const saved = () => JSON.parse(localStorage['farsi-aac:settings']) as { shake: boolean }
/** An iPhone, with what its owner answers. Without a press it can't ask. */
function iPhone(answer: 'granted' | 'denied', knows = false) {
  let pressed = false
  let answered = knows
  const asked = vi.fn()
  document.addEventListener('click', () => {
    pressed = true
    setTimeout(() => (pressed = false))
  }, { capture: true })
  const requestPermission = async () => {
    if (!answered && !pressed) throw new DOMException('', 'NotAllowedError')
    if (!answered) asked()
    answered = true
    return answer
  }
  vi.stubGlobal('DeviceMotionEvent', class { static requestPermission = requestPermission })
  return asked
}
const main = () => within(screen.getByRole('main'))
const press = async (...names: string[]) => {
  for (const name of names) await userEvent.click(main().getByRole('button', { name }))
}
const click = async (...names: string[]) => {
  for (const name of names) await userEvent.click(screen.getByRole('button', { name }))
}
const message = () => screen.getByRole('group', { name: 'پیام' }).querySelector('[aria-live]')!.textContent
const theSwitch = () => screen.queryByRole('switch', { name: 'با تکون دادن پاک کن' })
const openSwitch = () => click('تنظیمات', 'تنظیمات بیشتر', 'حرف زدن')

let now = 0
function move(strong: number) {
  now += 5000
  act(() => {
    for (let i = 0; i < 90; i++) {
      const event = new Event('devicemotion')
      const x = strong * Math.sin((2 * Math.PI * 4 * i) / 60)
      Object.defineProperties(event, { timeStamp: { value: now + (i * 1000) / 60 }, acceleration: { value: { x, y: 0, z: 0 } } })
      window.dispatchEvent(event)
    }
  })
}
const shake = () => move(25)

it('does nothing until it is turned on', async () => {
  render(<App />)
  await press('من')
  shake()
  expect(message()).toBe('من')
  await openSwitch()
  expect(theSwitch()!.getAttribute('aria-checked')).toBe('false')
  await userEvent.click(theSwitch()!)
  await click('خونه')
  shake()
  expect(message()).toBe('')
})

it('clears the whole message, keeps it in the history, and brings it back with one press', async () => {
  save({ shake: true })
  render(<App />)
  await press('من', 'دسته خوراکی‌ها', 'آب')
  move(9)
  expect(message()).toBe('من آب')
  shake()
  expect(message()).toBe('')
  expect(screen.getByRole('button', { name: 'تاریخچه' })).toBeDefined()
  await click('برگردوندن پیام')
  expect(message()).toBe('من آب')
})

it('leaves the message alone while something covers it', async () => {
  save({ shake: true })
  render(<App />)
  await press('من')
  await click('تنظیمات')
  shake()
  await click('خونه', 'فوری')
  shake()
  expect(message()).toBe('من')
})

it('also brings it back from the app’s own keyboard, which stays open', async () => {
  save({ shake: true })
  render(<App />)
  await press('من')
  await click('کیبورد')
  await press('س', 'ل')
  shake()
  expect(message()).toBe('')
  expect(main().getByRole('button', { name: 'س' })).toBeDefined()
  await click('برگردوندن پیام')
  // While letters are being typed, only the boxes show them.
  expect([...document.querySelectorAll('.message .box')].map((each) => each.textContent)).toEqual(['من', 'سل'])
})

it('has no switch where nothing can be shaken', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  render(<App />)
  await openSwitch()
  expect(theSwitch()).toBeNull()
})

it('asks the owner of an iPhone when it is turned on, and once in a later visit', async () => {
  const first = iPhone('granted')
  const { unmount } = render(<App />)
  await openSwitch()
  expect(first).not.toHaveBeenCalled()
  await userEvent.click(theSwitch()!)
  expect(first).toHaveBeenCalledOnce()
  expect(saved().shake).toBe(true)
  await click('خونه')
  await press('من')
  shake()
  expect(message()).toBe('')
  unmount()

  const later = iPhone('granted')
  render(<App />)
  // Never over a button that may be needed right now.
  await click('کمک')
  expect(later).not.toHaveBeenCalled()
  await press('من', 'چیکار؟')
  expect(later).toHaveBeenCalledOnce()
  shake()
  expect(message()).toBe('')
})

it('doesn’t ask again after a reload, when the iPhone still knows', async () => {
  save({ shake: true })
  const asked = iPhone('granted', true)
  render(<App />)
  await press('من')
  shake()
  expect(message()).toBe('')
  expect(asked).not.toHaveBeenCalled()
})

it('waits for the next press when the phone has not answered yet', async () => {
  save({ shake: true })
  const answers = ['prompt', 'granted']
  const asked = vi.fn(async () => answers.shift() ?? 'granted')
  vi.stubGlobal('navigator', Object.create(navigator, { vendor: { value: 'Google Inc.' } }))
  vi.stubGlobal('DeviceMotionEvent', class { static requestPermission = asked })
  render(<App />)
  expect(asked).not.toHaveBeenCalled()
  await press('من', 'چیکار؟', 'می‌خوام')
  expect(asked).toHaveBeenCalledTimes(2)
  expect(saved().shake).toBe(true)
  shake()
  expect(message()).toBe('')
})

it('turns itself off after a no, says why, and doesn’t keep asking', async () => {
  save({ shake: true })
  const asked = iPhone('denied')
  render(<App />)
  await press('من', 'چیکار؟')
  expect(asked).toHaveBeenCalledOnce()
  expect(saved().shake).toBe(false)
  await openSwitch()
  expect(screen.getByText(/اجازه نداد/)).toBeDefined()
  await userEvent.click(theSwitch()!)
  expect(theSwitch()!.getAttribute('aria-checked')).toBe('false')
  expect(asked).toHaveBeenCalledOnce()
})
