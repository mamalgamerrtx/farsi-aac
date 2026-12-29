import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

// jsdom has no <dialog> methods.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false
  this.dispatchEvent(new Event('close'))
}

// Like newer browsers, where scrolling returns a promise.
Element.prototype.scrollIntoView ??= (() => Promise.resolve()) as unknown as Element['scrollIntoView']

beforeEach(() => {
  localStorage.clear()
  // Past the first page. Guide.test.tsx has the first visit.
  localStorage.setItem('farsi-aac:welcomed', 'true')
})
afterEach(cleanup)
