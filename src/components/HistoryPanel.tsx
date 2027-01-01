import { useState } from 'react'
import { messages, type Said } from '../lib/history'
import { useTexts } from '../lib/texts'
import { Panel } from './Panels'
import { PastList } from './PastList'

interface Props {
  /** New messages are being kept. */
  on: boolean
  onSay: (said: Said) => void
  /** Puts it in the message, to change it or add to it. */
  onUse: (said: Said) => void
  /** Without one: all of it is gone. */
  onForgotten: (said?: Said) => void
}

/** What was said and written. */
export function HistoryPanel(props: Props) {
  const t = useTexts()
  const hasSome = messages.use().length > 0
  const [deleting, setDeleting] = useState(false)
  return (
    <Panel
      title={t.history}
      tools={hasSome && <button type="button" aria-pressed={deleting} onClick={() => setDeleting(!deleting)}>{t.deleting}</button>}
    >
      <PastList
        {...props}
        past={messages}
        names={{ off: t.historyOff, empty: t.historyEmpty, deleteAll: t.deleteAll, deleteAllSure: t.deleteAllSure }}
        deleting={deleting}
        onStopDeleting={() => setDeleting(false)}
      />
    </Panel>
  )
}
