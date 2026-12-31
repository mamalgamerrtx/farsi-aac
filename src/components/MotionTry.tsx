import { useEffect, useState } from 'react'
import type { Felt, MotionChoice } from '../lib/motion'
import { useTexts } from '../lib/texts'
import { tiltSizes } from '../lib/tilt'
import { useFeel } from '../lib/useMotion'

/** A place to try shaking and tilting. It says what the phone felt, and leaves the message alone. */
export function MotionTry({ choice, allowed }: { choice: MotionChoice; allowed: boolean }) {
  const t = useTexts()
  const { shake, tilt } = choice
  const [felt, setFelt] = useState<Felt>()
  useFeel(true, choice, allowed, setFelt)
  // Another choice is a new try.
  useEffect(() => setFelt(undefined), [shake, tilt])
  const cantTurn = useCantTurn(!!tilt, allowed)

  const isYes = felt && (felt.kind === 'shake' ? !felt.weak : felt.result === 'tilt')
  const answer = !felt ? undefined : felt.kind === 'tilt' ? t.tiltResults[felt.result] : felt.weak ? t.weakShake : t.goodShake
  return (
    <div className="motion-try" data-felt={felt && (isYes ? 'yes' : 'no')}>
      <p>{t.tryMotion}{tilt && ` ${t.tiltFrom(tiltSizes[tilt])}`}</p>
      <p className="felt" role="status">
        {cantTurn ? t.cantTurn : felt && <>{felt.kind === 'tilt' && <strong>{t.degrees(felt.angle)}</strong>}{answer}</>}
      </p>
    </div>
  )
}

/** Some phones feel a push, but not how they turn. */
function useCantTurn(works: boolean, allowed: boolean) {
  const [cant, setCant] = useState(false)
  useEffect(() => {
    if (!works) return
    const look = ({ rotationRate, accelerationIncludingGravity }: DeviceMotionEvent) => {
      if (typeof accelerationIncludingGravity?.x !== 'number') return
      setCant(typeof rotationRate?.alpha !== 'number')
      window.removeEventListener('devicemotion', look)
    }
    window.addEventListener('devicemotion', look)
    return () => window.removeEventListener('devicemotion', look)
  }, [works, allowed])
  return works && cant
}
