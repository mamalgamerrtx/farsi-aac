import { pictureFor } from '../data/board'

/** The picture for a word, or nothing: a missing picture beats a misleading one. */
export function PictureView({ id }: { id: string }) {
  const picture = pictureFor(id)
  if (!picture) return null
  if ('glyph' in picture) {
    return (
      <span className="picture glyph" aria-hidden="true">
        {picture.glyph}
      </span>
    )
  }
  if ('swatch' in picture) {
    return (
      <span className="picture" aria-hidden="true">
        <svg viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="28" fill={picture.swatch} stroke="#55595f" strokeWidth="2" />
        </svg>
      </span>
    )
  }
  return (
    <span className="picture" aria-hidden="true">
      <img
        src={`${import.meta.env.BASE_URL}symbols/${picture.file}`}
        className={picture.mirror ? 'mirror' : undefined}
        alt=""
        draggable={false}
      />
    </span>
  )
}
