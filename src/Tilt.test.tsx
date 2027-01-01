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
const saved = () => JSON.parse(localStorage['farsi-aac:settings']) as { shake: boolean; tilt: boolean; tiltSize: string }
const main = () => within(screen.getByRole('main'))
const press = async (...names: string[]) => {
  for (const name of names) await userEvent.click(main().getByRole('button', { name }))
}
const click = async (...names: string[]) => {
  for (const name of names) await userEvent.click(screen.getByRole('button', { name }))
}
const message = () => screen.getByRole('group', { name: 'پیام' }).querySelector('[aria-live]')!.textContent
const tiltSwitch = () => screen.getByRole('switch', { name: 'با کج کردن یکی یکی پاک کن' })
const shakeSwitch = () => screen.getByRole('switch', { name: 'با تکون دادن پاک کن' })
const openSwitches = () => click('تنظیمات', 'تنظیمات بیشتر', 'حرف زدن')

let now = 1e6
/** Half a second of rest, then what `feel` says for a time from 0 to 1, then rest again. */
function move(feel: (part: number) => { turn?: number; push?: number }, seconds: number) {
  now += 5000
  act(() => {
    for (let at = -0.5; at < seconds + 1.5; at += 1 / 60) {
      const { turn = 0, push = 0 } = at >= 0 && at < seconds ? feel(at / seconds) : {}
      const event = new Event('devicemotion')
      Object.defineProperties(event, {
        timeStamp: { value: now + at * 1000 },
        acceleration: { value: { x: push, y: 0, z: 0 } },
        accelerationIncludingGravity: { value: { x: push, y: 9.8, z: 0 } },
        rotationRate: { value: { alpha: 0, beta: turn, gamma: 0 } },
      })
      window.dispatchEvent(event)
    }
  })
}
/** To one side and back. A wave this high goes as far as the angle. */
const tilt = (degrees = 35) => move((part) => ({ turn: ((degrees * Math.PI) / 0.4) * Math.sin(2 * Math.PI * part) }), 0.4)
const shake = () => move((part) => ({ push: 25 * Math.sin(12 * Math.PI * part), turn: 200 * Math.sin(12 * Math.PI * part) }), 1.5)

it('does nothing until it is turned on, and then deletes one word', async () => {
  render(<App />)
  await press('من', 'دسته خوراکی‌ها', 'آب')
  tilt()
  expect(message()).toBe('من آب')
  await openSwitches()
  expect(tiltSwitch().getAttribute('aria-checked')).toBe('false')
  await userEvent.click(tiltSwitch())
  await click('گویا')
  tilt()
  expect(message()).toBe('من')
  tilt()
  expect(message()).toBe('')
})

it('brings the words back one by one, together with the step they came from', async () => {
  save({ tilt: true })
  render(<App />)
  await press('من', 'دسته خوراکی‌ها', 'آب', 'می‌خوام')
  expect(screen.queryByRole('button', { name: 'برگردوندن کلمه' })).toBeNull()
  tilt()
  tilt()
  expect(message()).toBe('من')
  await click('برگردوندن کلمه')
  expect(message()).toBe('من آب')
  await click('برگردوندن کلمه')
  expect(message()).toBe('من آب می‌خوام')
  expect(screen.queryByRole('button', { name: 'برگردوندن کلمه' })).toBeNull()
  // Its verbs are open again.
  expect(main().getByRole('button', { name: 'می‌رم' })).toBeDefined()
})

it('also brings back the only word, and forgets the lost one when the message goes on', async () => {
  save({ tilt: true })
  render(<App />)
  await press('من')
  tilt()
  expect(message()).toBe('')
  expect(screen.getByRole('button', { name: 'تاریخچه' })).toBeDefined()
  await click('برگردوندن کلمه')
  expect(message()).toBe('من')
  tilt()
  await press('من')
  expect(screen.queryByRole('button', { name: 'برگردوندن کلمه' })).toBeNull()
})

it('goes by the angle in the settings', async () => {
  save({ tilt: true, tiltSize: 'big' })
  render(<App />)
  await press('من')
  tilt(30)
  expect(message()).toBe('من')
  tilt(55)
  expect(message()).toBe('')
})

it('keeps shaking and tilting apart', async () => {
  save({ tilt: true, shake: true })
  render(<App />)
  await press('من', 'دسته خوراکی‌ها', 'آب', 'می‌خوام')
  tilt()
  expect(message()).toBe('من آب')
  shake()
  expect(message()).toBe('')
  await click('برگردوندن پیام')
  expect(message()).toBe('من آب')
})

it('leaves the message alone when only tilting is on and the phone is shaken, or something covers it', async () => {
  save({ tilt: true })
  render(<App />)
  await press('من')
  shake()
  await click('فوری')
  tilt()
  expect(message()).toBe('من')
})

it('has a place to try it that shows the angle and leaves the message alone', async () => {
  render(<App />)
  await press('من')
  await openSwitches()
  expect(screen.queryByText(/اینجا امتحانش کن. پیامت/)).toBeNull()
  await userEvent.click(tiltSwitch())
  expect(screen.getByText(/از ۲۵ درجه/)).toBeDefined()
  tilt(35)
  expect(screen.getByText(/^۳[۳-۶] درجه$/)).toBeDefined()
  expect(screen.getByText(/یه کلمه پاک می‌شد/)).toBeDefined()
  tilt(15)
  expect(screen.getByText('یه کم بیشتر کجش کن.')).toBeDefined()
  await userEvent.click(screen.getByRole('radio', { name: 'زیاد' }))
  expect(saved().tiltSize).toBe('big')
  expect(screen.getByText(/از ۴۰ درجه/)).toBeDefined()
  expect(screen.queryByText('یه کم بیشتر کجش کن.')).toBeNull()
  tilt(35)
  expect(screen.getByText('یه کم بیشتر کجش کن.')).toBeDefined()
  await userEvent.click(shakeSwitch())
  shake()
  expect(screen.getByText(/همه‌ی پیام پاک می‌شد/)).toBeDefined()
  await userEvent.click(screen.getByRole('radio', { name: 'محکم' }))
  await click('گویا')
  expect(message()).toBe('من')
})

it('asks the owner of an iPhone only once for both, and a no turns both off', async () => {
  const ask = (answer: string) => {
    const asked = vi.fn(async () => answer)
    vi.stubGlobal('DeviceMotionEvent', class { static requestPermission = asked })
    return asked
  }
  const yes = ask('granted')
  const { unmount } = render(<App />)
  await openSwitches()
  await userEvent.click(tiltSwitch())
  await userEvent.click(shakeSwitch())
  expect(yes).toHaveBeenCalledOnce()
  tilt()
  expect(screen.getByText(/یه کلمه پاک می‌شد/)).toBeDefined()
  unmount()

  const no = ask('denied')
  render(<App />)
  await press('من')
  expect(no).toHaveBeenCalledOnce()
  expect(saved()).toMatchObject({ shake: false, tilt: false })
  await openSwitches()
  expect(screen.getByText(/اجازه نداد/)).toBeDefined()
})
