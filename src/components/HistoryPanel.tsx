import { useState } from 'react'
import { byDay, forget, forgetAll, getHistory, saidText, timeOf, useHistory, type Said } from '../lib/history'
import { useLanguage, useTexts } from '../lib/texts'
import { Panel } from './Panels'

interface Props {
  /** New messages are being kept. */
  on: boolean
  onBack?: () => void
  onClose?: () => void
  onSay: (said: Said) => void
  /** Puts it in the message, to change it or add to it. */
  onUse: (said: Said) => void
  /** Without one: all of it is gone. */
  onForgotten: (said?: Said) => void
}

/** More than this at once is slow to look through, and slow to draw. */
const atOnce = 50

/** What was said and written, newest first. A white button says it again, like everywhere else. */
export function HistoryPanel({ on, onBack, onClose, onSay, onUse, onForgotten }: Props) {
  const saved = useHistory()
  const t = useTexts()
  const language = useLanguage()
  // Saying something again adds it to the history. It isn't shown until the next time,
  // so that no button moves away from under a finger.
  const [opened] = useState(getHistory)
  const [count, setCount] = useState(atOnce)
  const [deleting, setDeleting] = useState(false)
  const [sure, setSure] = useState(false)
  const [problem, setProblem] = useState<string>()
  const left = new Set(saved.map(({ id }) => id))
  const history = opened.filter(({ id }) => left.has(id))

  function remove(said?: Said) {
    const done = said ? forget(said.id) : forgetAll()
    if (!done) return setProblem(t.notSaved)
    onForgotten(said)
    if (!said || history.length === 1) stopDeleting()
  }
  function stopDeleting() {
    setDeleting(false)
    setSure(false)
    setProblem(undefined)
  }

  const row = (said: Said) => {
    const text = saidText(said.tokens)
    return (
      <div key={said.id} className="said-before">
        <button type="button" className="say" aria-label={t.sayAgain(text)} onClick={() => onSay(said)}>
          <bdi lang="fa">{text}</bdi>
          <small>{t.at(timeOf(said, language), said.aloud ? t.wasSaid : t.wasWritten)}</small>
        </button>
        {deleting ? (
          <button type="button" className="danger" aria-label={t.deleteOne(text)} onClick={() => remove(said)}>{t.delete}</button>
        ) : (
          <button type="button" aria-label={t.useOne(text)} onClick={() => onUse(said)}>{t.use}</button>
        )}
      </div>
    )
  }

  return (
    <Panel
      title={t.history}
      onBack={onBack}
      onClose={onClose}
      tools={history.length > 0 && (
        <button type="button" aria-pressed={deleting} onClick={() => (deleting ? stopDeleting() : setDeleting(true))}>{t.deleting}</button>
      )}
    >
      <div className="list" dir={t.dir}>
        {problem && <p className="problem" role="alert">{problem}</p>}
        {deleting && !sure && <button type="button" className="opens" onClick={() => setSure(true)}>{t.deleteAll}</button>}
        {deleting && sure && (
          <div className="sure" role="group" aria-label={t.deleteAll}>
            <p>{t.deleteAllSure}</p>
            <div className="choices">
              <button type="button" className="choice danger" onClick={() => remove()}>{t.yesDeleteAll}</button>
              <button type="button" className="choice" onClick={() => setSure(false)}>{t.keep}</button>
            </div>
          </div>
        )}
        {!on && <p>{t.historyOff}</p>}
        {on && history.length === 0 && <p>{t.historyEmpty}</p>}
        {!deleting && <p className="detail">{t.historyPrivate}</p>}
        {byDay(history.slice(0, count), language).map((day) => (
          <section key={day.said[0]!.id} aria-label={day.name}>
            <h3>{day.name}</h3>
            {day.said.map(row)}
          </section>
        ))}
        {history.length > count && <button type="button" className="opens" onClick={() => setCount(count + atOnce)}>{t.older}</button>}
      </div>
    </Panel>
  )
}
