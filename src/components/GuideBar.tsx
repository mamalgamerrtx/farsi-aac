import type { MouseEvent } from 'react'
import type { Guide } from '../lib/guide'
import { useTexts } from '../lib/texts'

interface Props {
  guide: Guide
  onBack: () => void
  onNext: () => void
  onSkip: () => void
}

/** One short sentence at a time, above the message. It has a place of its own, so it never covers a button. */
export function GuideBar({ guide: { steps, at }, onBack, onNext, onSkip }: Props) {
  const t = useTexts()
  const { text, caps } = steps[at]!
  const go = (where: () => void) => (event: MouseEvent<HTMLElement>) => {
    // After a click with a mouse, the next press of Space is for the board.
    if (event.detail > 0) event.currentTarget.blur()
    where()
  }
  return (
    <section className="guide" dir={t.dir} aria-label={t.guide} data-arrows>
      <p role="status">
        <span key={at} className="now">
          {t.guideSteps[text]}
          {caps && <span className="caps" aria-hidden="true">{caps.map((cap) => <kbd key={cap} dir="ltr">{cap}</kbd>)}</span>}
        </span>
      </p>
      <div>
        <button type="button" className="skip" onClick={onSkip}>{t.skip}</button>
        {/* Its place stays empty in the first step, so nothing moves. */}
        {at > 0 ? <button type="button" onClick={go(onBack)}>{t.back}</button> : <i />}
        <span>{t.stepOf(t.number(at + 1), t.number(steps.length))}</span>
        <button type="button" onClick={go(onNext)}>{t.next}</button>
      </div>
    </section>
  )
}
