// Moves between buttons with the arrow keys. It goes by what is where on the screen,
// so «left» is always left, also in a board that reads from the right.

export const directions: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
}

const buttonsIn = (area: ParentNode) =>
  [...area.querySelectorAll<HTMLElement>('button:not(:disabled)')].filter((button) => button.getClientRects().length > 0 && !button.closest('[inert]'))

/** The nearest button in a direction. A little sideways is fine, but a button straight ahead wins. */
export function nearest(from: HTMLElement, buttons: HTMLElement[], [x, y]: [number, number]): HTMLElement | undefined {
  const start = from.getBoundingClientRect()
  let best: HTMLElement | undefined
  let bestScore = Infinity
  for (const button of buttons) {
    const box = button.getBoundingClientRect()
    const across = x ? (box.left + box.right - start.left - start.right) / 2 : (box.top + box.bottom - start.top - start.bottom) / 2
    const aside = x ? (box.top + box.bottom - start.top - start.bottom) / 2 : (box.left + box.right - start.left - start.right) / 2
    // Clear of the button it starts from, on the right side.
    const gap = x > 0 ? box.left - start.right : x < 0 ? start.left - box.right : y > 0 ? box.top - start.bottom : start.top - box.bottom
    if (button === from || gap < -4) continue
    const score = Math.abs(across) + 3 * Math.abs(aside)
    // Two that are equally near differ by a rounding error. The first one wins.
    if (score < bestScore - 0.5) [best, bestScore] = [button, score]
  }
  return best
}

/** The first button of the page that is in sight. */
function firstInSight(): HTMLElement | undefined {
  const main = document.querySelector('main')
  if (!main) return undefined
  const top = main.querySelector('.scroller')?.getBoundingClientRect().top ?? -Infinity
  const words = [...main.querySelectorAll<HTMLElement>('.word, .opens, .switch, .say, .row')].filter((button) => !button.closest('[inert]'))
  return words.find((button) => button.getBoundingClientRect().top >= top - 2) ?? buttonsIn(main)[0]
}

export function moveWithArrows(event: KeyboardEvent) {
  const direction = directions[event.key]
  if (!direction || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  const { target } = event
  // Text boxes and lists use the arrows themselves, and windows keep their own order.
  if (target instanceof Element && target.closest('input, select, textarea, dialog')) return
  if (document.querySelector('dialog[open]')) return
  const app = document.querySelector('.app')
  if (!app) return
  event.preventDefault()
  const from = document.activeElement
  // The forms of a word have the focus as a whole when they open.
  if (from instanceof HTMLElement && from.matches('.hold-menu')) return buttonsIn(from)[0]?.focus()
  if (!(from instanceof HTMLElement) || !app.contains(from) || from.tagName !== 'BUTTON') {
    firstInSight()?.focus()
    return
  }
  // First among its neighbors. The next page of words is there too, below this one.
  const area = areaOf(from)
  const next = nearest(from, buttonsIn(area), direction) ?? nearestOutside(from, app, area, direction)
  next?.focus()
}

/** The part of the screen that a button belongs to: the steps, the words, the page numbers and so on. */
const areaOf = (button: HTMLElement): HTMLElement =>
  button.closest<HTMLElement>('.scroller') ?? button.closest<HTMLElement>('[data-arrows]') ?? button.closest<HTMLElement>('main, nav')!

/** Goes to the next part of the screen, also when the button in it is not straight ahead. */
function nearestOutside(from: HTMLElement, app: Element, own: HTMLElement, direction: [number, number]) {
  const start = own.getBoundingClientRect()
  const [x, y] = direction
  let closest = Infinity
  let there: HTMLElement[] = []
  for (const area of new Set(buttonsIn(app).map(areaOf))) {
    const box = area.getBoundingClientRect()
    const gap = x > 0 ? box.left - start.right : x < 0 ? start.left - box.right : y > 0 ? box.top - start.bottom : start.top - box.bottom
    if (area === own || gap < -4 || gap >= closest) continue
    // Never a word of a page that is out of sight.
    there = buttonsIn(area).filter((button) => {
      const { top, bottom } = button.getBoundingClientRect()
      return top >= box.top - 2 && bottom <= box.bottom + 2
    })
    closest = gap
  }
  return nearest(from, there, direction)
}
