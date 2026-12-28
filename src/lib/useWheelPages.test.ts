import { expect, it } from 'vitest'
import { wheelReader } from './useWheelPages'

/** Sends events of these sizes, some milliseconds apart, and counts the pages. */
function pages(sizes: number[], apart: number, deltaMode = 0) {
  const read = wheelReader()
  return sizes.reduce((sum, deltaY, i) => sum + read({ deltaY, deltaMode, timeStamp: 1000 + i * apart }), 0)
}

it('turns one page for each click of a mouse wheel', () => {
  expect(pages([100], 0)).toBe(1)
  expect(pages([100, 100, 100], 300)).toBe(3)
  expect(pages([-120, -120], 300)).toBe(-2)
  expect(pages([3], 0, 1)).toBe(1)
})

it('turns one page for one swipe on a trackpad, however long it glides', () => {
  const swipe = [2, 8, 24, 60, 90, 80, 70, ...Array.from({ length: 70 }, (_, i) => 60 * 0.94 ** i)]
  expect(pages(swipe, 16)).toBe(1)
  expect(pages([...swipe.slice(0, 40), ...swipe], 16)).toBe(2)
})

it('goes on while the wheel keeps turning, and back at once', () => {
  expect(pages(Array(20).fill(100), 60)).toBeGreaterThan(1)
  expect(pages([100, -100], 60)).toBe(0)
})

it('ignores a touch that is too light', () => {
  expect(pages([2, 3, 2], 16)).toBe(0)
})
