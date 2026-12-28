import { useState } from 'react'
import { byDay, forget, forgetAll, getHistory, saidText, timeOf, useHistory, type Said } from '../lib/history'
import { notSaved } from './ButtonDialog'
import { Panel } from './Panels'

interface Props {
  /** New messages are being kept. */
  on: boolean
  onClose: () => void
  onSay: (said: Said) => void
  /** Puts it in the message, to change it or add to it. */
  onUse: (said: Said) => void
  /** Without one: all of it is gone. */
  onForgotten: (said?: Said) => void
}

/** More than this at once is slow to look through, and slow to draw. */
const atOnce = 50

/** What was said and written, newest first. A white button says it again, like everywhere else. */
export function HistoryPanel({ on, onClose, onSay, onUse, onForgotten }: Props) {
  const saved = useHistory()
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
    if (!done) return setProblem(notSaved)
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
        <button type="button" className="say" aria-label={`بگو: ${text}`} onClick={() => onSay(said)}>
          <span>{text}</span>
          <small>{timeOf(said)}، {said.aloud ? 'گفته شد' : 'نوشته شد'}</small>
        </button>
        {deleting ? (
          <button type="button" className="danger" aria-label={`حذف: ${text}`} onClick={() => remove(said)}>حذف</button>
        ) : (
          <button type="button" aria-label={`بذار توی پیام: ${text}`} onClick={() => onUse(said)}>بذار توی پیام</button>
        )}
      </div>
    )
  }

  return (
    <Panel
      title="تاریخچه"
      onClose={onClose}
      tools={history.length > 0 && (
        <button type="button" aria-pressed={deleting} onClick={() => (deleting ? stopDeleting() : setDeleting(true))}>پاک کردن</button>
      )}
    >
      <div className="list">
        {problem && <p className="problem" role="alert">{problem}</p>}
        {deleting && !sure && <button type="button" className="opens" onClick={() => setSure(true)}>کل تاریخچه رو پاک کن</button>}
        {deleting && sure && (
          <div className="sure" role="group" aria-label="پاک کردن کل تاریخچه">
            <p>کل تاریخچه برای همیشه پاک بشه؟</p>
            <div className="choices">
              <button type="button" className="choice danger" onClick={() => remove()}>آره، پاکش کن</button>
              <button type="button" className="choice" onClick={() => setSure(false)}>نه، بمونه</button>
            </div>
          </div>
        )}
        {!on && <p>تاریخچه خاموشه و پیام تازه‌ای نگه نمی‌داره. از «بیشتر» توی تنظیمات روشن می‌شه.</p>}
        {on && history.length === 0 && <p>هنوز چیزی اینجا نیست. هر چی بگی یا بنویسی، اینجا می‌مونه.</p>}
        {!deleting && <p className="detail">فقط توی همین مرورگر می‌مونه، ولی هر کی این دستگاه رو باز کنه می‌بینه.</p>}
        {byDay(history.slice(0, count)).map((day) => (
          <section key={day.said[0]!.id} aria-label={day.name}>
            <h3>{day.name}</h3>
            {day.said.map(row)}
          </section>
        ))}
        {history.length > count && <button type="button" className="opens" onClick={() => setCount(count + atOnce)}>قدیمی‌ترها</button>}
      </div>
    </Panel>
  )
}
