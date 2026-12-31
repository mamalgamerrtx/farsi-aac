// Shaking and tilting together: one movement never counts as both.
import { shakeFinder, shakeStrengths, withoutGravity, type ShakeStrength } from './shake'
import { tiltFinder, tiltSizes, type Tilted, type TiltSize, type Turn } from './tilt'

/** What the phone listens for. What is missing is off. */
export interface MotionChoice {
  shake?: ShakeStrength
  tilt?: TiltSize
}
/** `weak` is a shake that wasn't strong enough for the setting. Only the place to try it talks about it. */
export type Felt = { kind: 'shake'; weak: boolean } | ({ kind: 'tilt' } & Tilted)

/** A shake this strong is one that someone meant, even when the setting asks for more. */
const meant = 7
/** The end of a shake isn't a tilt that went wrong. */
const calm = 1500

export function motionFinder({ shake, tilt }: MotionChoice) {
  const push = withoutGravity()
  const newShake = () => shake && shakeFinder(shakeStrengths[shake])
  let isShake = newShake()
  const newWeak = () => shake && shakeFinder(meant)
  let isWeak = newWeak()
  const tilts = tilt && tiltFinder(tiltSizes[tilt])
  let shaken = -Infinity

  const feel = (event: DeviceMotionEvent, onSide = false): Felt | undefined => {
    const at = event.timeStamp
    const pushed = push(event, at)
    const weak = !!pushed && !!isWeak && isWeak(pushed, at)
    if (weak) shaken = at
    if (pushed && isShake && isShake(pushed, at)) {
      shaken = at
      return { kind: 'shake', weak: false }
    }
    const { alpha = null, beta = null, gamma = null } = event.rotationRate ?? {}
    // In this event, alpha goes around the x side of the phone, beta around y and gamma around z.
    const turn: Turn | undefined = alpha !== null && beta !== null && gamma !== null ? [alpha, beta, gamma] : undefined
    const tilted = turn && tilts && tilts.feel(turn, at, onSide)
    if (tilted?.result === 'tilt') {
      // It pushes the phone too. A few tilts, one after the other, are still no shake.
      isShake = newShake()
      isWeak = newWeak()
      return { kind: 'tilt', ...tilted }
    }
    if (tilted && at - shaken > calm) return { kind: 'tilt', ...tilted }
    return weak ? { kind: 'shake', weak } : undefined
  }
  return { feel, touch: (at: number) => tilts && tilts.touch(at) }
}
