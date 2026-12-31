import { expect, it } from 'vitest'
import { shakeFinder, withoutGravity, type Push } from './shake'

const step = 1000 / 60
/** How many shakes are found in a movement that goes on for some seconds, felt 60 times a second. */
function found(seconds: number, movement: (time: number) => Push) {
  const isShake = shakeFinder()
  let count = 0
  for (let at = 0; at < seconds * 1000; at += step) if (isShake(movement(at / 1000), at)) count++
  return count
}
const wave = (times: number, time: number) => Math.sin(2 * Math.PI * times * time)

it('finds a shake, slow or quick, and in any direction', () => {
  for (const times of [2, 3, 4, 5, 6]) {
    expect(found(1.6, (time) => [22 * wave(times, time), 6 * wave(times, time), 0])).toBe(1)
    expect(found(1.6, (time) => [0, 13 * wave(times, time), -16 * wave(times, time)])).toBe(1)
  }
})

it('counts one long shake once, and the next one after a rest again', () => {
  expect(found(6, (time) => [25 * wave(4, time), 0, 0])).toBe(1)
  expect(found(6, (time) => [time % 3 < 1 ? 25 * wave(4, time) : 0, 0, 0])).toBe(2)
})

it('takes no single jerk, bump or phone that is put down for a shake', () => {
  // There and back once.
  expect(found(2, (time) => [time < 0.3 ? 30 * wave(3.3, time) : 0, 0, 0])).toBe(0)
  // It hits the table and trembles for a moment.
  expect(found(2, (time) => [0, 0, 60 * Math.exp(-time * 18) * wave(22, time)])).toBe(0)
  // A bump every second.
  expect(found(10, (time) => [0, 50 * Math.exp(-(time % 1) * 25), 0])).toBe(0)
})

it('takes no walking, running or gentle rocking for a shake', () => {
  // Steps push up, and between them the phone falls no faster than the earth pulls.
  const steps = (strong: number, times: number) => (time: number): Push => [2 * wave(times / 2, time), Math.max(-9.8, strong * wave(times, time)), 3 * wave(times, time + 0.1)]
  expect(found(30, steps(6, 2))).toBe(0)
  expect(found(30, steps(30, 2.8))).toBe(0)
  expect(found(30, (time) => [11 * wave(3, time), 0, 4 * wave(3, time)])).toBe(0)
})

it('takes off the pull of the earth on phones that can’t', () => {
  const push = withoutGravity()
  const isShake = shakeFinder()
  let count = 0
  for (let at = 0; at < 4000; at += step) {
    const shake = at > 2000 ? 24 * wave(4, at / 1000) : 0
    const felt = push({ acceleration: null, accelerationIncludingGravity: { x: shake, y: 9.8, z: 0 } }, at)!
    if (at < 2000) expect(Math.hypot(...felt)).toBeLessThan(0.1)
    if (isShake(felt, at)) count++
  }
  expect(count).toBe(1)
  // A computer has the event, but feels nothing.
  expect(push({ acceleration: { x: null, y: null, z: null }, accelerationIncludingGravity: null }, 0)).toBeUndefined()
})
