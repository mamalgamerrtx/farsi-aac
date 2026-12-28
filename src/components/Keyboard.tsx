import { useEffect, useEffectEvent } from 'react'
import { useTexts } from '../lib/texts'
import { suggest } from '../lib/typing'
import { eraseLast, Keys, type Letters } from './Keys'

interface Props {
  text: string
  letters: Letters
  isPhone: boolean
  onType: (text: string) => void
}

/** Takes the place of the board. What is typed goes straight into the message. */
export function Keyboard({ text, letters, isPhone, onType }: Props) {
  const t = useTexts()
  const count = isPhone ? 3 : 5
  const suggestions = suggest(text, count)
  // A space at the start, or two in a row, would do nothing that can be seen.
  const add = (character: string) => {
    if (/[\s\u200c]/.test(character) && /(^|[\s\u200c])$/.test(text)) return
    onType(text + character)
  }

  // A keyboard that is plugged in or paired works here too.
  const onHardwareKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return
    // Someone who moves between buttons with Tab presses them with Space or Enter.
    const onButton = document.activeElement?.matches('button:focus-visible')
    // With no letters left, it takes away a whole word. See App.tsx.
    if (event.key === 'Backspace' || event.key === 'Delete') {
      if (!text) return
      onType(eraseLast(text))
    }
    else if ([...event.key].length === 1 && !(onButton && event.key === ' ')) add(event.key)
    else return
    event.preventDefault()
  })
  useEffect(() => {
    document.addEventListener('keydown', onHardwareKey)
    return () => document.removeEventListener('keydown', onHardwareKey)
  }, [])

  return (
    <div className="keyboard">
      <div className="suggestions" role="group" aria-label={t.suggestions}>
        {Array.from({ length: count }, (_, i) => {
          const suggestion = suggestions[i]
          return (
            <button
              key={i}
              type="button"
              className="suggestion"
              lang="fa"
              disabled={!suggestion}
              onClick={() => suggestion && onType(suggestion.text)}
            >
              {suggestion?.word}
            </button>
          )
        })}
      </div>
      <Keys letters={letters} onKey={add} onErase={() => onType(eraseLast(text))} />
    </div>
  )
}
