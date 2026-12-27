import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { reloadPersonal } from './lib/personal'

// The same result with or without the clips on this computer.
vi.mock('./data/voice.json', () => ({ default: {} }))
beforeEach(reloadPersonal)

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

const openSettings = () => userEvent.click(button('تنظیمات'))
const type = async (...keys: string[]) => {
  for (const key of keys) await userEvent.click(button(key))
}

it('types a sentence, and deletes it a letter or a word at a time', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  await press('من')
  await userEvent.click(button('صفحه‌کلید'))
  await type('س', 'و', 'ش', 'ی', 'فاصله', 'ه', 'ا')
  await userEvent.click(button('بگو'))
  expect(speak.mock.lastCall![0].text).toBe('من سوشی ها')
  await type('توقف', 'پاک کردن یه حرف')
  await userEvent.click(button('بگو'))
  expect(speak.mock.lastCall![0].text).toBe('من سوشی ه')
  await userEvent.click(button('حذف'))
  await userEvent.click(button('صفحه‌کلید'))
  expect(message()).toBe('من سوشی')
  await userEvent.click(button('حذف'))
  expect(message()).toBe('من')
})

it('says a typed word when it is finished, but not letter by letter', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  await userEvent.click(button('صفحه‌کلید'))
  await type('آ', 'ب')
  expect(speak).not.toHaveBeenCalled()
  await type('فاصله')
  expect(speak.mock.lastCall![0].text).toBe('آب')
})

it('takes a suggestion, and letters from a real keyboard', async () => {
  render(<App />)
  await userEvent.click(button('صفحه‌کلید'))
  await userEvent.keyboard('میخ')
  await userEvent.click(within(screen.getByRole('group', { name: 'پیشنهاد کلمه' })).getByRole('button', { name: 'می‌خوام' }))
  await userEvent.click(button('صفحه‌کلید'))
  expect(message()).toBe('می‌خوام')
})

it('makes a button that stays, speaks its own text, and can be moved and deleted', async () => {
  const speak = fakeVoice('fa-IR')
  const first = render(<App />)
  await press('پوشه خوراکی‌ها', 'دکمه اضافه کن', 'جای خالی، ردیف ۲، ستون ۷')
  await userEvent.type(screen.getByLabelText('روی دکمه چی باشه؟'), 'سوشی')
  await userEvent.type(screen.getByLabelText('چی بگه؟'), 'من سوشی دوست دارم')
  await userEvent.click(button('ذخیره'))
  await userEvent.click(button('تموم شد'))
  await press('سوشی')
  expect(speak.mock.lastCall![0].text).toBe('من سوشی دوست دارم')
  first.unmount()
  reloadPersonal()

  render(<App />)
  expect(message()).toBe('من سوشی دوست دارم')
  await openSettings()
  await userEvent.click(button('دکمه اضافه کن یا تغییر بده'))
  await press('پوشه خوراکی‌ها', 'تغییر سوشی')
  await userEvent.click(button('جاشو عوض کن'))
  await press('جای خالی، ردیف ۱، ستون ۱۰')
  expect(board().getByRole('button', { name: 'تغییر سوشی' }).style.gridColumn).toBe('10')
  await press('تغییر سوشی')
  await userEvent.click(button('حذف دکمه'))
  await userEvent.click(button('آره، حذفش کن'))
  expect(board().queryByRole('button', { name: 'تغییر سوشی' })).toBeNull()
  // The message still has its words.
  expect(message()).toBe('من سوشی دوست دارم')
})

it('keeps the current message as a favorite', async () => {
  render(<App />)
  await press('من', 'می‌رم')
  await userEvent.click(button('منفی: نمی‌رم'))
  await userEvent.click(button('محبوب‌ها'))
  await press('دکمه اضافه کن', 'جای خالی، ردیف ۱، ستون ۱')
  await userEvent.click(button(/همین پیام/))
  await userEvent.click(button('تموم شد'))
  await userEvent.click(button('پاک همه'))
  await press('من نمی‌رم')
  expect(message()).toBe('من نمی‌رم')
})

it('keeps one word as a second button that works like the first', async () => {
  render(<App />)
  await press('می‌رم')
  await userEvent.click(button('محبوب‌ها'))
  await press('دکمه اضافه کن', 'جای خالی، ردیف ۱، ستون ۱')
  await userEvent.click(button(/همین پیام/))
  await userEvent.click(button('تموم شد'))
  await userEvent.click(button('پاک همه'))
  await userEvent.click(button('صفحه اصلی'))
  await press('ما')
  await userEvent.click(button('محبوب‌ها'))
  await press('می‌رم')
  expect(message()).toBe('ما می‌ریم')
})

it("puts the person's name in «من … هستم»", async () => {
  render(<App />)
  await openSettings()
  await userEvent.click(button('اسم من رو بنویس'))
  await userEvent.type(screen.getByLabelText('اسمت چیه؟'), 'مکس')
  await userEvent.click(button('ذخیره'))
  await press('پوشه جمله‌ها', 'من مکس هستم')
  expect(message()).toBe('من مکس هستم')
  await userEvent.click(button('منفی: نیستم'))
  expect(message()).toBe('من مکس نیستم')
})

it('shows bigger buttons on more screens, with every button still on one of them', async () => {
  render(<App />)
  const all = board().getAllByRole('button').map((element) => element.getAttribute('aria-label'))
  await openSettings()
  await userEvent.click(screen.getByRole('radio', { name: 'خیلی بزرگ' }))
  await userEvent.click(button('بستن'))
  const seen = board().getAllByRole('button').map((element) => element.getAttribute('aria-label'))
  await userEvent.click(button('صفحه ۲'))
  seen.push(...board().getAllByRole('button').map((element) => element.getAttribute('aria-label')))
  await userEvent.click(button('صفحه ۳'))
  seen.push(...board().getAllByRole('button').map((element) => element.getAttribute('aria-label')))
  expect(button('صفحه ۱')).toBeDefined()
  expect(seen.sort()).toEqual(all.sort())
})

it('keeps the question mark of a whole sentence where it belongs', async () => {
  render(<App />)
  await press('پوشه جمله‌ها', 'حالت چطوره؟', 'ممنون')
  expect(message()).toBe('حالت چطوره؟ ممنون')
})
