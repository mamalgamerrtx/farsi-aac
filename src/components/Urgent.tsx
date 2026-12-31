import { useEffect, useId, useRef, useState } from 'react'
import { pictureFor, type Item } from '../data/board'
import { urgent } from '../data/categories'
import { attention } from '../lib/clips'
import { fadeOut } from '../lib/fade'
import { showItem } from '../lib/personal'
import type { Settings } from '../lib/storage'
import { useTexts } from '../lib/texts'
import { PictureView } from './PictureView'

/** Sentences have no picture on «جمله‌ها». Here each has one, to find it fast. */
const pictureOf = (id: string) => pictureFor(`urgent-${id}`)

interface Props {
  open: boolean
  settings: Settings
  onOpen: (open: boolean) => void
  onWord: (item: Item) => void
  onAttention: () => void
}

/**
 * «فوری» and what it opens, downward and over the board, so nobody loses their place.
 * Everything in it speaks at once, whatever the settings say. It stays open after a press:
 * someone in distress may press twice, and the second press must not land on a word behind it.
 */
export function Urgent({ open, settings, onOpen, onWord, onAttention }: Props) {
  const t = useTexts()
  const id = useId()
  const list = useRef<HTMLDivElement>(null)
  /** Opened with a key, so the keys go on in the list. */
  const byKey = useRef(false)
  /** Always the same function, or the list would seem to go each time that something else changes. */
  const [listRef] = useState(() => (element: HTMLDivElement | null) => {
    list.current = element
    return () => {
      list.current = null
      if (element) fadeOut(element)
    }
  })
  useEffect(() => {
    if (open && byKey.current) list.current?.querySelector('button')?.focus()
  }, [open])
  return (
    <div className="urgent-spot">
      <button
        type="button"
        className="fixed urgent"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={(event) => {
          byKey.current = event.detail === 0
          onOpen(!open)
        }}
      >
        {t.urgent}
      </button>
      {open && (
        <div ref={listRef} id={id} className="urgent-list" role="group" aria-label={t.urgent} data-arrows>
          {urgent.map((item) => {
            const { label, picture, english } = showItem(item, settings.polite)
            return (
              <button key={item.id} type="button" lang="fa" aria-label={label} onClick={() => onWord(item)}>
                <span>
                  {label}
                  {settings.showEnglish && <small lang="en" dir="ltr">{english}</small>}
                </span>
                {settings.pictures && <PictureView picture={pictureOf(item.id) ?? picture} />}
              </button>
            )
          })}
          <button type="button" lang="fa" onClick={onAttention}><span>{attention.text}</span>{settings.pictures && <PictureView picture={pictureOf(attention.id)} />}</button>
        </div>
      )}
    </div>
  )
}
