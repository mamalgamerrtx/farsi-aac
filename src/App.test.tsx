import { existsSync } from 'node:fs'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { about } from './data/about'
import { App } from './App'
import { items } from './data/board'
import { contact } from './lib/social'
import { reloadHistory } from './lib/history'
import { reloadPersonal, type PersonalButton } from './lib/personal'
import { onBoard } from './test-board'

// The same result with or without the clips on this computer.
vi.mock('./data/voice.json', () => ({ default: {} }))
beforeEach(() => {
  reloadPersonal()
  reloadHistory()
})

const versionLine = `نسخه‌ی ${__APP_VERSION__}`
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const board = () => within(screen.getByRole('main'))
const message = () => screen.getByRole('group', { name: 'پیام' }).querySelector('[aria-live]')!.textContent
const step = () => within(screen.getByRole('navigation', { name: 'قدم‌ها' })).getAllByRole('button').find((each) => each.getAttribute('aria-current'))!.querySelector('span')!.textContent
const press = async (...names: string[]) => {
  for (const name of names) await userEvent.click(onBoard(name))
}
const click = async (...names: (string | RegExp)[]) => {
  for (const name of names) await userEvent.click(button(name))
}
const openSettings = () => click('تنظیمات', 'تنظیمات بیشتر')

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

it('says what someone likes to do, with the activities', async () => {
  render(<App />)
  await press('من', 'دسته سرگرمی‌ها', 'نقاشی', 'دوست دارم')
  expect(message()).toBe('من نقاشی دوست دارم')
  await click('همه رو پاک کن')
  await press('ما', 'دسته سرگرمی‌ها', 'پیاده‌روی', 'می‌رم')
  expect(message()).toBe('ما پیاده‌روی می‌ریم')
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
  await click('گویا')
  await press('من', 'چی؟ / کجا؟', 'دسته خوراکی‌ها', 'آب', 'چایی')
  expect(message()).toBe('من آب چایی')
  await click('یکی یکی پاک کن')
  expect(board().getByRole('button', { name: 'آب' })).toBeDefined()
})

it('stays with the small words, which need another word after them', async () => {
  render(<App />)
  await press('من', 'دسته کلمه‌ها', 'با')
  expect(step()).toBe('چی؟ / کجا؟')
  await press('برگشت به «چی؟ / کجا؟»', 'دسته آدم‌ها', 'مامان', 'می‌رم')
  expect(message()).toBe('من با مامان می‌رم')
})

it('starts the other people after the six of «کی؟», which come back with «برگشت»', async () => {
  for (const size of ['normal', 'large', 'largest']) {
    localStorage.setItem('farsi-aac:settings', JSON.stringify({ size }))
    const { container, unmount } = render(<App />)
    await press('آدم‌های دیگه')
    const names = [...container.querySelectorAll('.scroller button')].map((each) => each.textContent)
    expect(names.slice(0, 3)).toEqual(['خودم', 'مامان', 'بابا'])
    for (const first of ['من', 'تو', 'اون', 'ما', 'شما', 'اونا']) expect(names).not.toContain(first)
    await press('صفحه ۲', 'برگشت به «کی؟»')
    expect([...container.querySelectorAll('.first .word')].map((each) => each.textContent)).toEqual(['من', 'تو', 'اون', 'ما', 'شما', 'اونا'])
    expect(message()).toBe('')
    unmount()
  }
})

it('keeps everyone together under «چی؟ / کجا؟», where the six have no other place', async () => {
  const { container } = render(<App />)
  await press('چی؟ / کجا؟', 'دسته آدم‌ها')
  expect([...container.querySelectorAll('.scroller button')].slice(0, 8).map((each) => each.textContent)).toEqual(['من', 'تو', 'اون', 'ما', 'شما', 'اونا', 'خودم', 'مامان'])
})

it('turns the button of a step into «برگشت» while one of its categories is open', async () => {
  render(<App />)
  const names = () => within(screen.getByRole('navigation', { name: 'قدم‌ها' })).getAllByRole('button').map((each) => each.getAttribute('aria-label'))
  const steps = ['کی؟', 'چی؟ / کجا؟', 'چیکار؟', 'جمله‌ها']
  expect(names()).toEqual(steps)
  await press('چی؟ / کجا؟', 'دسته خوراکی‌ها')
  // The other steps keep their names, and lead to where they always do.
  expect(names()).toEqual(['کی؟', 'برگشت به «چی؟ / کجا؟»', 'چیکار؟', 'جمله‌ها'])
  await press('برگشت به «چی؟ / کجا؟»')
  expect(names()).toEqual(steps)
  expect(board().getByRole('button', { name: 'دسته خوراکی‌ها' })).toBeDefined()
  await press('چیکار؟', 'کارهای دیگه')
  expect(names()[2]).toBe('برگشت به «چیکار؟»')
  await press('کی؟')
  expect(names()).toEqual(steps)
  // The phrases open at once, so there is nothing to go back to.
  await press('جمله‌ها')
  expect(names()).toEqual(steps)
})

it('reaches every word and phrase, at every button size', async () => {
  const all = new Set(items.map(({ label, label_hint }) => (label_hint ? `${label} (${label_hint})` : label)))
  for (const size of ['normal', 'large', 'largest']) {
    localStorage.setItem('farsi-aac:settings', JSON.stringify({ size }))
    const { container, unmount } = render(<App />)
    const seen = new Set<string>()
    const tap = async (name: string | RegExp) => userEvent.click(onBoard(name))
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
    for (const name of ['خوراکی‌ها', 'آدم‌ها', 'جا و زمان', 'چیزها', 'حس و بدن', 'سؤال‌ها', 'کلمه‌ها', 'سرگرمی‌ها']) {
      await tap(/چی؟ . کجا؟/)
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

it('can say no, yes, stop and help from every step, and urgent things always speak', async () => {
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
  await press('کی؟')
  await click('فوری')
  await sayFixed()
  await click('فوری', 'درد دارم')
  expect(speak.mock.lastCall![0].text).toBe('درد دارم')
  await click('توجه لطفاً')
  await vi.waitFor(() => expect(speak.mock.lastCall![0].text).toBe('توجه لطفاً'))
})

it('has one button with a sun and a moon in the settings, and leaves the message alone there', async () => {
  render(<App />)
  await press('من')
  const moon = () => screen.queryByRole('switch', { name: 'حالت تاریک' })
  expect(moon()).toBeNull()
  await click('تنظیمات')
  for (const page of ['کارت‌های من', 'دانلود آفلاین', 'پشتیبان', 'تنظیمات بیشتر', 'درباره']) {
    expect(moon()).not.toBeNull()
    await click(page)
    expect(moon()).not.toBeNull()
    expect(screen.queryByRole('group', { name: 'پیام' })).toBeNull()
    await userEvent.keyboard('{Backspace}{Delete}')
    await click('برگشت')
  }
  await click('گویا')
  expect(moon()).toBeNull()
  expect(message()).toBe('من')
})

it('has «نه» and the others only in «گویا», and the three parts everywhere', async () => {
  render(<App />)
  const five = () => screen.queryByRole('navigation', { name: 'دکمه‌های ثابت' })
  const parts = () => within(screen.getByRole('navigation', { name: 'بخش‌های برنامه' })).getAllByRole('button')
  const open = () => parts().filter((each) => each.getAttribute('aria-current')).map((each) => each.textContent)
  expect(parts().map((each) => each.textContent)).toEqual(['حس من', 'گویا', 'تنظیمات'])
  expect(five()).not.toBeNull()
  await click('تنظیمات')
  expect([five(), open()]).toEqual([null, ['تنظیمات']])
  for (const page of ['کارت‌های من', 'دانلود آفلاین', 'پشتیبان', 'تنظیمات بیشتر', 'درباره']) {
    await click(page)
    expect([five(), open()]).toEqual([null, ['تنظیمات']])
    // The part that is open leads back to where it starts.
    await click('تنظیمات')
  }
  await click('حس من')
  expect([five(), open()]).toEqual([null, ['حس من']])
  await click('گویا')
  expect(open()).toEqual(['گویا'])
  expect(within(five()!).getAllByRole('button').map((each) => each.textContent)).toEqual(['نه', 'آره', 'بسه', 'کمک', 'فوری'])
})

it('comes back to the same page when a panel closes', async () => {
  render(<App />)
  await press('چی؟ / کجا؟', 'دسته خوراکی‌ها', 'صفحه ۲')
  await click('تنظیمات', 'گویا')
  expect(button('صفحه ۲').getAttribute('aria-current')).toBe('page')
})

const urgent = () => screen.queryByRole('group', { name: 'فوری' })

it('opens «فوری» over the board, and a press outside closes it without saying anything', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  await press('چی؟ / کجا؟', 'دسته خوراکی‌ها', 'صفحه ۲')
  await click('فوری')
  expect(within(urgent()!).getAllByRole('button').map((each) => each.getAttribute('aria-label') ?? each.textContent)).toHaveLength(6)
  expect(button('فوری').getAttribute('aria-expanded')).toBe('true')
  // Two quick presses are both for the list, and never for a word behind it.
  await click('درد دارم', 'درد دارم')
  expect(speak).toHaveBeenCalledTimes(2)
  expect(message()).toBe('درد دارم درد دارم')
  await press('صفحه ۱')
  expect(urgent()).toBeNull()
  // The press only closed the list.
  expect(button('صفحه ۲').getAttribute('aria-current')).toBe('page')
  expect(speak).toHaveBeenCalledTimes(2)
  // The rest of what is always there works at once.
  await click('فوری', 'کمک')
  expect(speak.mock.lastCall![0].text).toBe('کمک')
  expect(urgent()).toBeNull()
  await click('فوری')
  await userEvent.click(document.body)
  expect(urgent()).toBeNull()
})

it('has a picture on every line of «فوری», unless pictures are off', async () => {
  const pictures = () => within(urgent()!).getAllByRole('button').map((each) => each.querySelector('img')?.getAttribute('src')?.split('symbols/')[1])
  const { unmount } = render(<App />)
  await click('فوری')
  const files = pictures()
  expect(new Set(files).size).toBe(6)
  for (const file of files) expect(existsSync(`public/symbols/${file}`), file).toBe(true)
  unmount()
  localStorage.setItem('farsi-aac:settings', JSON.stringify({ pictures: false }))
  render(<App />)
  await click('فوری')
  expect(pictures().filter(Boolean)).toEqual([])
})

it('uses «فوری» with the keys alone', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  await press('من')
  button('فوری').focus()
  await userEvent.keyboard('{Enter}')
  expect(document.activeElement).toBe(button('درد دارم'))
  await userEvent.keyboard('{Enter}')
  expect(speak.mock.lastCall![0].text).toBe('درد دارم')
  await userEvent.keyboard('{Escape}')
  expect(urgent()).toBeNull()
  expect(document.activeElement).toBe(button('فوری'))
  // Only the list was closed.
  expect(message()).toBe('من درد دارم')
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
  await click('کیبورد')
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
  await click('کیبورد')
  await type('آ', 'ب')
  expect(speak).not.toHaveBeenCalled()
  await type('فاصله')
  expect(speak.mock.lastCall![0].text).toBe('آب')
})

it('takes a suggestion, and letters from a real keyboard', async () => {
  render(<App />)
  await click('کیبورد')
  await userEvent.keyboard('میخ')
  await userEvent.click(within(screen.getByRole('group', { name: 'پیشنهاد کلمه' })).getByRole('button', { name: 'می‌خوام' }))
  await click('بستن')
  expect(message()).toBe('می‌خوام')
})

it('makes a button that stays, speaks its own text, and can change category and be deleted', async () => {
  const speak = fakeVoice('fa-IR')
  const first = render(<App />)
  await press('چی؟ / کجا؟', 'کارت‌های من', 'کارت تازه بساز')
  // It asks where the card goes, and chooses nothing by itself.
  await click('ذخیره')
  expect(screen.getByRole('alert').textContent).toContain('اول بخشش')
  await click('کارت‌های من', 'ذخیره')
  expect(screen.getByRole('alert').textContent).toContain('اول بنویس')
  await userEvent.type(screen.getByLabelText('روی کارت چی باشه؟'), 'سوشی')
  await click('صدا')
  await userEvent.type(screen.getByLabelText('چی بگه؟'), 'من سوشی دوست دارم')
  await click('ذخیره')
  await press('سوشی')
  expect(speak.mock.lastCall![0].text).toBe('من سوشی دوست دارم')
  first.unmount()
  reloadPersonal()

  render(<App />)
  expect(message()).toBe('من سوشی دوست دارم')
  await click('تنظیمات', 'کارت‌های من', 'تغییر سوشی')
  await click('بخش')
  expect(button('کارت‌های من').getAttribute('aria-pressed')).toBe('true')
  await click('خوراکی‌ها', 'ذخیره', 'گویا')
  await press('چی؟ / کجا؟', 'دسته خوراکی‌ها')
  await userEvent.click(within(screen.getByRole('navigation', { name: 'صفحه‌ها' })).getAllByRole('button').at(-1)!)
  await press('سوشی')
  await click('تنظیمات', 'کارت‌های من', 'تغییر سوشی', 'حذف کارت', 'آره، حذفش کن')
  expect(screen.queryByRole('button', { name: 'تغییر سوشی' })).toBeNull()
  await click('گویا')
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
  await press('زخم', 'برگشت به «چی؟ / کجا؟»', 'کارت‌های من')
  await lastPage()
  await press('قطار')
  expect(message()).toBe('زخم قطار')
  await click('تنظیمات', 'کارت‌های من')
  expect(button('تغییر می‌رم')).toBeDefined()
})

it('keeps the current message as a button', async () => {
  render(<App />)
  await press('من', 'چیکار؟', 'می‌رم')
  await click('نمی‌رم', 'تنظیمات', 'کارت‌های من', 'کارت تازه بساز', /همین پیام/, 'کارت‌های من', 'گویا', 'همه رو پاک کن')
  await press('چی؟ / کجا؟', 'کارت‌های من', 'من نمی‌رم')
  expect(message()).toBe('من نمی‌رم')
})

it('keeps one word as a second button that works like the first', async () => {
  render(<App />)
  await press('چیکار؟', 'می‌رم')
  await click('تنظیمات', 'کارت‌های من', 'کارت تازه بساز', /همین پیام/, 'کارت‌های من', 'گویا', 'همه رو پاک کن')
  await press('ما', 'کارت‌های من', 'می‌رم')
  expect(message()).toBe('ما می‌ریم')
})

it("puts the person's name in «من … هستم»", async () => {
  render(<App />)
  await click('تنظیمات', 'کارت‌های من', 'اسم من رو بنویس')
  await userEvent.type(screen.getByLabelText('اسمت چیه؟'), 'مکس')
  await click('ذخیره', 'گویا')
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

it('says what to check when nothing is heard, at the top of the settings only', async () => {
  render(<App />)
  await click('تنظیمات')
  const note = screen.getByText('اگه صدا نمی‌شنوی، ببین صدای دستگاهت قطع نباشه.')
  expect(note.compareDocumentPosition(screen.getByRole('heading', { name: 'تنظیمات' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  await userEvent.click(screen.getByRole('radio', { name: 'English' }))
  expect(screen.getByText('Can’t hear anything? Check that your device isn’t muted.')).toBeDefined()
  await click('My cards')
  expect(screen.queryByText(/hear anything/)).toBeNull()
})

it('has the name under «کارت تازه بساز», in the settings and in the empty category', async () => {
  render(<App />)
  const texts = () => board().getAllByRole('button').map((each) => each.textContent)
  const under = () => texts()[texts().indexOf('کارت تازه بساز') + 1]
  await press('چی؟ / کجا؟', 'کارت‌های من')
  expect(under()).toBe('اسم من رو بنویس')
  await click('اسم من رو بنویس', 'لغو')
  // Closing the name leads back to where it was opened.
  expect(under()).toBe('اسم من رو بنویس')
  await click('تنظیمات')
  expect(texts()).not.toContain('اسم من رو بنویس')
  await click('کارت‌های من')
  expect(under()).toBe('اسم من رو بنویس')
  await click('اسم من رو بنویس')
  await userEvent.type(screen.getByLabelText('اسمت چیه؟'), 'مکس')
  await click('ذخیره')
  expect(under()).toBe('اسم من: مکس')
})

it('offers names to pick, says them in their sentence, and keeps any other name too', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  await click('تنظیمات', 'کارت‌های من', 'اسم من رو بنویس')
  const list = () => within(screen.getByRole('group', { name: 'اسم‌ها' })).getAllByRole('button').map((each) => each.textContent)
  // Nothing to look through until it is asked for.
  expect(screen.queryByRole('group', { name: 'اسم‌ها' })).toBeNull()
  await userEvent.type(screen.getByLabelText('اسمت چیه؟'), 'صحر')
  expect(list()[0]).toBe('سحر')
  await click('سحر')
  expect(speak.mock.lastCall![0].text).toBe('من سحر هستم')
  expect(screen.getByLabelText<HTMLInputElement>('اسمت چیه؟').value).toBe('سحر')
  expect(button('سحر').getAttribute('aria-pressed')).toBe('true')
  await userEvent.clear(screen.getByLabelText('اسمت چیه؟'))
  await click('از فهرست اسم‌ها انتخاب کن')
  expect(list().length).toBeGreaterThan(200)
  // Picking one doesn't move the others.
  await click('مهیار')
  expect(list().length).toBeGreaterThan(200)
  await userEvent.clear(screen.getByLabelText('اسمت چیه؟'))
  await userEvent.type(screen.getByLabelText('اسمت چیه؟'), 'مکس')
  expect(screen.getByText(/توی فهرست نیست/)).toBeDefined()
  await click('ذخیره')
  expect(JSON.parse(localStorage['farsi-aac:personal']).name).toEqual({ text: 'مکس' })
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
  await click('همه رو پاک کن', 'کیبورد')
  await type('آ', 'ب', 'فاصله', 'ن')
  expect(boxes()).toEqual(['آب', 'ن'])
})

it('turns dark and light with one button in the settings, and stays that way', async () => {
  const first = render(<App />)
  await click('تنظیمات')
  const moon = () => screen.getByRole('switch', { name: 'حالت تاریک' })
  const lit = () => moon().querySelector('[data-on="true"] svg')!.classList.contains('sun') ? 'sun' : 'moon'
  expect([moon().getAttribute('aria-checked'), lit()]).toEqual(['false', 'sun'])
  // Anywhere on it does the same, also on the one that is lit.
  await userEvent.click(moon().querySelector('.sun')!)
  expect(document.documentElement.hasAttribute('data-dark')).toBe(true)
  expect([moon().getAttribute('aria-checked'), lit()]).toEqual(['true', 'moon'])
  first.unmount()
  document.documentElement.removeAttribute('data-dark')
  render(<App />)
  expect(document.documentElement.hasAttribute('data-dark')).toBe(true)
  await click('تنظیمات')
  await userEvent.click(moon())
  expect(document.documentElement.hasAttribute('data-dark')).toBe(false)
})

/** Each message in the open history: its text, and whether it was said or only written. */
const past = () => [...screen.getByRole('main', { name: 'تاریخچه' }).querySelectorAll('.say')].map((row) =>
  `${row.querySelector('bdi')!.textContent} | ${row.querySelector('small')!.textContent!.split('، ')[1]}`)

it('keeps what was said and what was only written, once each, newest first', async () => {
  fakeVoice('fa-IR')
  render(<App />)
  expect(screen.queryByRole('button', { name: 'تاریخچه' })).toBeNull()
  await press('من', 'چیکار؟', 'می‌رم')
  await click('بگو', 'همه رو پاک کن')
  await press('ما', 'چیکار؟', 'می‌رم')
  await click('همه رو پاک کن', 'کیبورد')
  await type('آ', 'ب', 'فاصله', 'ن')
  await click('همه رو پاک کن', 'بستن', 'تاریخچه')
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
  await click('یکی یکی پاک کن', 'یکی یکی پاک کن', 'کیبورد')
  await type('ن', 'و', 'ن')
  for (let i = 0; i < 3; i++) await type('پاک کردن یه حرف')
  await type('ن', 'پاک کردن یه حرف')
  await click('بستن', 'تاریخچه')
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
  await click('تاریخچه')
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
  await click('بستن', 'برگردوندن پیام')
  expect(message()).toBe('سلام')
  await click('همه رو پاک کن', 'تاریخچه', 'پاک کردن', 'کل تاریخچه رو پاک کن', 'نه، بمونه', 'کل تاریخچه رو پاک کن', 'آره، پاکش کن')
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
  await click('گویا', 'کمک', 'بگو', 'همه رو پاک کن')
  expect(localStorage['farsi-aac:history']).toBeUndefined()
  expect(screen.queryByRole('button', { name: 'تاریخچه' })).toBeNull()
})

it('still shows what was kept before the history was turned off, to delete it', async () => {
  fakeVoice('fa-IR')
  render(<App />)
  await click('کمک', 'همه رو پاک کن')
  await openSettings()
  await click('حرف زدن')
  await userEvent.click(screen.getByRole('switch', { name: 'تاریخچه رو نگه دار' }))
  await click('گویا', 'تاریخچه')
  expect(screen.getByText(/تاریخچه خاموشه/)).toBeDefined()
  await click('پاک کردن', 'کل تاریخچه رو پاک کن', 'آره، پاکش کن', 'بستن')
  expect(screen.queryByRole('button', { name: 'تاریخچه' })).toBeNull()
  expect(step()).toBe('کی؟')
})

// ---------- Settings ----------

it('switches between the settings and the board with the tabs, and keeps the history buttons on the main screen', async () => {
  render(<App />)
  await press('من')
  await click('همه رو پاک کن')
  // Both are only an icon, with their names for a screen reader.
  expect(button('تاریخچه').querySelector('.icon.history')).toBeTruthy()
  expect(button('برگردوندن پیام').querySelector('.icon.restore')).toBeTruthy()
  expect(button('برگردوندن پیام').textContent).toBe('')
  await click('تنظیمات')
  expect(screen.queryByRole('button', { name: 'تاریخچه' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'برگردوندن پیام' })).toBeNull()
  const rows = board().getAllByRole('button')
  expect(rows.map((row) => row.textContent)).toEqual(['کارت‌های من', 'دانلود آفلاین', 'پشتیبان', 'تنظیمات بیشتر', 'راهنما رو دوباره ببین', 'درباره', `به‌روزرسانی${versionLine}`])
  expect(rows.every((row) => row.querySelector('svg'))).toBe(true)
  // The two languages are beside the title.
  expect(screen.getByRole('heading', { name: 'تنظیمات' }).parentElement!.contains(screen.getByRole('radio', { name: 'English' }))).toBe(true)
  // From a part of the settings: back to the list, or straight home.
  await click('درباره', 'برگشت')
  expect(button('پشتیبان')).toBeDefined()
  await click('تنظیمات بیشتر', 'گویا', 'تنظیمات', 'گویا')
  expect(step()).toBe('کی؟')
  expect(button('برگردوندن پیام')).toBeDefined()
})

it('shows what a size and a keyboard look like, only to look at', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  await openSettings()
  const [size, keys] = [...document.querySelectorAll('.sample')] as [Element, Element]
  expect([size, keys].every((sample) => sample.hasAttribute('inert') && sample.getAttribute('aria-hidden') === 'true')).toBe(true)
  const columns = () => size.querySelectorAll('.word').length
  const before = columns()
  await userEvent.click(screen.getByRole('radio', { name: 'خیلی بزرگ' }))
  expect(columns()).toBeLessThan(before)
  expect(document.querySelector('.app')!.getAttribute('data-size')).toBe('largest')
  expect(keys.querySelector('.key')!.textContent).toBe('ض')
  await userEvent.click(screen.getByRole('radio', { name: 'الفبایی' }))
  expect(keys.querySelector('.key')!.textContent).toBe('آ')
  expect(speak).not.toHaveBeenCalled()
})

it('says who makes the app, then what it is, and then the credits in «درباره»', async () => {
  render(<App />)
  await click('تنظیمات', 'درباره')
  expect(board().getAllByRole('heading').map((each) => each.textContent)).toEqual([
    'درباره', 'سلام، من مهیارم.', 'درباره‌ی «گویا»', ...about.fa.parts.map(({ title }) => title), 'صدا و منبع‌ها',
  ])
  expect(board().getByRole('link', { name: /دنیای اوتیسم/ }).getAttribute('href')).toBe('https://www.youtube.com/@donyayeotism')
  const [mail, telegram] = [contact.email, contact.telegram].map((name) => board().getByRole('link', { name }))
  expect(mail!.getAttribute('href')).toBe(`mailto:${contact.email}`)
  expect(telegram!.getAttribute('href')).toBe(`https://t.me/${contact.telegram.replace('@', '')}`)
  expect(mail!.parentElement!.textContent).toBe(`برای ارتباط با ادمین به ایمیل ${contact.email} ایمیل بزنید یا به تلگرام ${contact.telegram} پیام بدهید.`)
  // The licenses ask for these.
  for (const name of ['Mulberry Symbols', 'OpenMoji', 'CC BY-SA 4.0', /tiny-ava/, 'CC BY 4.0', 'Mana-TTS']) expect(board().getByRole('link', { name })).toBeDefined()
})

it('links the pages of the channel beside the languages, each in a new tab', async () => {
  render(<App />)
  await click('تنظیمات')
  const links = () => within(screen.getByRole('group', { name: /دنیای اوتیسم|World of Autism/ })).getAllByRole('link')
  expect(links().map((link) => link.getAttribute('href'))).toEqual([
    'https://www.youtube.com/@donyayeotism',
    'https://www.instagram.com/donyayeotism/',
    'https://www.tiktok.com/@donyayeotism',
    'https://t.me/donyayeotism',
  ])
  for (const link of links()) expect([link.getAttribute('target'), link.getAttribute('rel')]).toEqual(['_blank', 'noopener noreferrer'])
  expect(links()[1]!.getAttribute('aria-label')).toBe('اینستاگرام، بیرون از برنامه باز می‌شه')
  await userEvent.click(screen.getByRole('radio', { name: 'English' }))
  expect(links()[1]!.getAttribute('aria-label')).toBe('Instagram, opens outside the app')
})

/** Farsi that is still in an English menu. What is marked as Farsi belongs there: words, names and the way back. */
const farsiInMenus = () => {
  const left: string[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const own = (element: Element) => element.closest('[lang]')?.getAttribute('lang') === 'fa'
  while (walker.nextNode()) if (/[\u0600-\u06ff]/.test(walker.currentNode.textContent!) && !own(walker.currentNode.parentElement!)) left.push(walker.currentNode.textContent!)
  for (const element of document.querySelectorAll('[aria-label], [placeholder], [title]')) {
    // What stands between these marks is a word of the person's own.
    const names = [element.getAttribute('aria-label'), element.getAttribute('placeholder')].join(' ').replace(/\u2068.*?\u2069/g, '')
    if (/[\u0600-\u06ff]/.test(names) && !(own(element) && element.matches('.word, .fixed, .tools button, .drawings button, .urgent-list button'))) left.push(names)
  }
  return left
}

it('changes every menu to English, but no word, and remembers it', async () => {
  const first = render(<App />)
  await click('تنظیمات')
  await userEvent.click(screen.getByRole('radio', { name: 'English' }))
  expect(document.documentElement.lang).toBe('en')
  first.unmount()
  document.documentElement.lang = 'fa'

  render(<App />)
  expect(document.documentElement.lang).toBe('en')
  expect(farsiInMenus()).toEqual([])
  await press('من', 'Category: Food and drink', 'آب', 'می‌خوام')
  const said = () => screen.getByRole('group', { name: 'Message' }).querySelector('[aria-live]')!.textContent
  expect(said()).toBe('من آب می‌خوام')
  await click('Other forms')
  expect(farsiInMenus()).toEqual([])
  await click(/^Past:/)
  await press('Phrases', 'Page 2')
  await click('Clear all')
  expect(farsiInMenus()).toEqual([])
  await click('Urgent')
  expect(farsiInMenus()).toEqual([])
  await click('Settings')
  expect(farsiInMenus()).toEqual([])
  await click('Gooya', 'Farsi keyboard')
  expect(farsiInMenus()).toEqual([])
  await press('123 ?')
  expect(farsiInMenus()).toEqual([])
  await click('Close', 'History')
  expect(farsiInMenus()).toEqual([])
  await press('Delete…', 'Delete the whole history')
  expect(farsiInMenus()).toEqual([])
  await click('Close', 'Settings', 'About')
  expect(farsiInMenus()).toEqual([])
  await click('Back', 'More settings')
  for (const part of ['Look', 'Speech']) {
    await click(part)
    expect(farsiInMenus()).toEqual([])
  }
  await click('Back', 'My cards', 'Add my name')
  expect(farsiInMenus()).toEqual([])
  await click('Cancel', 'Make a new card')
  for (const part of ['Phrases', 'Another section', 'Picture', 'Sound', 'Text']) {
    await click(part)
    expect(farsiInMenus()).toEqual([])
  }
  await userEvent.type(screen.getByLabelText('What should the card show?'), 'سوشی')
  await click('Save', 'My cards', 'Save')
  expect(farsiInMenus()).toEqual([])
  await click('Gooya', 'Settings')
  await userEvent.click(screen.getByRole('radio', { name: 'فارسی' }))
  expect(button('پشتیبان')).toBeDefined()
})

// ---------- The text box and the keys of a computer ----------

const box = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'نوشتن پیام' })

it('writes in the message behind the words that are there, and a word card closes the keyboard', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  expect(box().placeholder).toBe('یه کلمه بزن یا بنویس')
  await press('من')
  await userEvent.click(document.querySelector('.message .box')!)
  expect(document.activeElement).toBe(box())
  await userEvent.keyboard(' سوشی ')
  expect(speak.mock.lastCall![0].text).toBe('سوشی')
  await userEvent.keyboard('تا')
  expect(box().value).toBe('سوشی تا')
  expect(boxes()).toEqual(['من'])
  await press('چیکار؟')
  expect(document.activeElement).not.toBe(box())
  expect(boxes()).toEqual(['من', 'سوشی', 'تا'])
  // Going back into the box goes on with the same text.
  await userEvent.click(box())
  expect(box().value).toBe('سوشی تا')
  await press('می‌خوام')
  expect(document.activeElement).not.toBe(box())
  expect(message()).toBe('من سوشی تا می‌خوام')
  await userEvent.click(box())
  expect(box().value).toBe('')
  await userEvent.keyboard('ن{Enter}')
  expect(document.activeElement).not.toBe(box())
  expect(message()).toBe('من سوشی تا می‌خوام ن')
})

it('opens its own keyboard from the corner of the message box, always, and closing it leads back', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  const own = () => screen.queryByRole('group', { name: 'صفحه‌کلید فارسی' })
  const keys = () => button('کیبورد')
  // It is not in the text box, or a press on it would open the phone's keyboard.
  expect(keys().closest('.message')).toBeNull()
  expect(keys().getAttribute('aria-expanded')).toBe('false')
  await press('چی؟ / کجا؟', 'دسته خوراکی‌ها')
  await userEvent.click(box())
  await click('کیبورد')
  expect(own()).not.toBeNull()
  expect(document.activeElement).not.toBe(box())
  expect(keys().getAttribute('aria-expanded')).toBe('true')
  await click('کیبورد')
  expect(own()).toBeNull()
  expect(button('آب')).toBeDefined()
  // From the history it leads back there, by its own close and by Escape too.
  await click('کمک', 'همه رو پاک کن', 'تاریخچه', 'کیبورد', 'بستن')
  expect(screen.getByRole('heading', { name: 'تاریخچه' })).toBeDefined()
  await click('کیبورد')
  await userEvent.keyboard('{Escape}')
  expect(screen.getByRole('heading', { name: 'تاریخچه' })).toBeDefined()
  // While the message is said, it is there too.
  await click('بستن')
  await press('چی؟ / کجا؟', 'دسته خوراکی‌ها', 'آب')
  speak.mockImplementation(() => {})
  await click('بگو')
  expect(button('توقف')).toBeDefined()
  expect(keys()).toBeDefined()
})

it('has one keyboard open at a time', async () => {
  render(<App />)
  await click('کیبورد')
  await type('آ', 'ب')
  await userEvent.click(box())
  expect(screen.queryByRole('group', { name: 'صفحه‌کلید فارسی' })).toBeNull()
  await userEvent.keyboard('ی')
  expect(message()).toBe('')
  await press('کی؟')
  expect(message()).toBe('آبی')
})

it('deletes a word with Backspace or Delete, and a letter while typing', async () => {
  render(<App />)
  await press('من', 'دسته خوراکی‌ها', 'آب', 'می‌خوام')
  await userEvent.keyboard('{Backspace}')
  expect(message()).toBe('من آب')
  await userEvent.keyboard('{Delete}')
  expect(message()).toBe('من')
  // Held down, it doesn't take more.
  fireEvent.keyDown(document.body, { key: 'Backspace', repeat: true })
  expect(message()).toBe('من')
  await userEvent.click(box())
  await userEvent.keyboard('نون{Backspace}{Delete}')
  expect(box().value).toBe('ن')
  await userEvent.keyboard('{Backspace}')
  fireEvent.keyDown(box(), { key: 'Backspace', repeat: true })
  expect(boxes()).toEqual(['من'])
  await userEvent.keyboard('{Backspace}')
  expect(boxes()).toEqual([])
})

it('deletes letters and then words while its own keyboard is open', async () => {
  render(<App />)
  await press('من')
  await click('کیبورد')
  await type('ن', 'و')
  await userEvent.keyboard('{Backspace}')
  expect(boxes()).toEqual(['من', 'ن'])
  await userEvent.keyboard('{Backspace}')
  expect(boxes()).toEqual(['من'])
  await userEvent.keyboard('{Backspace}')
  expect(boxes()).toEqual([])
})

it('closes what is open with Escape, then clears the message, which can come back', async () => {
  render(<App />)
  await press('من')
  await openSettings()
  await userEvent.keyboard('{Escape}')
  expect(step()).toBe('چی؟ / کجا؟')
  fireEvent.keyDown(document.body, { key: 'Escape', repeat: true })
  expect(message()).toBe('من')
  await userEvent.keyboard('{Escape}')
  expect(message()).toBe('')
  await click('برگردوندن پیام')
  expect(message()).toBe('من')
})

it('leaves the keys to the other text boxes', async () => {
  render(<App />)
  await press('من')
  await click('تنظیمات', 'کارت‌های من', 'اسم من رو بنویس')
  await userEvent.type(screen.getByLabelText('اسمت چیه؟'), 'مکس{Backspace}')
  expect(screen.getByLabelText<HTMLInputElement>('اسمت چیه؟').value).toBe('مک')
  fireEvent.keyDown(screen.getByLabelText('اسمت چیه؟'), { key: 'Escape' })
  await click('لغو', 'گویا')
  expect(message()).toBe('من')
})

// ---------- The wheel ----------

const space = { key: ' ', code: 'Space' }
const wheel = () => screen.queryByRole('group', { name: 'شکل فعل' })
/** Holds Space long enough, does something, and lets go. */
async function holdSpace(during: () => void = () => {}, time = 300) {
  vi.useFakeTimers()
  const on = document.activeElement ?? document.body
  fireEvent.keyDown(on, space)
  act(() => void vi.advanceTimersByTime(time))
  fireEvent.keyDown(document.activeElement ?? on, { ...space, repeat: true })
  during()
  fireEvent.keyUp(document.activeElement ?? on, space)
  vi.useRealTimers()
}

/** Moves the mouse to a place in the wheel, which is 500 wide. */
const point = (x: number, y: number) => {
  vi.spyOn(wheel()!, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 500, height: 500 } as DOMRect)
  const screenArea = wheel()!.parentElement!
  // The first one is only where the mouse already was.
  fireEvent(screenArea, new MouseEvent('pointermove', { bubbles: true, clientX: 250, clientY: 250 }))
  fireEvent(screenArea, new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y }))
}

it('opens the verb forms in a wheel while Space is held', async () => {
  const speak = fakeVoice('fa-IR')
  render(<App />)
  await press('من')
  await holdSpace(() => expect(wheel()).toBeNull())
  await press('چیکار؟', 'می‌رم')
  ;(document.activeElement as HTMLElement).blur()
  // Too short.
  await holdSpace(() => expect(wheel()).toBeNull(), 100)
  // Letting go in the middle changes nothing.
  await holdSpace(() => {
    expect([...wheel()!.querySelectorAll('[data-id]')].map((choice) => choice.textContent)).toEqual(
      ['منفی', 'گذشته', 'بعد از می‌خوام', 'به کسی بگو', 'من', 'تو', 'اون', 'ما', 'شما', 'اونا', 'می‌رم'])
    expect([...wheel()!.querySelectorAll('span.on')].map((choice) => choice.textContent)).toEqual(['من'])
  })
  expect(wheel()).toBeNull()
  expect(message()).toBe('من می‌رم')

  await holdSpace(() => point(250, 140))
  expect(message()).toBe('من نمی‌رم')
  expect(speak.mock.lastCall![0].text).toBe('نمی‌رم')
  await holdSpace(() => point(150, 80))
  expect(message()).toBe('من نمی‌ریم')
  await holdSpace(() => {
    point(250, 140)
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(wheel()).toBeNull()
  })
  expect(message()).toBe('من نمی‌ریم')
  // The key goes up in another window.
  await holdSpace(() => {
    point(250, 140)
    fireEvent(window, new Event('blur'))
    expect(wheel()).toBeNull()
  })
  expect(message()).toBe('من نمی‌ریم')
})

it('has the normal form in the wheel and under «شکل‌های دیگه», in place of nothing else', async () => {
  render(<App />)
  await press('من', 'چیکار؟', 'می‌خوام', 'می‌رم')
  expect(message()).toBe('من می‌خوام برم')
  ;(document.activeElement as HTMLElement).blur()
  await holdSpace(() => {
    expect([...wheel()!.querySelectorAll('[data-id]')].map((choice) => choice.textContent).slice(0, 4)).toEqual(['منفی', 'گذشته', 'معمولی', 'به کسی بگو'])
    point(140, 250)
  })
  expect(message()).toBe('من می‌خوام می‌رم')
  await click('شکل‌های دیگه', 'گذشته: رفتم')
  await click('شکل‌های دیگه', 'معمولی: می‌رم')
  expect(message()).toBe('من می‌خوام می‌رم')
})

it('says two things in a row, both with the normal verb', async () => {
  render(<App />)
  await press('من', 'چی؟ / کجا؟')
  await press('دسته خوراکی‌ها', 'آب', 'می‌خوام')
  await press('کی؟', 'من', 'دسته خوراکی‌ها', 'آب', 'می‌خوام')
  expect(message()).toBe('من آب می‌خوام من آب می‌خوام')
})

it('leaves out people when the verb is the same for everyone, and stays closed while typing', async () => {
  localStorage.setItem('farsi-aac:message', JSON.stringify({ tokens: [{ kind: 'verb', id: 'home-verb-must', verb: 'must', form: 'present', negative: false, person: 'I', startForm: 'present', startPerson: 'I' }], cleared: [] }))
  render(<App />)
  expect(message()).toBe('باید')
  await holdSpace(() => expect(wheel()!.querySelectorAll('[data-id]').length).toBeLessThan(6))
  await userEvent.click(box())
  await holdSpace(() => expect(wheel()).toBeNull())
  await click('کیبورد')
  await holdSpace(() => expect(wheel()).toBeNull())
})

it('explains offline use in both languages, and has its button in the settings', async () => {
  render(<App />)
  await click('تنظیمات', 'دانلود آفلاین')
  expect(board().getByRole('heading', { name: 'روی آیفون' })).toBeTruthy()
  expect(board().getAllByRole('listitem')).toHaveLength(4)
  await click('برگشت')
  await userEvent.click(screen.getByRole('radio', { name: 'English' }))
  await click('Offline download')
  expect(board().getByRole('heading', { name: 'On an iPhone' })).toBeTruthy()
  await click('Gooya')
  expect(screen.getByRole('navigation', { name: 'Steps' })).toBeTruthy()
})

it('shows the version on the update button, and says so in a browser that needs no updates', async () => {
  render(<App />)
  await click('تنظیمات')
  expect(button(/به‌روزرسانی/).textContent).toContain(versionLine)
  await click(/به‌روزرسانی/)
  expect(await screen.findByText('این مرورگر همیشه تازه‌ترین نسخه رو باز می‌کنه')).toBeTruthy()
})
