import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { items } from './data/board'
import { reloadHistory } from './lib/history'
import { reloadPersonal, type PersonalButton } from './lib/personal'

// The same result with or without the clips on this computer.
vi.mock('./data/voice.json', () => ({ default: {} }))
beforeEach(() => {
  reloadPersonal()
  reloadHistory()
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const board = () => within(screen.getByRole('main'))
const message = () => screen.getByRole('group', { name: 'پیام' }).querySelector('[aria-live]')!.textContent
const step = () => within(screen.getByRole('navigation', { name: 'قدم‌ها' })).getAllByRole('button').find((each) => each.getAttribute('aria-current'))!.textContent
const press = async (...names: string[]) => {
  for (const name of names) await userEvent.click(board().getByRole('button', { name }))
}
const click = async (...names: (string | RegExp)[]) => {
  for (const name of names) await userEvent.click(button(name))
}
const openSettings = () => click('تنظیمات', 'بیشتر')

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

const save = (buttons: PersonalButton[]) => {
  localStorage.setItem('farsi-aac:personal', JSON.stringify({ version: 1, buttons }))
  reloadPersonal()
}

it('builds a sentence step by step, with the verb last, and speaks it', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  expect(step()).toBe('کی؟')
  await press('من')
  expect(step()).toBe('چی؟ / کجا؟')
  await press('دسته خوراکی‌ها', 'آب')
  expect(step()).toBe('چیکار؟')
  await press('می‌خوام')
  expect(message()).toBe('من آب می‌خوام')
  await click('بگو')
  expect(speak.mock.lastCall![0].text).toBe('من آب می‌خوام')
})

it('uses the right person for the verb after a question or a noun', async () => {
  render(<App />)
  await press('تو', 'دسته سؤال‌ها', 'چی', 'می‌خوام')
  expect(message()).toBe('تو چی می‌خوای')
  await click('همه رو پاک کن')
  await press('ما', 'دسته جا و زمان', 'پارک', 'می‌رم')
  expect(message()).toBe('ما پارک می‌ریم')
})

it('lets any step be skipped', async () => {
  render(<App />)
  await press('چیکار؟', 'می‌رم')
  expect(message()).toBe('می‌رم')
  await press('جمله‌ها', 'صفحه ۲')
  expect(step()).toBe('جمله‌ها')
})

it('goes back to the step of a deleted word, and to the first one after clearing', async () => {
  render(<App />)
  await press('من', 'دسته خوراکی‌ها', 'آب', 'می‌خوام')
  await click('یکی یکی پاک کن')
  expect(step()).toBe('چیکار؟')
  await click('یکی یکی پاک کن')
  expect(step()).toBe('چی؟ / کجا؟')
  await click('یکی یکی پاک کن')
  expect(step()).toBe('کی؟')
  await press('من')
  await click('همه رو پاک کن')
  expect(step()).toBe('کی؟')
})

it('stays in the same place when moving on by itself is off', async () => {
  render(<App />)
  await openSettings()
  await click('حرف زدن')
  await userEvent.click(screen.getByRole('switch', { name: 'خودش بره قدم بعدی' }))
  await click('بستن')
  await press('من', 'چی؟ / کجا؟', 'دسته خوراکی‌ها', 'آب', 'چایی')
  expect(message()).toBe('من آب چایی')
  await click('یکی یکی پاک کن')
  expect(board().getByRole('button', { name: 'آب' })).toBeDefined()
})

it('stays with the small words, which need another word after them', async () => {
  render(<App />)
  await press('من', 'دسته کلمه‌ها', 'با')
  expect(step()).toBe('چی؟ / کجا؟')
  await press('چی؟ / کجا؟', 'دسته آدم‌ها', 'مامان', 'می‌رم')
  expect(message()).toBe('من با مامان می‌رم')
})

it('reaches every word and phrase, at every button size', async () => {
  const all = new Set(items.map(({ label, label_hint }) => (label_hint ? `${label} (${label_hint})` : label)))
  for (const size of ['normal', 'large', 'largest']) {
    localStorage.setItem('farsi-aac:settings', JSON.stringify({ size }))
    const { container, unmount } = render(<App />)
    const seen = new Set<string>()
    const tap = async (name: string) => userEvent.click(board().getByRole('button', { name }))
    const look = () => container.querySelectorAll('.word').forEach((word) => seen.add(word.getAttribute('aria-label') ?? ''))
    const lookThrough = async () => {
      look()
      for (const page of container.querySelectorAll<HTMLElement>('.numbers button')) {
        await userEvent.click(page)
        look()
      }
    }
    await tap('آدم‌های دیگه')
    await lookThrough()
    await tap('چیکار؟')
    await tap('کارهای دیگه')
    await lookThrough()
    await tap('جمله‌ها')
    await lookThrough()
    for (const name of ['خوراکی‌ها', 'آدم‌ها', 'جا و زمان', 'چیزها', 'حس و بدن', 'سؤال‌ها', 'کلمه‌ها', 'دکمه‌های من']) {
      await tap('چی؟ / کجا؟')
      await tap(`دسته ${name}`)
      await lookThrough()
    }
    expect([...all].filter((label) => !seen.has(label)), size).toEqual([])
    unmount()
  }
}, 60_000)

it('changes the last verb', async () => {
  render(<App />)
  await press('چیکار؟', 'می‌رم')
  await click('نمی‌رم')
  expect(message()).toBe('نمی‌رم')
  await click('شکل‌های دیگه', 'ما: نمی‌ریم')
  expect(message()).toBe('نمی‌ریم')
  await click('شکل‌های دیگه', 'گذشته: نرفتیم')
  expect(message()).toBe('نرفتیم')
})

it('brings a cleared message back, even after a reload', async () => {
  const first = render(<App />)
  await press('من', 'چیکار؟', 'می‌رم')
  await click('همه رو پاک کن')
  expect(message()).toBe('')
  first.unmount()
  render(<App />)
  await click(/برگردوندن/)
  expect(message()).toBe('من می‌رم')
})

it('can say no, yes, stop and help from every step and panel, and urgent things always speak', async () => {
  const speak = fakeVoice('fa-IR')
  localStorage.setItem('farsi-aac:settings', JSON.stringify({ sayEachWord: false }))
  render(<App />)
  const fixed = within(screen.getByRole('navigation', { name: 'دکمه‌های ثابت' }))
  const sayFixed = async () => {
    for (const name of ['نه', 'آره', 'بسه', 'کمک']) {
      speak.mockClear()
      await userEvent.click(fixed.getByRole('button', { name }))
      expect(speak.mock.lastCall![0].text).toBe(name)
    }
  }
  for (const name of ['کی؟', 'چی؟ / کجا؟', 'چیکار؟', 'جمله‌ها']) {
    await press(name)
    await sayFixed()
  }
  await click('تنظیمات')
  await sayFixed()
  await click('فوری')
  await sayFixed()
  await press('درد دارم')
  expect(speak.mock.lastCall![0].text).toBe('درد دارم')
  await press('توجه لطفاً')
  await vi.waitFor(() => expect(speak.mock.lastCall![0].text).toBe('توجه لطفاً'))
})

it('comes back to the same page when a panel closes', async () => {
  render(<App />)
  await press('چی؟ / کجا؟', 'دسته خوراکی‌ها', 'صفحه ۲')
  await click('فوری', 'بستن')
  expect(button('صفحه ۲').getAttribute('aria-current')).toBe('page')
})

it('says so when there is no Farsi voice, and never uses another language', async () => {
  const speak = fakeVoice('ar-SA')
  render(<App />)
  await press('جمله‌ها', 'سلام')
  await click('بگو')
  expect(screen.getByRole('status').textContent).toContain('صدای فارسی نداره')
  expect(speak).not.toHaveBeenCalled()
})

it('switches phrases and words to «شما»', async () => {
  localStorage.setItem('farsi-aac:settings', JSON.stringify({ polite: true }))
  render(<App />)
  await click('بله')
  await press('جمله‌ها')
  for (const page of within(screen.getByRole('navigation', { name: 'صفحه‌ها' })).getAllByRole('button')) {
    await userEvent.click(page)
    if (screen.queryByRole('button', { name: 'دوباره بگین' })) break
  }
  await press('دوباره بگین')
  expect(message()).toBe('بله دوباره بگین')
})

const type = (...keys: string[]) => press(...keys)

it('types a sentence, and deletes it a letter or a word at a time', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  await press('من')
  await click('تنظیمات', 'کیبورد')
  await type('س', 'و', 'ش', 'ی', 'فاصله', 'ه', 'ا')
  await click('بگو')
  expect(speak.mock.lastCall![0].text).toBe('من سوشی ها')
  await click('توقف')
  await type('پاک کردن یه حرف')
  await click('بگو')
  expect(speak.mock.lastCall![0].text).toBe('من سوشی ه')
  await click('یکی یکی پاک کن', 'بستن')
  expect(message()).toBe('من سوشی')
  await click('یکی یکی پاک کن')
  expect(message()).toBe('من')
})

it('says a typed word when it is finished, but not letter by letter', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  await click('تنظیمات', 'کیبورد')
  await type('آ', 'ب')
  expect(speak).not.toHaveBeenCalled()
  await type('فاصله')
  expect(speak.mock.lastCall![0].text).toBe('آب')
})

it('takes a suggestion, and letters from a real keyboard', async () => {
  render(<App />)
  await click('تنظیمات', 'کیبورد')
  await userEvent.keyboard('میخ')
  await userEvent.click(within(screen.getByRole('group', { name: 'پیشنهاد کلمه' })).getByRole('button', { name: 'می‌خوام' }))
  await click('بستن')
  expect(message()).toBe('می‌خوام')
})

it('makes a button that stays, speaks its own text, and can change category and be deleted', async () => {
  const speak = fakeVoice('fa-IR')
  const first = render(<App />)
  await press('چی؟ / کجا؟', 'دسته دکمه‌های من', 'دکمه‌ی تازه بساز')
  await click('ذخیره')
  expect(screen.getByRole('alert').textContent).toContain('اول بنویس')
  await userEvent.type(screen.getByLabelText('روی دکمه چی باشه؟'), 'سوشی')
  await click('صدا')
  await userEvent.type(screen.getByLabelText('چی بگه؟'), 'من سوشی دوست دارم')
  await click('ذخیره')
  await press('سوشی')
  expect(speak.mock.lastCall![0].text).toBe('من سوشی دوست دارم')
  first.unmount()
  reloadPersonal()

  render(<App />)
  expect(message()).toBe('من سوشی دوست دارم')
  await click('تنظیمات', 'دکمه‌های من', 'تغییر سوشی')
  await userEvent.selectOptions(screen.getByLabelText('توی کدوم دسته؟'), 'خوراکی‌ها')
  await click('ذخیره', 'بستن')
  await press('چی؟ / کجا؟', 'دسته خوراکی‌ها')
  await userEvent.click(within(screen.getByRole('navigation', { name: 'صفحه‌ها' })).getAllByRole('button').at(-1)!)
  await press('سوشی')
  await click('تنظیمات', 'دکمه‌های من', 'تغییر سوشی', 'حذف دکمه', 'آره، حذفش کن')
  expect(screen.queryByRole('button', { name: 'تغییر سوشی' })).toBeNull()
  // The message still has its words.
  expect(message()).toBe('من سوشی دوست دارم من سوشی دوست دارم')
})

it('still shows the buttons that were made on the phase 4 board', async () => {
  const place = { row: 2, column_from_right: 7 }
  save([
    { kind: 'own', id: 'own-1', page: 'body', place, label: 'زخم', type: 'thing' },
    { kind: 'word', id: 'own-2', page: 'favorites', place, item: 'home-verb-go' },
    { kind: 'own', id: 'own-3', page: 'interests', place, label: 'قطار', type: 'thing' },
  ])
  render(<App />)
  const lastPage = async () => userEvent.click(within(screen.getByRole('navigation', { name: 'صفحه‌ها' })).getAllByRole('button').at(-1)!)
  await press('چی؟ / کجا؟', 'دسته حس و بدن')
  await lastPage()
  await press('زخم', 'چی؟ / کجا؟', 'دسته دکمه‌های من')
  await lastPage()
  await press('قطار')
  expect(message()).toBe('زخم قطار')
  await click('تنظیمات', 'دکمه‌های من')
  expect(button('تغییر می‌رم')).toBeDefined()
})

it('keeps the current message as a button', async () => {
  render(<App />)
  await press('من', 'چیکار؟', 'می‌رم')
  await click('نمی‌رم', 'تنظیمات', 'دکمه‌های من', 'دکمه‌ی تازه بساز', /همین پیام/, 'همه رو پاک کن', 'بستن')
  await press('چی؟ / کجا؟', 'دسته دکمه‌های من', 'من نمی‌رم')
  expect(message()).toBe('من نمی‌رم')
})

it('keeps one word as a second button that works like the first', async () => {
  render(<App />)
  await press('چیکار؟', 'می‌رم')
  await click('تنظیمات', 'دکمه‌های من', 'دکمه‌ی تازه بساز', /همین پیام/, 'همه رو پاک کن', 'بستن')
  await press('ما', 'دسته دکمه‌های من', 'می‌رم')
  expect(message()).toBe('ما می‌ریم')
})

it("puts the person's name in «من … هستم»", async () => {
  render(<App />)
  await click('تنظیمات', 'اسم من رو بنویس')
  await userEvent.type(screen.getByLabelText('اسمت چیه؟'), 'مکس')
  await click('ذخیره', 'بستن')
  await press('جمله‌ها')
  for (const page of within(screen.getByRole('navigation', { name: 'صفحه‌ها' })).getAllByRole('button')) {
    await userEvent.click(page)
    if (screen.queryByRole('button', { name: 'من مکس هستم' })) break
  }
  await press('من مکس هستم')
  expect(message()).toBe('من مکس هستم')
  await click('نیستم')
  expect(message()).toBe('من مکس نیستم')
})

it('keeps the question mark of a whole sentence where it belongs', async () => {
  localStorage.setItem('farsi-aac:message', JSON.stringify({ tokens: [{ kind: 'word', id: 'phrase-36', polite: false }, { kind: 'word', id: 'phrase-42', polite: false }], cleared: [] }))
  render(<App />)
  expect(message()).toBe('حالت چطوره؟ ممنون')
})

const boxes = () => [...screen.getByRole('group', { name: 'پیام' }).querySelectorAll('.box')].map((box) => box.textContent)

it('shows each word of the message in its own box', async () => {
  render(<App />)
  await press('من', 'دسته جا و زمان', 'اتاق', 'دوست دارم')
  expect(boxes()).toEqual(['من', 'اتاق', 'دوست دارم'])
  await click('همه رو پاک کن')
  // The question mark of «می‌شه؟» still goes to the end.
  await press('چی؟ / کجا؟', 'دسته سؤال‌ها', 'می‌شه؟', 'می‌رم')
  expect(boxes()).toEqual(['می‌شه', 'برم؟'])
  await click('همه رو پاک کن', 'تنظیمات', 'کیبورد')
  await type('آ', 'ب', 'فاصله', 'ن')
  expect(boxes()).toEqual(['آب', 'ن'])
})

it('turns dark with the moon, and stays dark', async () => {
  const first = render(<App />)
  await click('حالت تاریک')
  expect(document.documentElement.hasAttribute('data-dark')).toBe(true)
  first.unmount()
  document.documentElement.removeAttribute('data-dark')
  render(<App />)
  expect(document.documentElement.hasAttribute('data-dark')).toBe(true)
  await click('حالت تاریک')
  expect(document.documentElement.hasAttribute('data-dark')).toBe(false)
})

/** Each message in the open history: its text, and whether it was said or only written. */
const past = () => [...screen.getByRole('main', { name: 'تاریخچه' }).querySelectorAll('.say')].map((row) =>
  `${row.querySelector('span')!.textContent} | ${row.querySelector('small')!.textContent!.split('، ')[1]}`)

it('keeps what was said and what was only written, once each, newest first', async () => {
  fakeVoice('fa-IR')
  render(<App />)
  expect(screen.queryByRole('button', { name: 'تاریخچه' })).toBeNull()
  await press('من', 'چیکار؟', 'می‌رم')
  await click('بگو', 'همه رو پاک کن')
  await press('ما', 'چیکار؟', 'می‌رم')
  await click('همه رو پاک کن', 'تنظیمات', 'کیبورد')
  await type('آ', 'ب', 'فاصله', 'ن')
  await click('همه رو پاک کن', 'تاریخچه')
  expect(past()).toEqual(['آب ن | نوشته شد', 'ما می‌ریم | نوشته شد', 'من می‌رم | گفته شد'])
})

it('keeps no, yes, stop, help and urgent words when they are pressed', async () => {
  fakeVoice('fa-IR')
  render(<App />)
  await click('کمک', 'بسه', 'فوری', 'درد دارم', 'توجه لطفاً', 'همه رو پاک کن', 'تاریخچه')
  expect(past()).toEqual(['توجه لطفاً | گفته شد', 'درد دارم | گفته شد', 'بسه | گفته شد', 'کمک | گفته شد'])
})

it('keeps a message that is deleted word by word or letter by letter, but not the steps on the way', async () => {
  render(<App />)
  await press('من', 'دسته خوراکی‌ها', 'آب')
  await click('یکی یکی پاک کن')
  await press('دسته خوراکی‌ها', 'چایی')
  await click('یکی یکی پاک کن', 'یکی یکی پاک کن', 'تنظیمات', 'کیبورد')
  await type('ن', 'و', 'ن')
  for (let i = 0; i < 3; i++) await type('پاک کردن یه حرف')
  await type('ن', 'پاک کردن یه حرف')
  await click('تاریخچه')
  expect(past()).toEqual(['نون | نوشته شد', 'من چایی | نوشته شد'])
})

it('says so when a message was never heard', async () => {
  fakeVoice('ar-SA')
  render(<App />)
  await press('جمله‌ها', 'سلام')
  await click('بگو', 'همه رو پاک کن', 'تاریخچه')
  expect(past()).toEqual(['سلام | نوشته شد'])
})

it('says a message again without moving anything, and puts it back to change it', async () => {
  const speak = fakeVoice('fa-IR')
  const first = render(<App />)
  await press('من', 'چیکار؟', 'می‌رم')
  await click('همه رو پاک کن')
  await press('جمله‌ها', 'سلام')
  await click('همه رو پاک کن')
  first.unmount()
  reloadHistory()

  render(<App />)
  await click('تنظیمات')
  await press('تاریخچه')
  const before = past()
  await press('بگو: من می‌رم')
  expect(speak.mock.lastCall![0].text).toBe('من می‌رم')
  expect(message()).toBe('')
  expect(past()).toEqual(before)
  await click('توقف')
  await press('بذار توی پیام: من می‌رم')
  await click('نمی‌رم')
  expect(message()).toBe('من نمی‌رم')
  await click('همه رو پاک کن', 'تاریخچه')
  expect(past()).toEqual(['من نمی‌رم | نوشته شد', 'من می‌رم | گفته شد', ...before])
})

it('deletes one message or all of them, also from «برگردوندن پیام»', async () => {
  render(<App />)
  for (const name of ['سلام', 'ممنون']) {
    await press('جمله‌ها', name)
    await click('همه رو پاک کن')
  }
  await click('تاریخچه', 'پاک کردن', 'حذف: ممنون')
  expect(past()).toEqual(['سلام | نوشته شد'])
  await click('برگردوندن پیام')
  expect(message()).toBe('سلام')
  await click('همه رو پاک کن', 'کل تاریخچه رو پاک کن', 'نه، بمونه', 'کل تاریخچه رو پاک کن', 'آره، پاکش کن')
  expect(past()).toEqual([])
  expect(screen.queryByRole('button', { name: 'برگردوندن پیام' })).toBeNull()
  expect(localStorage['farsi-aac:history']).toBe('[]')
})

it('keeps nothing new when the history is off', async () => {
  fakeVoice('fa-IR')
  render(<App />)
  await openSettings()
  await click('حرف زدن')
  await userEvent.click(screen.getByRole('switch', { name: 'تاریخچه رو نگه دار' }))
  await click('بستن', 'کمک', 'بگو', 'همه رو پاک کن')
  expect(localStorage['farsi-aac:history']).toBeUndefined()
  await click('تنظیمات', 'تاریخچه')
  expect(screen.getByText(/تاریخچه خاموشه/)).toBeDefined()
})
