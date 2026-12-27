interface Props {
  text: string
  done: string
  onDone: () => void
}

/** Takes the place of the verb strip while the board is being changed, so nothing moves. */
export function EditBar({ text, done, onDone }: Props) {
  return (
    <div className="edit-bar" role="group" aria-label="تغییر دکمه‌ها">
      <p role="status">{text}</p>
      <button type="button" className="control" onClick={onDone}>
        {done}
      </button>
    </div>
  )
}
