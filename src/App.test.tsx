import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from './App'

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const board = () => within(screen.getByRole('main'))
const message = () => screen.getByRole('group', { name: 'پیام' }).querySelector('[aria-live]')!.textContent
const press = async (...names: string[]) => {
  for (const name of names) await userEvent.click(board().getByRole('button', { name }))
}

function fakeVoice(lang: string) {
  const speak = vi.fn()
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text } })
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => [{ lang, name: 'Test voice' }],
    cancel: vi.fn(),
    speak,
  })
  return speak
}
afterEach(() => vi.unstubAllGlobals())

it('builds a sentence across folders and speaks it', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  await press('من', 'می‌خوام', 'پوشه خوراکی‌ها', 'آب')
  expect(message()).toBe('من می‌خوام آب')
  await userEvent.click(button('بگو'))
  expect(speak.mock.lastCall![0].text).toBe('من می‌خوام آب')
})

it('changes the last verb from the strip', async () => {
  render(<App />)
  await press('می‌رم')
  await userEvent.click(button('منفی: نمی‌رم'))
  expect(message()).toBe('نمی‌رم')
  await userEvent.click(button(/آدم‌های دیگه/))
  await userEvent.click(button('ما: نمی‌ریم'))
  expect(message()).toBe('نمی‌ریم')
})

it('closes the list of people when another button is pressed', async () => {
  render(<App />)
  await press('می‌رم')
  await userEvent.click(button(/آدم‌های دیگه/))
  await press('آره')
  expect(button('منفی: نمی‌رم')).toBeDefined()
  expect(message()).toBe('می‌رم آره')
})

it('brings a cleared message back, even after a reload', async () => {
  const first = render(<App />)
  await press('من', 'می‌رم')
  await userEvent.click(button('پاک همه'))
  expect(message()).toBe('')
  first.unmount()
  render(<App />)
  await userEvent.click(button(/برگردوندن/))
  expect(message()).toBe('من می‌رم')
})

it('can say no from every page', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  const pages = board().getAllByRole('button', { name: /^پوشه/ }).map((folder) => folder.getAttribute('aria-label')!)
  expect(pages).toHaveLength(11)
  const no = within(screen.getByRole('navigation')).getByRole('button', { name: 'نه' })
  for (const page of pages) {
    await press(page)
    speak.mockClear()
    await userEvent.click(no)
    expect(speak.mock.lastCall![0].text).toBe('نه')
  }
})

it('says so when there is no Farsi voice, and never uses another language', async () => {
  const speak = fakeVoice('ar-SA')
  render(<App />)
  await press('سلام')
  await userEvent.click(button('بگو'))
  expect(screen.getByRole('status').textContent).toContain('صدای فارسی نداره')
  expect(speak).not.toHaveBeenCalled()
})

it('switches phrases and words to «شما»', async () => {
  render(<App />)
  await userEvent.click(button('تنظیمات'))
  await userEvent.click(screen.getByRole('checkbox', { name: /شما/ }))
  await userEvent.click(button('بستن'))
  await press('بله', 'پوشه جمله‌ها', 'دوباره بگین')
  expect(message()).toBe('بله دوباره بگین')
})
