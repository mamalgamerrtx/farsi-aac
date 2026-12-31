// The words of a message that was shaken away pop one after another: boom, boom, boom. So
// does the one word that a tilt takes. They are gone from the message at once, and these are
// only copies that no finger can hit, so nothing waits for them. Each pop is small and in its own place. Nothing flashes.
import { moves } from './fade'

/** From one pop to the next, in milliseconds. A long message goes faster, so that all of it is gone soon. */
const beat = 130
const longest = 1000
const popTime = 420
const bits = 10
/** Colors of the board, light or dark. */
const colors = ['--no', '--enough', '--yes', '--help', '--deep']

let over: (() => void) | undefined
/** For a new word: it needs the place. */
export const stopPops = () => over?.()

/** What the words of the message look like now, or only its last one. What a long message has beside the box isn't in sight. */
export function wordsIn(message: HTMLElement, onlyLast = false) {
  const edge = message.getBoundingClientRect()
  return [...message.querySelectorAll<HTMLElement>('.box')]
    .slice(onlyLast ? -1 : 0)
    .map((box) => ({ text: box.textContent, fontSize: getComputedStyle(box).fontSize, at: box.getBoundingClientRect() }))
    .filter(({ at }) => at.right > edge.left + 8 && at.left < edge.right - 8)
}

export function popWords(message: HTMLElement, words = wordsIn(message)) {
  stopPops()
  const app = message.closest('.app')
  if (!app || !moves() || words.length === 0) return

  const layer = document.createElement('div')
  layer.className = 'pops'
  layer.lang = 'fa'
  layer.inert = true
  layer.setAttribute('aria-hidden', 'true')
  const step = Math.min(beat, longest / words.length)
  const running = words.flatMap(({ text, fontSize, at }, i) => {
    const timing = { duration: popTime, delay: i * step, fill: 'both' as const }
    const word = document.createElement('span')
    word.textContent = text
    Object.assign(word.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px`, fontSize })
    layer.append(word)
    const color = `var(${colors[i % colors.length]})`
    const pieces = Array.from({ length: bits }, (_, n) => {
      const piece = document.createElement('i')
      Object.assign(piece.style, { left: `${at.left + at.width / 2}px`, top: `${at.top + at.height / 2}px`, background: color })
      layer.append(piece)
      const angle = (n / bits) * 2 * Math.PI
      const spot = (far: number) => `translate(-50%, -50%) translate(${Math.cos(angle) * (at.width / 2 + far)}px, ${Math.sin(angle) * (at.height / 2 + far)}px)`
      return piece.animate([
        { transform: 'translate(-50%, -50%) scale(0)', opacity: 0, offset: 0 },
        { transform: `${spot(0)} scale(1)`, opacity: 1, offset: 0.35, easing: 'ease-out' },
        { transform: `${spot(n % 2 ? 26 : 40)} scale(0.3)`, opacity: 0, offset: 1 },
      ], timing)
    })
    return [word.animate([
      { transform: 'scale(1)', opacity: 1, offset: 0, easing: 'ease-out' },
      { transform: 'scale(1.3)', opacity: 1, offset: 0.35, easing: 'ease-out' },
      { transform: 'scale(1.6)', opacity: 0, offset: 0.7 },
      { transform: 'scale(1.6)', opacity: 0, offset: 1 },
    ], timing), ...pieces]
  })
  // The hint of the empty box would show through the words.
  message.dataset.popping = ''
  app.append(layer)
  const mine = (over = () => {
    if (over !== mine) return
    over = undefined
    layer.remove()
    delete message.dataset.popping
  })
  void Promise.allSettled(running.map(({ finished }) => finished)).then(mine)
}
