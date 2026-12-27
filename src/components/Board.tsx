import { useEffect, useRef, type CSSProperties } from 'react'
import { folders, items, pictureFor, type Folder, type Item, type Position } from '../data/board'
import {
  favorites, freePlaces, interests, nameButton, showButton, showItem, type Personal, type PersonalButton, type Shown,
} from '../lib/personal'
import { screenOf } from '../lib/screens'
import type { ButtonSize } from '../lib/storage'
import { FitText } from './FitText'
import { PictureView } from './PictureView'

export const home = 'home'

interface Props {
  /** `home`, `favorites` or a folder id. */
  page: string
  /** Which part of the page is showing, from 1. */
  screen: number
  columns: number
  size: ButtonSize
  polite: boolean
  showEnglish: boolean
  personal: Personal
  /** Empty places and the person's own buttons can be pressed to change them. */
  editing: boolean
  onWord: (item: Item) => void
  onPersonal: (button: PersonalButton) => void
  onFolder: (folder: Folder) => void
  onPlace: (place: Position) => void
  onName: () => void
  onStartEditing: () => void
}

const byPlace = (a: { place: Position }, b: { place: Position }) =>
  a.place.row - b.place.row || a.place.column_from_right - b.place.column_from_right

const number = (value: number) => value.toLocaleString('fa')

export function Board(props: Props) {
  const { page, screen, columns, size, polite, showEnglish, personal, editing } = props
  const board = useRef<HTMLElement>(null)
  // Bigger buttons can scroll. Every page starts at the top, so that places stay predictable.
  useEffect(() => {
    if (board.current) board.current.scrollTop = 0
  }, [page, screen])

  const onScreen = (place: Position) => screenOf(place.column_from_right, columns) === screen
  // The page is right to left, so grid column 1 is already the rightmost one.
  const gridPlace = (place: Position) => ({
    gridRow: place.row,
    gridColumn: ((place.column_from_right - 1) % columns) + 1,
  })

  const words = items
    .filter((item) => item.folder === page && onScreen(item.tablet))
    .map((item) => ({ place: item.tablet, item }))
  const own = personal.buttons
    .filter((button) => button.page === page && onScreen(button.place))
    .flatMap((button) => {
      const shown = showButton(button, polite)
      return shown ? [{ place: button.place, button, shown }] : []
    })
  const shownFolders = folders
    .filter((folder) => onScreen(folder.position))
    .sort((a, b) => a.position.column_from_right - b.position.column_from_right)
  const isEmpty = !personal.buttons.some((button) => button.page === page)

  const face = ({ label, hint, english, picture }: Shown) => (
    <>
      <PictureView picture={picture} />
      <span className="label">
        <FitText text={label} />
        {hint && <small className="hint">{hint}</small>}
      </span>
      {showEnglish && english && (
        <small className="hint english" lang="en" dir="ltr">
          {english}
        </small>
      )}
    </>
  )

  return (
    <main
      ref={board}
      className={editing ? 'board editing' : 'board'}
      data-size={size}
      style={{ '--columns': columns } as CSSProperties}
    >
      {[...words, ...own].sort(byPlace).map((entry) => {
        if ('button' in entry) {
          const { button, shown } = entry
          return (
            <button
              key={button.id}
              type="button"
              className="cell own"
              style={{ ...gridPlace(button.place), background: shown.color }}
              aria-label={editing ? `تغییر ${shown.label}` : shown.label}
              onClick={() => props.onPersonal(button)}
            >
              {face(shown)}
            </button>
          )
        }
        const { item } = entry
        const shown = showItem(item, polite)
        const canChange = item.id === nameButton
        return (
          <button
            key={item.id}
            type="button"
            className={canChange ? 'cell own' : 'cell'}
            style={{ ...gridPlace(item.tablet), background: shown.color }}
            aria-label={shown.hint ? `${shown.label} (${shown.hint})` : shown.label}
            disabled={editing && !canChange}
            onClick={() => (editing ? props.onName() : props.onWord(item))}
          >
            {face(shown)}
          </button>
        )
      })}
      {editing &&
        freePlaces(page, personal.buttons)
          .filter(onScreen)
          .map((place) => (
            <button
              key={`${place.row} ${place.column_from_right}`}
              type="button"
              className="cell free"
              style={gridPlace(place)}
              aria-label={`جای خالی، ردیف ${number(place.row)}، ستون ${number(place.column_from_right)}`}
              onClick={() => props.onPlace(place)}
            >
              +
            </button>
          ))}
      {!editing && isEmpty && <Invitation {...props} />}
      {shownFolders.map((folder) => (
        <button
          key={folder.id}
          type="button"
          className={folder.id === interests ? 'cell folder' : 'cell folder in-row'}
          style={gridPlace(folder.position)}
          aria-label={`پوشه ${folder.label}`}
          aria-current={page === folder.id ? 'page' : undefined}
          onClick={() => props.onFolder(folder)}
        >
          {face({
            label: folder.label,
            english: folder.english,
            picture: pictureFor(`folder-${folder.id}`),
            color: '',
          })}
        </button>
      ))}
    </main>
  )
}

const invitations: Record<string, string> = {
  [favorites]: 'کلمه‌ها و جمله‌هایی که زیاد لازم داری، اینجا جمع کن.',
  [interests]: 'این پوشه برای چیزهاییه که دوست داری.',
}

/** Says what the empty places are for, until the first button is there. */
function Invitation({ page, screen, columns, onStartEditing }: Props) {
  if (page === home) return null
  const ownPage = page in invitations
  // In a folder, the free places are columns 6 to 10. Show it where at least three of them are.
  if (screenOf(ownPage ? 1 : 8, columns) !== screen) return null
  const firstShown = (screen - 1) * columns + 1
  const from = ownPage ? 1 : Math.max(6, firstShown) - firstShown + 1
  const to = Math.min(ownPage ? 5 : columns, columns)
  return (
    <div className="invitation" style={{ gridColumn: `${from} / ${to + 1}`, gridRow: page === 'phrases' ? '6 / 8' : '2 / 6' }}>
      <p>{invitations[page] ?? 'اینجا جای دکمه‌های خودته.'}</p>
      <button type="button" className="choice" onClick={onStartEditing}>
        دکمه اضافه کن
      </button>
    </div>
  )
}
