import { useEffect, useRef } from 'react'
import { findNewVersion, forgetAnswer, openNewVersion, useAppFiles } from '../lib/appFiles'
import { whenQuiet } from '../lib/speech'
import { useTexts } from '../lib/texts'
import { Icon } from './Icon'

/** One press looks for a newer version, downloads it and opens it. It also says which version this is. */
export function UpdateRow() {
  const t = useTexts()
  const { update } = useAppFiles()
  /** The person is still here, waiting for it. */
  const waiting = useRef(false)
  useEffect(() => {
    waiting.current = true
    return () => {
      waiting.current = false
      forgetAnswer()
    }
  }, [])

  async function press() {
    if (update === 'opening') return
    if (update !== 'ready' && !(await findNewVersion())) return
    // Opening it starts the app again. That must not cut off a sentence, or take away
    // something else that was opened in the meantime. Then the row says that it is ready.
    await whenQuiet()
    if (waiting.current && !document.querySelector('dialog[open]')) void openNewVersion()
  }

  const version = t.version(__APP_VERSION__)
  return (
    <button type="button" className="row update-row" data-ready={update === 'ready'} onClick={() => void press()}>
      <Icon name="update" />
      <span>
        {t.update}
        <small role="status">{update ? t.updates[update] : version}</small>
        {(update === 'newest' || update === 'always-newest') && <small>{version}</small>}
      </span>
    </button>
  )
}
