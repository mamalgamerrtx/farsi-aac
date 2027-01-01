import { useEffect, type RefObject } from 'react'

/** Between the message and the keyboard. */
const gap = 8

/**
 * Keeps the message right above the device's own keyboard, and lets it down again when that
 * closes. A phone's keyboard lies over the page and moves nothing by itself. Only the part of
 * the page that is still in sight, the visual viewport, tells how high it is. The words stay
 * where they are, so the message covers some of them.
 */
export function useAboveKeyboard(bar: RefObject<HTMLElement | null>, input: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const sight = window.visualViewport
    const element = bar.current
    if (!sight || !element) return
    let lift = 0
    /** «نه» and the others stand under the message and go up with it. On a phone on its side they are a column, which stays. */
    const last = () => {
      const row = element.parentElement?.querySelector<HTMLElement>(':scope > .always')
      return row && getComputedStyle(row).flexDirection !== 'column' ? row : element
    }
    // By the focus, not only by the height: an iPhone can go on giving a wrong height after its keyboard has closed.
    let writing = false

    const place = () => {
      // Where it is without a keyboard. `offsetTop` has the lift in it.
      const lowest = last()
      const bottom = document.body.getBoundingClientRect().top + lowest.offsetTop + lowest.offsetHeight + lift
      // Someone who has zoomed in also sees less of the page, without a keyboard.
      const isZoomed = sight.scale > 1.05
      const next = writing && !isZoomed ? Math.max(0, Math.round(bottom + gap - sight.offsetTop - sight.height)) : 0
      if (next === lift) return
      lift = next
      element.parentElement!.style.setProperty('--lift', `${lift}px`)
      for (const each of new Set([element, lowest])) each.toggleAttribute('data-lifted', lift > 0)
    }
    const onResize = () => {
      // An iPhone also slides the page up to show the text box. That isn't needed, and «نه» would go out of sight.
      if (writing) window.scrollTo(0, 0)
      place()
    }
    const onFocus = (event: FocusEvent) => {
      if (event.target !== input.current) return
      writing = event.type === 'focusin'
      place()
      // Some iPhones leave the page where they slid it.
      if (!writing) window.scrollTo(0, 0)
    }
    element.addEventListener('focusin', onFocus)
    element.addEventListener('focusout', onFocus)
    sight.addEventListener('resize', onResize)
    sight.addEventListener('scroll', place)
    return () => {
      element.removeEventListener('focusin', onFocus)
      element.removeEventListener('focusout', onFocus)
      sight.removeEventListener('resize', onResize)
      sight.removeEventListener('scroll', place)
    }
  }, [])
}

/** The message is up because of the device's keyboard. */
export const isLifted = () => document.querySelector('.message-bar[data-lifted]') !== null
