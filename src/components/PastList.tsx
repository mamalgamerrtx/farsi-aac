import { useState, type ReactNode } from 'react'
import { byDay, saidText, timeOf, type Past, type Said } from '../lib/history'
import { useLanguage, useTexts } from '../lib/texts'

interface Props {
  past: Past
  names: { off: string; empty: string; deleteAll: string; deleteAllSure: string }
  /** New ones are being kept. */
  on: boolean
  deleting: boolean
  onStopDeleting: () => void
  onSay: (said: Said) => void
  /** Puts it in the message, to change it or add to it. */
  onUse?: (said: Said) => void
  /** Without one: all of it is gone. */
  onForgotten?: (said?: Said) => void
  /** What is on the button, if it is more than the words and when. */
  show?: (said: Said, time: string) => ReactNode
}

/** More than this at once is slow to look through, and slow to draw. */
const atOnce = 50

/** What was kept, newest first, by day. A white button says it again, like everywhere else. */
export function PastList({ past, names, on, deleting, onStopDeleting, onSay, onUse, onForgotten, show }: Props) {
  const saved = past.use()
  const t = useTexts()
  const language = useLanguage()
  // Saying something again adds it to the history. It isn't shown until the next time,
  // so that no button moves away from under a finger.
  const [opened] = useState(past.get)
  const [count, setCount] = useState(atOnce)
  const [sure, setSure] = useState(false)
  const [problem, setProblem] = useState<string>()
  // Whoever stops deleting is asked again the next time.
  if (!deleting && sure) setSure(false)
  const left = new Set(saved.map(({ id }) => id))
  const list = opened.filter(({ id }) => left.has(id))

  function remove(said?: Said) {
    const done = said ? past.forget(said.id) : past.forgetAll()
    if (!done) return setProblem(t.notSaved)
    setProblem(undefined)
    onForgotten?.(said)
    if (said && list.length > 1) return
    setSure(false)
    onStopDeleting()
  }

  const row = (said: Said) => {
    const text = saidText(said.tokens)
    const time = timeOf(said, language)
    return (
      <div key={said.id} className="said-before">
        <button type="button" className="say" aria-label={t.sayAgain(text)} onClick={() => onSay(said)}>
          {show ? show(said, time) : (
            <>
              <bdi lang="fa">{text}</bdi>
              <small>{t.at(time, said.aloud ? t.wasSaid : t.wasWritten)}</small>
            </>
          )}
        </button>
        {deleting ? (
          <button type="button" className="danger" aria-label={t.deleteOne(text)} onClick={() => remove(said)}>{t.delete}</button>
        ) : onUse && (
          <button type="button" aria-label={t.useOne(text)} onClick={() => onUse(said)}>{t.use}</button>
        )}
      </div>
    )
  }

  return (
    <div className="list" dir={t.dir}>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {deleting && !sure && list.length > 0 && <button type="button" className="opens" onClick={() => setSure(true)}>{names.deleteAll}</button>}
      {deleting && sure && (
        <div className="sure" role="group" aria-label={names.deleteAll}>
          <p>{names.deleteAllSure}</p>
          <div className="choices">
            <button type="button" className="choice danger" onClick={() => remove()}>{t.yesDeleteAll}</button>
            <button type="button" className="choice" onClick={() => setSure(false)}>{t.keep}</button>
          </div>
        </div>
      )}
      {!on && <p>{names.off}</p>}
      {on && list.length === 0 && <p>{names.empty}</p>}
      {!deleting && <p className="detail">{t.historyPrivate}</p>}
      {byDay(list.slice(0, count), language).map((day) => (
        <section key={day.said[0]!.id} aria-label={day.name}>
          <h3>{day.name}</h3>
          {day.said.map(row)}
        </section>
      ))}
      {list.length > count && <button type="button" className="opens" onClick={() => setCount(count + atOnce)}>{t.older}</button>}
    </div>
  )
}
