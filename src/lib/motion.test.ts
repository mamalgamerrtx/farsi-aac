import { expect, it } from 'vitest'
import { motionFinder, type Felt, type MotionChoice } from './motion'

const step = 1000 / 60
interface Moment {
  push?: number
  turn?: number
}
/** What is felt in a movement that goes on for some seconds. */
function felt(choice: MotionChoice, seconds: number, movement: (time: number) => Moment, canTurn = true) {
  const finder = motionFinder(choice)
  const all: Felt[] = []
  for (let at = 0; at < seconds * 1000; at += step) {
    const { push = 0, turn = 0 } = movement(at / 1000)
    const event = { timeStamp: at, acceleration: { x: push, y: 0, z: 0 }, rotationRate: canTurn ? { alpha: 0, beta: turn, gamma: 0 } : null }
    const result = finder.feel(event as DeviceMotionEvent)
    if (result) all.push(result)
  }
  return all
}
const wave = (times: number, time: number) => Math.sin(2 * Math.PI * times * time)
/** A flick of the wrist every `every` seconds. The phone at the end of the hand is thrown back and forth with it: three pushes. */
const flicks = (every: number, many: number) => (time: number): Moment => {
  const now = (time - 0.5) % every
  if (time < 0.5 || time >= 0.5 + every * many || now >= 0.36) return {}
  return { turn: 330 * wave(1 / 0.36, now), push: 24 * Math.cos((2 * Math.PI * now) / 0.24) }
}
const shake = (push: number) => (time: number): Moment => (time < 0.5 || time > 2 ? {} : { push: push * wave(4, time), turn: 250 * wave(4, time) })
const both: MotionChoice = { shake: 'normal', tilt: 'normal' }

it('takes a shake for one shake, and never for a tilt too', () => {
  const all = felt(both, 4, shake(26)).filter((each) => each.kind === 'tilt' || !each.weak)
  expect(all).toEqual([{ kind: 'shake', weak: false }])
})

it('takes a few tilts in a row for tilts, and never for a shake', () => {
  const all = felt({ shake: 'gentle', tilt: 'normal' }, 5, flicks(0.6, 6))
  expect(all.map((each) => each.kind === 'tilt' && each.result)).toEqual(Array(6).fill('tilt'))
})

it('goes by the strength that was chosen', () => {
  const clears = (push: number) => (['gentle', 'normal', 'hard'] as const).map((strength) => felt({ shake: strength }, 3, shake(push)).some((each) => each.kind === 'shake' && !each.weak))
  expect(clears(9)).toEqual([false, false, false])
  expect(clears(14)).toEqual([true, false, false])
  expect(clears(19)).toEqual([true, true, false])
  expect(clears(25)).toEqual([true, true, true])
})

it('tells about a shake that was too weak', () => {
  expect(felt({ shake: 'hard' }, 3, shake(16))).toEqual([{ kind: 'shake', weak: true }])
})

it('feels only what is on', () => {
  expect(felt({}, 3, shake(26))).toEqual([])
  expect(felt({ shake: 'normal' }, 3, flicks(1, 2))).toEqual([])
  expect(felt({ tilt: 'normal' }, 3, shake(26)).map((each) => each.kind === 'tilt' && each.result)).toEqual(['many'])
})

it('still finds a shake on a phone that can’t feel how it turns', () => {
  expect(felt(both, 3, shake(26), false).at(-1)).toEqual({ kind: 'shake', weak: false })
  expect(felt(both, 3, flicks(1, 1), false)).toEqual([])
})
