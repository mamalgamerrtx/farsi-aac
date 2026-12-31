// Tells a shake of the phone from every other way a phone moves.
//
// A shake goes back and forth: strong pushes, each against the one before it, quickly one
// after the other. Walking and running push hard in one way only, and a bump or a phone
// that is put down is over after a push or two. A hand that flaps while it holds the phone
// moves it just like a shake does. No numbers can tell those two apart, so the setting is
// off until someone turns it on, and the message can always be brought back.

/** A push counts from this strength, in m/s², for each choice in the settings. A phone that lies still feels 9.8 from the earth, which is taken off first. */
export const shakeStrengths = { gentle: 11, normal: 15, hard: 20 }
export type ShakeStrength = keyof typeof shakeStrengths
/** So many pushes, each against the last one, are a shake: there and back three times. */
const pushes = 6
/** The next push comes within this time, in milliseconds. */
const longest = 350
/** A phone that hits a table trembles much faster than a hand can shake it. */
const shortest = 45
/** One shake counts once, however long it goes on. */
const calm = 1000

export type Push = readonly [x: number, y: number, z: number]
const size = ([x, y, z]: Push) => Math.hypot(x, y, z)
/** 1 for the same way, -1 for the opposite way. */
const sameWay = (a: Push, b: Push) => (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (size(a) * size(b))

/** Gets every movement, and says true once for each shake. `at` is in milliseconds. */
export function shakeFinder(strength: number = shakeStrengths.normal) {
  let last: { push: Push; at: number } | undefined
  let count = 0
  let until = -Infinity
  return (push: Push, at: number): boolean => {
    if (at < until) {
      // Still going on.
      if (size(push) >= strength) until = at + calm
      return false
    }
    if (last && at - last.at > longest) last = undefined
    if (size(push) < strength) return false
    if (!last) count = 1
    else if (sameWay(push, last.push) > -0.6) {
      // The same push, still going on, or one to the side.
      if (sameWay(push, last.push) > 0.6 && size(push) > size(last.push)) last = { push, at: last.at }
      return false
    } else if (at - last.at < shortest) return false
    else count++
    last = { push, at }
    if (count < pushes) return false
    last = undefined
    until = at + calm
    return true
  }
}

/** What the phone feels without the earth. Some phones can't tell, so there it is worked out. */
export function withoutGravity() {
  let gravity: Push | undefined
  let before = 0
  return ({ acceleration, accelerationIncludingGravity }: Pick<DeviceMotionEvent, 'acceleration' | 'accelerationIncludingGravity'>, at: number): Push | undefined => {
    const read = (from: DeviceMotionEventAcceleration | null): Push | undefined =>
      from && from.x !== null && from.y !== null && from.z !== null ? [from.x, from.y, from.z] : undefined
    const own = read(acceleration)
    if (own) return own
    const all = read(accelerationIncludingGravity)
    if (!all) return undefined
    // What stays the same for a while is the earth.
    const share = gravity ? Math.min(1, (at - before) / 600) : 1
    before = at
    const old = gravity ?? all
    gravity = [old[0] + (all[0] - old[0]) * share, old[1] + (all[1] - old[1]) * share, old[2] + (all[2] - old[2]) * share]
    return [all[0] - gravity[0], all[1] - gravity[1], all[2] - gravity[2]]
  }
}
