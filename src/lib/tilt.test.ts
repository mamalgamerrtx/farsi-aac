import { expect, it } from 'vitest'
import { tiltFinder, tiltSizes, type Tilted, type Turn } from './tilt'

const step = 1000 / 60
const roll: Turn = [0, 1, 0]
const steer: Turn = [0, 0, 1]
const nod: Turn = [1, 0, 0]
/** Legs of a movement: how many degrees around which side, in how many milliseconds. Slow at both ends, like a hand. 0 degrees is a rest. */
type Leg = [degrees: number, time: number, around?: Turn]
const waits = (time: number): Leg => [0, time]
const tilt = (degrees: number, time = 180, around = roll): Leg[] => [[degrees, time, around], [-degrees, time, around]]

/** What is found in a movement, by a hand that trembles a little. */
function found(legs: Leg[], { size = tiltSizes.normal, onSide = false, tremble = 12, touchAt = -1 } = {}) {
  const { feel, touch } = tiltFinder(size)
  const results: Tilted[] = []
  let at = 0
  for (const [degrees, time, around = roll] of [waits(500), ...legs, waits(1500)]) {
    const start = at
    for (; at < start + time; at += step) {
      const speed = (degrees / time) * 1000 * (1 - Math.cos((2 * Math.PI * (at - start)) / time))
      if (touchAt >= at && touchAt < at + step) touch(at)
      const result = feel([around[0] * speed + tremble * Math.sin(at / 13), around[1] * speed + tremble * Math.sin(at / 17), around[2] * speed + tremble * Math.sin(at / 11)], at, onSide)
      if (result) results.push(result)
    }
  }
  return results
}
const kinds = (...args: Parameters<typeof found>) => found(...args).map(({ result }) => result)

it('finds a quick tilt to either side, rolled or turned like a wheel, and says how far it went', () => {
  for (const around of [roll, steer]) {
    for (const degrees of [35, -35]) {
      const [tilted, ...more] = found(tilt(degrees, 180, around))
      expect(more).toEqual([])
      expect(tilted!.result).toBe('tilt')
      expect(Math.abs(tilted!.angle - 35)).toBeLessThanOrEqual(3)
    }
  }
})

it('takes quick hands and slower ones, a moment of rest at the far end, and an uneven way back', () => {
  for (const time of [90, 150, 250, 350]) expect(kinds(tilt(40, time))).toEqual(['tilt'])
  expect(kinds([[40, 180], waits(200), [-40, 180]])).toEqual(['tilt'])
  expect(kinds([[40, 180], [-50, 200], [6, 150]])).toEqual(['tilt'])
  expect(kinds([[40, 180], [-29, 180]])).toEqual(['tilt'])
})

it('deletes one word for each tilt, with a short rest in between', () => {
  expect(kinds([...tilt(35), waits(250), ...tilt(35), waits(250), ...tilt(-35)])).toEqual(['tilt', 'tilt', 'tilt'])
})

it('goes by the angle that was chosen', () => {
  const counts = (degrees: number) => Object.values(tiltSizes).map((size) => kinds(tilt(degrees), { size })[0])
  expect(counts(20)).toEqual(['tilt', 'small', 'small'])
  expect(counts(32)).toEqual(['tilt', 'tilt', 'small'])
  expect(counts(50)).toEqual(['tilt', 'tilt', 'tilt'])
})

it('takes no shake for a tilt, not its first swing and not a short one', () => {
  for (const swings of [3, 4, 6, 12]) {
    const legs = Array.from({ length: swings }, (_, i): Leg => [i === 0 ? 20 : i % 2 ? -40 : 40, 120])
    expect(kinds(legs)).not.toContain('tilt')
  }
})

it('leaves the message alone when the phone is shown to someone, even in a hurry', () => {
  for (const around of [roll, steer, nod]) {
    for (const time of [200, 400, 800]) {
      for (const shown of [900, 2000, 5000]) expect(kinds([[120, time, around], waits(shown), [-120, time, around]])).not.toContain('tilt')
    }
  }
})

it('leaves it alone when the phone is turned on its side, picked up, put down or nodded', () => {
  expect(kinds([[90, 350, steer]])).not.toContain('tilt')
  expect(kinds([[60, 400, nod], waits(300), [-10, 200, nod]])).not.toContain('tilt')
  expect(kinds(tilt(35, 180, nod))).toEqual(['forward'])
})

it('knows which way is the side when the phone is held on its side', () => {
  expect(kinds(tilt(35, 180, nod), { onSide: true })).toEqual(['tilt'])
  expect(kinds(tilt(35, 180, roll), { onSide: true })).toEqual(['forward'])
  expect(kinds(tilt(35, 180, steer), { onSide: true })).toEqual(['tilt'])
})

it('takes no thumb that reaches for a far button for a tilt', () => {
  // Slower than a flick.
  expect(kinds(tilt(28, 420))).toEqual(['slow'])
  // Or as quick as one, but with a finger on the screen.
  expect(kinds(tilt(35), { touchAt: 700 })).toEqual([])
  expect(kinds(tilt(35), { touchAt: 450 })).toEqual([])
  // A press well before it changes nothing.
  expect(kinds(tilt(35), { touchAt: 200 })).toEqual(['tilt'])
})

it('says nothing about small movements, and never deletes with a hand that shakes all the time', () => {
  expect(kinds(tilt(5))).toEqual([])
  expect(kinds([waits(5000)], { tremble: 45 })).toEqual([])
  expect(kinds([...tilt(35)], { tremble: 200 })).not.toContain('tilt')
})
