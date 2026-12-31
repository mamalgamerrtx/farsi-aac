// Tells a quick tilt from every other way a phone turns.
//
// A tilt is a flick of the wrist: from rest to one side, back again, and then rest. The rest
// at the end is what tells it from the first swing of a shake, so a tilt counts only then.
// A phone that is turned to show someone the message stays there for longer, and one that is
// put down, picked up or turned on its side doesn't come back at all.

/** How far to the side, in degrees, for each choice in the settings. */
export const tiltSizes = { small: 15, normal: 25, big: 40 }
export type TiltSize = keyof typeof tiltSizes

/** There and back takes at most this long, in milliseconds. */
const longest = 900
/** A phone in a hand is never quite still. It rests while it turns slower than this, in degrees a second. */
const still = 60
/** It has to rest this long, in milliseconds, before a tilt and after it. */
const rest = 150
/** Going there or back, it is at least this fast: so many times the angle in a second. A thumb that reaches for a far button tips the phone too, but slower. */
const pace = 6
/** It is back when no more than this share of the way is left. A hand doesn't stop exactly where it started. */
const nearly = 0.4
/** Going out again this far, to either side, makes it more than one tilt. */
const again = 0.6
/** Smaller turns than this are nothing to talk about. */
const least = 8
/** A finger on the screen moves the phone as well, a moment later. */
const push = 150

export type Turn = readonly [x: number, y: number, z: number]
/** How it went: a tilt, or what kept it from being one. */
export type TiltResult = 'tilt' | 'small' | 'slow' | 'forward' | 'many'
export interface Tilted {
  result: TiltResult
  /** How far it went to the side, in degrees. */
  angle: number
}

/**
 * Gets how fast the phone turns around each of its sides, in degrees a second, and tells about
 * each turn once it is over. `at` is in milliseconds. `onSide` when the phone is held on its
 * side, where another way of turning is forward.
 */
export function tiltFinder(size: number) {
  let before: number | undefined
  let moved = -Infinity
  let touched = -Infinity
  let move: { from: number; turned: [number, number, number]; far: number; forward: number; fastest: number; back: boolean; many: boolean } | undefined

  const feel = ([x, y, z]: Turn, at: number, onSide = false): Tilted | undefined => {
    // After a break nobody knows what happened in between.
    const time = before === undefined || at - before > 200 ? 0 : (at - before) / 1000
    if (time === 0) move = undefined
    before = at
    const speed = Math.hypot(x, y, z)
    const moves = speed >= still
    if (moves) {
      if (!move && at - moved < rest) return void (moved = at)
      moved = at
      move ??= { from: at, turned: [0, 0, 0], far: 0, forward: 0, fastest: 0, back: false, many: false }
    }
    if (!move) return undefined

    move.turned = [move.turned[0] + x * time, move.turned[1] + y * time, move.turned[2] + z * time]
    const [aroundX, aroundY, aroundZ] = move.turned
    const [nod, roll] = onSide ? [aroundY, aroundX] : [aroundX, aroundY]
    const side = Math.hypot(roll, aroundZ)
    move.fastest = Math.max(move.fastest, speed)
    move.forward = Math.max(move.forward, Math.abs(nod))
    if (!move.back) {
      move.far = Math.max(move.far, side)
      move.back = move.far >= size / 2 && side <= move.far * nearly
    } else if (side > move.far * again) move.many = true

    if (at - moved < rest) return undefined
    const { from, far, forward, fastest, many } = move
    const isBack = side <= Math.max(far * nearly, least / 2)
    // It rests on the way. It may still come back in time.
    if (!isBack && at - from < longest + rest) return undefined
    move = undefined
    if (Math.max(far, forward) < least || (touched >= from - push && touched <= at)) return undefined
    const result = many ? 'many'
      : forward > far ? 'forward'
      : far < size ? 'small'
      : !isBack || moved - from > longest || fastest < size * pace ? 'slow'
      : 'tilt'
    return { result, angle: Math.round(far) }
  }
  /** A finger came down on the screen or left it. What the phone does then is no tilt. */
  const touch = (at: number) => void (touched = at)
  return { feel, touch }
}
