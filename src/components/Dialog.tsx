import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useFadeOut } from '../lib/fade'
import { useTexts } from '../lib/texts'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
}

/** A window over the board. The Escape key and the phone's back gesture close it too. */
export function Dialog({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { dir } = useTexts()
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
  }, [])
  useFadeOut(dialog)
  return (
    <dialog ref={dialog} className="dialog" dir={dir} aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  )
}
