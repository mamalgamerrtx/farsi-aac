import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fadeOut } from './fade'

let over: () => void
const animate = vi.fn(() => ({ finished: new Promise<void>((done) => (over = done)) }))
beforeEach(() => {
  document.documentElement.style.setProperty('--fade', '0.18s')
  HTMLElement.prototype.animate = animate as never
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 10, top: 20, width: 100, height: 50 } as DOMRect)
})
afterEach(() => {
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate
  document.documentElement.removeAttribute('style')
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})
const show = (html: string) => {
  document.body.innerHTML = html
  return document.body.firstElementChild as HTMLElement
}

it('leaves a copy that nobody can press, and takes it away after the fade', async () => {
  const list = show('<div class="list" id="a"><button id="b">آب</button></div>')
  fadeOut(list)
  list.remove()
  const copy = document.querySelector<HTMLElement>('.list')!
  expect([copy.inert, copy.getAttribute('aria-hidden'), copy.style.pointerEvents, copy.style.position]).toEqual([true, 'true', 'none', 'fixed'])
  expect(document.querySelector('[id]')).toBeNull()
  over()
  await Promise.resolve()
  await Promise.resolve()
  expect(document.querySelector('.list')).toBeNull()
})

it('leaves no window behind, which would hold back the keys of the board', () => {
  const dialog = show('<dialog open class="dialog"><h2>نام</h2></dialog>')
  fadeOut(dialog)
  dialog.remove()
  expect(document.querySelector('dialog')).toBeNull()
  expect(document.querySelector('.dialog')!.textContent).toBe('نام')
})

it('does nothing when motion is turned off', () => {
  document.documentElement.style.setProperty('--fade', '0s')
  const list = show('<div class="list"></div>')
  fadeOut(list)
  expect(document.querySelectorAll('.list')).toHaveLength(1)
})
