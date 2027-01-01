import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { placeBeside, roomBeside } from './components/HoldMenu'
import { findItem, items, voiceData } from './data/board'
import { allClips } from './lib/clips'
import { newToken, type VerbToken } from './lib/grammar'
import { hasOtherForms, otherAddress } from './lib/otherForms'
import { clipSteps } from './lib/speech'
import { verbChoices } from './lib/verbChoices'
import { calmTime, holdTimes } from './lib/useHold'
import { onBoard } from './test-board'

vi.mock('./data/voice.json', () => ({ default: {} }))
beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const holdTime = holdTimes.normal

const save = (settings: object) => localStorage.setItem('farsi-aac:settings', JSON.stringify(settings))
const wait = (time: number) => act(() => void vi.advanceTimersByTime(time))
const card = onBoard
const press = (...names: string[]) => names.forEach((name) => fireEvent.click(card(name)))
const message = () => screen.getByRole('group', { name: 'پیام' }).querySelector('[aria-live]')!.textContent
const box = (word: string) => [...document.querySelectorAll('.box')].find((each) => each.textContent === word)!
const menu = () => screen.queryByRole('dialog')
const inMenu = (name: string) => within(menu()!).getByRole('button', { name })
/** The browser of a phone or a tablet. */
const touchScreen = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('coarse'), addEventListener: vi.fn(), removeEventListener: vi.fn() }))
const finger = { isPrimary: true, pointerType: 'touch', clientX: 100, clientY: 100 }

/** A phone sends the click only when the finger leaves, and some send none after a long touch. */
function touch(element: Element, time: number, { click = true } = {}) {
  fireEvent.pointerDown(element, finger)
  wait(time)
  fireEvent.pointerUp(element, finger)
  if (click) fireEvent.click(element)
}
function hold(element: Element) {
  touch(element, holdTime)
  wait(calmTime)
}

it('opens the forms of a verb on its card, and adds the one that is pressed', () => {
  render(<App />)
  press('تو', 'چیکار؟')
  hold(card('می‌رم'))
  // With the person of the sentence, like a normal press. Letting go chose nothing.
  expect(message()).toBe('تو')
  expect(within(menu()!).getAllByRole('button').map((each) => each.getAttribute('aria-label') ?? each.textContent)).toEqual([
    'می‌ری', 'بستن', 'منفی: نمی‌ری', 'گذشته: رفتی', 'بعد از می‌خوام: بری', 'به کسی بگو: برو', 'برای کی',
  ])
  fireEvent.click(inMenu('گذشته: رفتی'))
  expect(menu()).toBeNull()
  expect(message()).toBe('تو رفتی')
})

it('has the other people behind one more button', () => {
  render(<App />)
  press('چیکار؟')
  hold(card('می‌رم'))
  fireEvent.click(inMenu('برای کی'))
  expect(within(menu()!).queryByRole('button', { name: /گذشته/ })).toBeNull()
  fireEvent.click(inMenu('شکل فعل'))
  expect(inMenu('گذشته: رفتم')).toBeDefined()
  fireEvent.click(inMenu('برای کی'))
  fireEvent.click(inMenu('اونا: می‌رن'))
  expect(message()).toBe('می‌رن')
})

it('keeps the word itself in the menu, for someone who was slow to let go', () => {
  render(<App />)
  press('چیکار؟')
  hold(card('می‌خوام'))
  fireEvent.click(inMenu('می‌خوام'))
  expect(message()).toBe('می‌خوام')
  // After «می‌خوام» the card adds «برم», and pressing that form does too.
  hold(card('می‌رم'))
  fireEvent.click(inMenu('بعد از می‌خوام: برم'))
  expect(message()).toBe('می‌خوام برم')
})

it('always has a way back to the normal form', () => {
  localStorage.setItem('farsi-aac:message', JSON.stringify({ tokens: [{ kind: 'verb', id: 'home-verb-want', verb: 'want', form: 'that_form', negative: false, person: 'I', startForm: 'that_form', startPerson: 'I' }], cleared: [] }))
  render(<App />)
  expect(message()).toBe('بخوام')
  hold(box('بخوام'))
  fireEvent.click(inMenu('معمولی: می‌خوام'))
  expect(message()).toBe('می‌خوام')
  // Already normal, so there is nothing to go back to.
  hold(box('می‌خوام'))
  expect(within(menu()!).queryByRole('button', { name: /معمولی/ })).toBeNull()
  fireEvent.click(inMenu('منفی: نمی‌خوام'))
  hold(box('نمی‌خوام'))
  fireEvent.click(inMenu('معمولی: می‌خوام'))
  expect(message()).toBe('می‌خوام')
  // On a card too, where a normal press adds «برم».
  press('چیکار؟')
  hold(card('می‌رم'))
  fireEvent.click(inMenu('معمولی: می‌رم'))
  expect(message()).toBe('می‌خوام می‌رم')
})

it('changes any verb of the message, not only the last one', () => {
  render(<App />)
  press('چیکار؟', 'می‌خوام', 'می‌رم')
  hold(box('می‌خوام'))
  // The phone's keyboard stays closed.
  expect(document.activeElement).not.toBe(screen.getByRole('textbox'))
  fireEvent.click(inMenu('منفی: نمی‌خوام'))
  expect(message()).toBe('نمی‌خوام برم')
  hold(box('برم'))
  fireEvent.click(inMenu('برای کی'))
  fireEvent.click(inMenu('ما: بریم'))
  expect(message()).toBe('نمی‌خوام بریم')
})

it('offers «شما» where a word has it', () => {
  save({ polite: false })
  render(<App />)
  press('جمله‌ها', 'صفحه ۲')
  hold(card('منو لمس نکن'))
  fireEvent.click(inMenu('شما: منو لمس نکنین'))
  expect(message()).toBe('منو لمس نکنین')
  hold(box('منو لمس نکنین'))
  fireEvent.click(inMenu('تو: منو لمس نکن'))
  expect(message()).toBe('منو لمس نکن')
})

it('leaves every shorter press, swipe, pinch and mouse as it was', () => {
  render(<App />)
  press('چیکار؟')
  touch(card('می‌رم'), holdTime - 50)
  expect(message()).toBe('می‌رم')
  wait(5000)
  expect(menu()).toBeNull()

  const go = card('می‌رم')
  fireEvent.pointerDown(go, finger)
  fireEvent.pointerMove(go, { ...finger, clientY: 130 })
  wait(5000)
  expect(menu()).toBeNull()
  fireEvent.pointerUp(go, finger)
  // A hand that shakes a little still holds.
  fireEvent.pointerDown(go, finger)
  fireEvent.pointerMove(go, { ...finger, clientY: 108 })
  // The browser takes the touch to scroll.
  fireEvent.pointerCancel(go, finger)
  wait(5000)
  expect(menu()).toBeNull()

  fireEvent.pointerDown(go, finger)
  fireEvent.pointerDown(go, { ...finger, isPrimary: false })
  wait(5000)
  expect(menu()).toBeNull()
  fireEvent.pointerUp(go, finger)
  fireEvent.pointerDown(go, { ...finger, pointerType: 'mouse' })
  wait(5000)
  expect(menu()).toBeNull()
})

it('does nothing special for a word without other forms', () => {
  render(<App />)
  hold(card('من'))
  expect(menu()).toBeNull()
  expect(message()).toBe('من')
})

it('ignores a second press right after letting go', () => {
  render(<App />)
  press('چیکار؟')
  touch(card('می‌رم'), holdTime + 500)
  fireEvent.click(inMenu('گذشته: رفتم'))
  expect(menu()).not.toBeNull()
  expect(message()).toBe('')
  wait(calmTime)
  fireEvent.click(inMenu('گذشته: رفتم'))
  expect(message()).toBe('رفتم')
})

it('closes with «بستن», Escape or a press beside it, and changes nothing', () => {
  render(<App />)
  press('چیکار؟')
  hold(card('می‌رم'))
  fireEvent.click(inMenu('بستن'))
  expect(menu()).toBeNull()
  hold(card('می‌رم'))
  fireEvent.keyDown(document.body, { key: 'Escape' })
  expect(menu()).toBeNull()
  hold(card('می‌رم'))
  press('می‌خوام')
  expect(menu()).toBeNull()
  expect(message()).toBe('')
  // What is always there does its work at once.
  hold(card('می‌رم'))
  fireEvent.click(screen.getByRole('button', { name: 'کمک' }))
  expect(menu()).toBeNull()
  expect(message()).toBe('کمک')
})

it('keeps the menu of the phone and the scrolling away while it is held', () => {
  render(<App />)
  press('چیکار؟')
  const go = card('می‌رم')
  expect(fireEvent.contextMenu(go)).toBe(true)
  fireEvent.pointerDown(go, finger)
  expect(fireEvent.contextMenu(go)).toBe(false)
  expect(fireEvent.touchMove(go)).toBe(true)
  wait(holdTime)
  expect(fireEvent.touchMove(go)).toBe(false)
  fireEvent.pointerUp(go, finger)
  wait(calmTime)
  expect(fireEvent.touchMove(go)).toBe(true)
})

it('can be turned off', () => {
  save({ hold: 'off' })
  render(<App />)
  press('چیکار؟')
  hold(card('می‌رم'))
  expect(menu()).toBeNull()
  expect(message()).toBe('می‌رم')
})

it('opens the forms with a tap instead, when that is chosen, and a second tap chooses', () => {
  touchScreen()
  save({ opensForms: 'tap' })
  render(<App />)
  // A word without other forms takes one press, like always.
  press('تو', 'چیکار؟')
  expect(message()).toBe('تو')
  touch(card('می‌رم'), 60)
  expect(message()).toBe('تو')
  expect(within(menu()!).getAllByRole('button').slice(0, 3).map((each) => each.textContent)).toEqual(['می‌ری', 'بستن', 'نمی‌ریمنفی'])
  // The second press of a trembling finger neither chooses nor closes, wherever it lands.
  wait(100)
  touch(inMenu('گذشته: رفتی'), 60)
  touch(card('می‌خوام'), 60)
  expect(menu()).not.toBeNull()
  expect(message()).toBe('تو')
  wait(calmTime)
  touch(inMenu('می‌ری'), 60)
  expect(menu()).toBeNull()
  expect(message()).toBe('تو می‌ری')
  // A finger that is slow to leave gets the same menu, and only once.
  touch(card('می‌خوام'), 2000)
  wait(calmTime)
  fireEvent.click(inMenu('بستن'))
  expect(menu()).toBeNull()
  touch(card('می‌خوام'), 2000, { click: false })
  wait(calmTime)
  fireEvent.click(inMenu('منفی: نمی‌خوام'))
  expect(message()).toBe('تو می‌ری نمی‌خوام')
})

it('says a sentence with a version for «شما» on the first tap, and opens that version on hold', () => {
  touchScreen()
  save({ opensForms: 'tap' })
  render(<App />)
  press('جمله‌ها', 'صفحه ۲')
  touch(card('منو لمس نکن'), 60)
  expect(menu()).toBeNull()
  expect(message()).toBe('منو لمس نکن')
  fireEvent.click(screen.getByRole('button', { name: 'همه رو پاک کن' }))
  press('جمله‌ها', 'صفحه ۲')
  hold(card('منو لمس نکن'))
  fireEvent.click(inMenu('شما: منو لمس نکنین'))
  expect(message()).toBe('منو لمس نکنین')
  // In the message it has been said already, so a tap there opens the forms, like on a verb.
  touch(box('منو لمس نکنین'), 60)
  wait(calmTime)
  fireEvent.click(inMenu('تو: منو لمس نکن'))
  expect(message()).toBe('منو لمس نکن')
})

it('opens a verb of the message with a tap too, and writes anywhere else in the box', () => {
  touchScreen()
  save({ opensForms: 'tap', hold: 'off' })
  render(<App />)
  press('من', 'چیکار؟', 'می‌خوام')
  wait(calmTime)
  fireEvent.click(inMenu('می‌خوام'))
  touch(box('می‌خوام'), 60)
  expect(document.activeElement).not.toBe(screen.getByRole('textbox'))
  wait(calmTime)
  fireEvent.click(inMenu('گذشته: می‌خواستم'))
  expect(message()).toBe('من می‌خواستم')
  touch(box('من'), 60)
  expect(menu()).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('textbox'))
})

it('leaves «کمک», «فوری» and swipes alone when a tap opens the forms', () => {
  touchScreen()
  save({ opensForms: 'tap' })
  render(<App />)
  press('چیکار؟')
  const go = card('می‌رم')
  fireEvent.pointerDown(go, finger)
  fireEvent.pointerMove(go, { ...finger, clientY: 160 })
  fireEvent.pointerCancel(go, finger)
  wait(5000)
  expect(menu()).toBeNull()
  touch(go, 60)
  // Even right away: it may be needed now.
  fireEvent.click(screen.getByRole('button', { name: 'کمک' }))
  expect(menu()).toBeNull()
  expect(message()).toBe('کمک')
  fireEvent.click(screen.getByRole('button', { name: 'فوری' }))
  fireEvent.click(document.querySelector('.urgent-list button')!)
  expect(menu()).toBeNull()
  expect(message()).not.toBe('کمک')
})

it('opens with a mouse and with keys where a tap does, and the arrows go into the menu', () => {
  touchScreen()
  save({ opensForms: 'tap' })
  render(<App />)
  press('چیکار؟')
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList)
  // Enter on a button is a click without a pointer.
  card('می‌رم').focus()
  fireEvent.click(card('می‌رم'))
  expect(menu()).not.toBeNull()
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
  expect(document.activeElement).toBe(inMenu('می‌رم'))
  wait(calmTime)
  fireEvent.click(document.activeElement!)
  expect(message()).toBe('می‌رم')
  expect(document.activeElement).toBe(card('می‌رم'))
  vi.restoreAllMocks()
})

it('adds with one press where there is only a mouse, whatever a backup from a phone says', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  save({ opensForms: 'tap' })
  render(<App />)
  press('چیکار؟', 'می‌رم')
  expect(menu()).toBeNull()
  expect(message()).toBe('می‌رم')
})

it('finds a place beside the word, inside the screen', () => {
  const room = { top: 8, bottom: 496, left: 8, right: 312 }
  const menu = { width: 304, height: 326 }
  const at = (top: number, left: number) => ({ top, bottom: top + 60, left, right: left + 90 })
  // Under a word of the message, and above a card further down.
  expect(placeBeside(at(8, 200), menu, room)).toEqual({ top: 76, left: 8 })
  expect(placeBeside(at(400, 8), menu, room)).toEqual({ top: 66, left: 8 })
  // In the middle there is no room on either side.
  expect(placeBeside(at(200, 100), menu, room).top).toBe(170)
  expect(placeBeside(at(260, 100), menu, room).top).toBe(8)
  // Centered on the word, but never past an edge.
  const small = { width: 100, height: 50 }
  expect(placeBeside(at(8, 100), small, room).left).toBe(95)
  expect(placeBeside(at(8, 230), small, room).left).toBe(212)
  expect(placeBeside(at(8, 0), small, room).left).toBe(8)
})

it('has a speed for every hand, with a card to try it on', () => {
  touchScreen()
  render(<App />)
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  const go = () => card('می‌رم')
  for (const name of ['تنظیمات', 'تنظیمات بیشتر', 'حرف زدن']) click(name)
  const speeds = { 'تند': holdTimes.fast, 'معمولی': holdTimes.normal, 'آروم': holdTimes.slow, 'خیلی آروم': holdTimes.slowest }
  for (const [name, time] of Object.entries(speeds)) {
    fireEvent.click(screen.getByRole('radio', { name }))
    touch(go(), time - 50)
    expect(menu(), name).toBeNull()
    touch(go(), time)
    expect(menu(), name).not.toBeNull()
    wait(calmTime)
    fireEvent.click(inMenu('گذشته: رفتم'))
    expect(menu()).toBeNull()
  }
  // Only practice, and it stays in the settings.
  fireEvent.click(screen.getByRole('radio', { name: 'خاموش' }))
  expect(within(screen.getByRole('main')).queryByRole('button', { name: 'می‌رم' })).toBeNull()
  expect(JSON.parse(localStorage.getItem('farsi-aac:settings')!).hold).toBe('off')
  click('گویا')
  expect(message()).toBe('')
})

it('lets the person choose between holding and tapping, and shows the speed only for holding', () => {
  touchScreen()
  save({ hold: 'slow' })
  render(<App />)
  const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }))
  const chosen = () => screen.getAllByRole<HTMLInputElement>('radio').filter((each) => each.checked).map((each) => each.parentElement!.textContent)
  const saved = () => JSON.parse(localStorage.getItem('farsi-aac:settings')!)
  for (const name of ['تنظیمات', 'تنظیمات بیشتر', 'حرف زدن']) fireEvent.click(screen.getByRole('button', { name }))
  expect(chosen()).toEqual(['نگه داشتن', 'آروم'])
  choose('زدن')
  expect(chosen()).toEqual(['زدن'])
  // It can be tried right there, and nothing is added.
  touch(card('می‌رم'), 60)
  wait(calmTime)
  fireEvent.click(inMenu('گذشته: رفتم'))
  expect(menu()).toBeNull()
  // The speed is still there on the way back.
  choose('نگه داشتن')
  expect(chosen()).toEqual(['نگه داشتن', 'آروم'])
  touch(card('می‌رم'), 60)
  expect(menu()).toBeNull()
  choose('خاموش')
  expect(chosen()).toEqual(['خاموش'])
  expect(saved()).toMatchObject({ opensForms: 'hold', hold: 'off' })
  choose('زدن')
  expect(saved().opensForms).toBe('tap')
  choose('نگه داشتن')
  expect(saved()).toMatchObject({ opensForms: 'hold', hold: 'normal' })
  fireEvent.click(screen.getByRole('button', { name: 'گویا' }))
  expect(message()).toBe('')
})

it('stays clear of what is always there, at the top or in a column at the side', () => {
  const app = { top: 0, bottom: 568, left: 0, right: 320 }
  expect(roomBeside(app, { top: 8, bottom: 64, left: 8, right: 312 })).toEqual({ top: 72, bottom: 560, left: 8, right: 312 })
  // The three parts in the settings, where a card to try it is.
  expect(roomBeside(app, { top: 504, bottom: 560, left: 8, right: 312 })).toEqual({ top: 8, bottom: 496, left: 8, right: 312 })
  const onItsSide = { top: 0, bottom: 390, left: 0, right: 844 }
  expect(roomBeside(onItsSide, { top: 58, bottom: 382, left: 6, right: 98 })).toEqual({ top: 8, bottom: 382, left: 106, right: 836 })
  expect(roomBeside(onItsSide, { top: 58, bottom: 382, left: 746, right: 838 }).right).toBe(738)
})

it('only offers forms that have a voice', () => {
  const clips = new Set(allClips(voiceData).map(({ id }) => id))
  const want = newToken(findItem('home-verb-want')!, [], false)
  for (const item of items.filter(({ verb }) => verb)) {
    const token = newToken(item, [want], false) as VerbToken
    for (const { clip } of clipSteps(verbChoices(token, false).forms.map(({ next }) => next))) expect(clips, item.id).toContain(clip)
  }
  let words = 0
  for (const item of items) {
    const token = newToken(findItem(item.id)!, [], false)
    if (!hasOtherForms(token, false)) continue
    words++
    const others = token.kind === 'verb'
      ? Object.values(verbChoices(token, false)).flat().map(({ next }) => next)
      : [otherAddress(token)!]
    for (const { clip } of clipSteps(others)) expect(clips, item.id).toContain(clip)
  }
  // Every verb, and everything with a version for «شما».
  expect(words).toBe(items.filter((item) => item.verb || item.label_polite).length)
})
