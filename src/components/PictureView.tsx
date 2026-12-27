import { useEffect, useState } from 'react'
import { photoAddress } from '../lib/media'
import type { ShownPicture } from '../lib/personal'

/** The picture of a button, or nothing: a missing picture beats a misleading one. */
export function PictureView({ picture }: { picture: ShownPicture }) {
  if (!picture) return null
  if ('photo' in picture) return <Photo photo={picture.photo} />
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
        className={picture.mirror ? 'drawing mirror' : 'drawing'}
        alt=""
        draggable={false}
      />
    </span>
  )
}

/** A photo from this device. If it is gone, the button still shows its word. */
function Photo({ photo }: { photo: string }) {
  const [address, setAddress] = useState<string>()
  useEffect(() => {
    let shown = true
    photoAddress(photo).then(
      (found) => shown && setAddress(found),
      () => shown && setAddress(undefined),
    )
    return () => {
      shown = false
    }
  }, [photo])
  if (!address) return null
  return (
    <span className="picture" aria-hidden="true">
      <img src={address} alt="" draggable={false} />
    </span>
  )
}
