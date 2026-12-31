// Everything that changes on the screen fades, softly and briefly. What comes fades in with
// the one animation in styles.css. What goes is gone at once, so a quick second press always
// lands on what is there now: only a copy of it, that no finger can hit, still fades out.
import { useLayoutEffect, type RefObject } from 'react'

/** In milliseconds. `--fade` in styles.css sets it, and is zero for someone who turned motion off. */
const length = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fade')) * 1000 || 0

/** False for someone who turned motion off. */
export const moves = () => length() > 0

export function fadeIn(element: Element | null) {
  const duration = length()
  if (duration) element?.animate?.({ opacity: [0, 1] }, { duration, easing: 'ease-out' })
}

export function fadeOut(element: HTMLElement) {
  const duration = length()
  if (!duration || !('animate' in element)) return
  const { left, top, width, height } = element.getBoundingClientRect()
  if (!width || !height) return
  const isWindow = element instanceof HTMLDialogElement
  // A copy that is still a window would hold back the keys of the board.
  const copy = isWindow ? document.createElement('div') : (element.cloneNode(true) as HTMLElement)
  if (isWindow) {
    copy.className = element.className
    copy.dir = element.dir
    copy.append(...[...element.childNodes].map((child) => child.cloneNode(true)))
  }
  for (const each of [copy, ...copy.querySelectorAll('[id]')]) each.removeAttribute('id')
  copy.dataset.leaving = isWindow ? 'window' : ''
  copy.inert = true
  copy.setAttribute('aria-hidden', 'true')
  // Out of the way of everything, in the same place.
  Object.assign(copy.style, { position: 'fixed', inset: 'auto', margin: '0', minWidth: '0', maxWidth: 'none', maxHeight: 'none', pointerEvents: 'none' })
  Object.assign(copy.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` })
  element.after(copy)
  copy.scrollTop = element.scrollTop
  const remove = () => copy.remove()
  copy.animate({ opacity: [1, 0] }, { duration, easing: 'ease-out' }).finished.then(remove, remove)
}

/** A ref for what fades out when it goes. */
export const fadesOut = (element: HTMLElement | null) => () => {
  if (element) fadeOut(element)
}

/** The same for an element that has a ref already, and that goes together with its component. */
export function useFadeOut(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = ref.current
    return () => {
      if (element) fadeOut(element)
    }
  }, [ref])
}
