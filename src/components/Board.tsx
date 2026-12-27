import { colorFor, folders, items, type Folder, type Item, type Position } from '../data/board'
import { FitText } from './FitText'
import { PictureView } from './PictureView'

export const home = 'home'
/** A phone shows half of the ten tablet columns at a time. */
const phoneColumns = 5

interface Props {
  /** 'home' or a folder id. */
  page: string
  /** Which half to show on a phone: 1 or 2. */
  screen: number
  isPhone: boolean
  polite: boolean
  showEnglish: boolean
  onWord: (item: Item) => void
  onFolder: (folder: Folder) => void
}

const byPlace = (a: Position, b: Position) =>
  a.row - b.row || a.column_from_right - b.column_from_right

export function Board(props: Props) {
  const { page, screen, isPhone, polite, showEnglish } = props

  const onScreen = (place: Position) =>
    !isPhone || Math.ceil(place.column_from_right / phoneColumns) === screen
  // The page is right to left, so grid column 1 is already the rightmost one.
  const gridPlace = (place: Position) => ({
    gridRow: place.row,
    gridColumn: isPhone ? ((place.column_from_right - 1) % phoneColumns) + 1 : place.column_from_right,
  })

  const words = items
    .filter((item) => item.folder === page && onScreen(item.tablet))
    .sort((a, b) => byPlace(a.tablet, b.tablet))
  // Folders keep their places on every page.
  const shownFolders = folders
    .filter((folder) => onScreen(folder.position))
    .sort((a, b) => byPlace(a.position, b.position))

  return (
    <main className="board">
      {words.map((item) => {
        const label = (polite && item.label_polite) || item.label
        return (
          <button
            key={item.id}
            type="button"
            className="cell"
            style={{ ...gridPlace(item.tablet), background: colorFor(item.type) }}
            aria-label={item.label_hint ? `${label} (${item.label_hint})` : label}
            onClick={() => props.onWord(item)}
          >
            <PictureView id={item.id} />
            <span className="label">
              <FitText text={label} />
              {item.label_hint && <small className="hint">{item.label_hint}</small>}
            </span>
            {showEnglish && (
              <small className="hint english" lang="en" dir="ltr">
                {item.english}
              </small>
            )}
          </button>
        )
      })}
      {page === 'interests' && screen === 1 && (
        <p className="empty">این پوشه برای علاقه‌های توئه. دکمه‌هاش بعداً اضافه می‌شن.</p>
      )}
      {shownFolders.map((folder) => (
        <button
          key={folder.id}
          type="button"
          className="cell folder"
          style={gridPlace(folder.position)}
          aria-label={`پوشه ${folder.label}`}
          aria-current={page === folder.id ? 'page' : undefined}
          onClick={() => props.onFolder(folder)}
        >
          <PictureView id={`folder-${folder.id}`} />
          <span className="label">
            <FitText text={folder.label} />
          </span>
          {showEnglish && (
            <small className="hint english" lang="en" dir="ltr">
              {folder.english}
            </small>
          )}
        </button>
      ))}
    </main>
  )
}
