import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { answers } from './data/answers'
import { findItem, pictureFor } from './data/board'
import { categories } from './data/categories'
import { feelings, groups, inGroup, suggest, noAnswers } from './data/feelings'
import { spots } from './lib/bubbleMap'
import { getHistory, pastFeelings, reloadHistory, saidText } from './lib/history'
import { getPersonal, reloadPersonal } from './lib/personal'
import { onBoard } from './test-board'

vi.mock('./data/voice.json', () => ({ default: {} }))
const speak = vi.fn()
beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('farsi-aac:welcomed', 'true')
  reloadPersonal()
  reloadHistory()
  pastFeelings.reload()
  speak.mockReset()
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text } })
  vi.stubGlobal('speechSynthesis', { getVoices: () => [{ lang: 'fa-IR', name: 'Test voice' }], cancel: vi.fn(), speak })
})
afterEach(() => vi.unstubAllGlobals())

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = async (...names: (string | RegExp)[]) => {
  for (const name of names) await userEvent.click(button(name))
}
const title = () => screen.getAllByRole('heading')[0]!.textContent
const kept = () => pastFeelings.get().map(({ tokens }) => saidText(tokens))
const said = () => speak.mock.lastCall?.[0].text
const message = () => screen.getByRole('group', { name: 'پیام' }).querySelector('[aria-live]')!.textContent

it('goes from a group to a word, then energy and body, and says and keeps it all', async () => {
  render(<App />)
  await click('حس من')
  expect(title()).toBe('الان حست چیه؟')
  await click('حس بد، انرژی زیاد')
  expect(title()).toBe('کدوم حس؟')
  // Nothing is chosen for the person.
  expect(screen.queryByRole('button', { name: 'بعدی' })).toBeNull()
  await click('مضطرب')
  expect(said()).toBe('مضطرب')
  await click('بعدی')
  expect(title()).toBe('چقدر انرژی داری؟')
  await click('انرژیم زیاده')
  expect(title()).toBe('بدنت چطوره؟')
  await click('قلبم تند می‌زنه', 'بعدی')
  expect(title()).toBe('این به حست می‌خوره؟')
  await click('بگو')
  expect(said()).toBe('من مضطرب هستم انرژیم زیاده قلبم تند می‌زنه')
  expect(kept()).toEqual(['من مضطرب هستم انرژیم زیاده قلبم تند می‌زنه'])
  // It is more private than a message, so it isn't in the other history.
  expect(getHistory()).toEqual([])
  // Going back to change an answer is still the same feeling.
  await click('برگشت', 'دلم یه جوریه', 'بعدی')
  expect(kept()).toEqual(['من مضطرب هستم انرژیم زیاده قلبم تند می‌زنه دلم یه جوریه'])
  await click('بذار توی پیام')
  expect(message()).toBe('من مضطرب هستم انرژیم زیاده قلبم تند می‌زنه دلم یه جوریه')
})

it('keeps nothing of someone who only looks around, or has turned the history off', async () => {
  localStorage.setItem('farsi-aac:settings', JSON.stringify({ history: false }))
  render(<App />)
  await click('حس من', 'حس خوب، انرژی کم', 'آروم', 'بعدی', 'رد کن')
  expect(title()).toBe('این به حست می‌خوره؟')
  expect(kept()).toEqual([])
  await click('حس من', 'تاریخچه')
  expect(screen.getByText(/تاریخچه خاموشه/)).toBeDefined()
})

it('suggests words to someone who doesn’t know, and not knowing is an answer too', async () => {
  render(<App />)
  await click('حس من', 'نمی‌دونم', 'انرژیم کمه', 'بدنم سنگینه', 'بعدی')
  expect(title()).toBe('شاید یکی از اینا باشه')
  await click('نمی‌دونم')
  expect(screen.getByText('نمی‌دونم چه حسی دارم')).toBeDefined()
  expect(kept()).toEqual(['نمی‌دونم چه حسی دارم انرژیم کمه بدنم سنگینه'])
  expect(suggest({ ...noAnswers, energy: 'low', signs: ['heavy'] })).toHaveLength(6)
})

it('shows the feelings from before, says one again, and deletes one or all', async () => {
  render(<App />)
  for (const name of ['آروم', 'راضی']) await click('حس من', 'حس من', 'حس خوب، انرژی کم', name, 'بعدی', 'رد کن')
  await click('حس من', 'تاریخچه')
  const rows = () => [...document.querySelectorAll('.past-feeling bdi')].map((each) => each.textContent)
  expect(rows()).toEqual(['من راضی هستم', 'من آروم هستم'])
  await click('بگو: من آروم هستم')
  expect(said()).toBe('من آروم هستم')
  expect(kept()).toHaveLength(2)
  await click('پاک کردن', 'حذف: من راضی هستم')
  expect(rows()).toEqual(['من آروم هستم'])
  await click('همه‌ی حس‌ها رو پاک کن', 'نه، بمونه')
  expect(rows()).toHaveLength(1)
  await click('همه‌ی حس‌ها رو پاک کن', 'آره، پاکش کن')
  expect(localStorage['farsi-aac:feelings']).toBe('[]')
  expect(screen.getByText(/هنوز چیزی اینجا نیست/)).toBeDefined()
})

it('has a picture, a meaning and a bubble for every feeling, and a clip for every answer', () => {
  for (const { id, when, group } of feelings.filter(({ id }) => id.startsWith('feelings-'))) {
    expect(findItem(id), id).toBeDefined()
    expect(pictureFor(id), id).toBeDefined()
    expect(when.fa && when.en, id).toBeTruthy()
    expect(spots.filter(({ item }) => item.id === id).map((each) => each.group.id), id).toEqual([group])
  }
  for (const { id } of groups) expect(inGroup(id).length).toBeGreaterThan(5)
  expect(new Set(answers.map(({ clip }) => clip)).size).toBe(9)
})

// ---------- «جمله‌ها» ----------

const phrases = () => [...document.querySelectorAll('.pages .word')].map((each) => each.textContent)

it('shows only the phrases of a filter, and all of them again after leaving the step', async () => {
  render(<App />)
  await userEvent.click(onBoard('جمله‌ها'))
  const all = phrases().length
  await click('فیلتر جمله‌ها. الان: همه‌ی جمله‌ها', 'دسته نیاز به استراحت')
  expect(phrases()).toEqual(['به استراحت نیاز دارم', 'یه لحظه', 'برای جواب دادن وقت بیشتری لازم دارم', 'نمی‌خوام درباره‌ش حرف بزنم', 'می‌خوام از اینجا برم'])
  await click('یه لحظه')
  expect(phrases()).toHaveLength(5)
  await userEvent.click(onBoard('کی؟'))
  await userEvent.click(onBoard('جمله‌ها'))
  expect(phrases()).toHaveLength(all)
  await click('فیلتر جمله‌ها. الان: همه‌ی جمله‌ها', 'دسته بدنم', 'فیلتر جمله‌ها. الان: بدنم', 'همه‌ی جمله‌ها')
  expect(phrases()).toHaveLength(all)
})

it('asks for the group of a new sentence, which is in its filter, in «جمله‌های من» and in all the phrases', async () => {
  render(<App />)
  await userEvent.click(onBoard('جمله‌ها'))
  await click('جمله‌ی تازه بساز', 'ذخیره')
  expect(screen.getByRole('alert').textContent).toContain('اول گروهش')
  await click('بدنم')
  await userEvent.type(screen.getByLabelText('جمله‌ت چی باشه؟'), 'سرم گیج می‌ره')
  await click('ذخیره')
  expect(getPersonal().buttons).toMatchObject([{ page: 'phrases', group: 'body', label: 'سرم گیج می‌ره' }])
  expect(phrases().at(-1)).toBe('سرم گیج می‌ره')
  for (const [now, next, there] of [['همه‌ی جمله‌ها', 'بدنم', true], ['بدنم', 'گپ زدن', false], ['گپ زدن', 'جمله‌های من', true]] as const) {
    await click(`فیلتر جمله‌ها. الان: ${now}`, `دسته ${next}`)
    expect(phrases().includes('سرم گیج می‌ره'), next).toBe(there)
  }
  // Somewhere else, a card forgets its group.
  await click('تنظیمات', 'کارت‌های من', 'تغییر سرم گیج می‌ره', 'بخش', 'یه بخش دیگه', 'چیزها', 'ذخیره')
  expect(getPersonal().buttons[0]).toMatchObject({ page: 'things' })
  expect(getPersonal().buttons[0]!.group).toBeUndefined()
})

it('keeps a sentence without a group, like one from before there were groups, in «جمله‌های من»', async () => {
  localStorage.setItem('farsi-aac:personal', JSON.stringify({ version: 1, buttons: [{ kind: 'own', id: 'own-old', page: 'phrases', place: { row: 6, column_from_right: 6 }, label: 'جمله‌ی قدیمی' }] }))
  reloadPersonal()
  render(<App />)
  await userEvent.click(onBoard('جمله‌ها'))
  await click('فیلتر جمله‌ها. الان: همه‌ی جمله‌ها', 'دسته جمله‌های من')
  expect(phrases()).toEqual(['جمله‌ی قدیمی'])
  await click('تنظیمات', 'کارت‌های من', 'تغییر جمله‌ی قدیمی', 'بخش')
  expect(button('فقط جمله‌های من').getAttribute('aria-pressed')).toBe('true')
})

it('has a plus beside the wide button of every step', async () => {
  render(<App />)
  for (const [step, wide] of [['کی؟', 'آدم‌های دیگه'], ['چی؟ / کجا؟', 'کارت‌های من'], ['چیکار؟', 'کارهای دیگه']] as const) {
    await userEvent.click(onBoard(step))
    const row = onBoard(wide).parentElement!
    await userEvent.click(within(row).getByRole('button', { name: 'کارت تازه بساز' }))
    const sections = within(screen.getByRole('group', { name: 'توی کدوم بخش بره؟' })).getAllByRole('button')
    expect(sections.map((each) => each.textContent)).toEqual(categories.filter(({ pages }) => pages.length > 0).map(({ label }) => label))
    expect(sections.some((each) => each.getAttribute('aria-pressed') === 'true')).toBe(false)
    await click('لغو')
  }
  await act(async () => {})
})
