import { useEffect, useState } from 'react'
import { items, pictureFor } from '../data/board'
import { shrinkPhoto } from '../lib/media'
import { ownPicture, type OwnPicture } from '../lib/personal'
import { PictureView } from './PictureView'

/** A new photo, or what is already saved. */
export type PictureDraft = Blob | OwnPicture | undefined

interface Props {
  picture: PictureDraft
  onChange: (picture: PictureDraft) => void
}

/** Every drawing once, named after the first word that uses it. */
const drawings = (() => {
  const seen = new Set<string>()
  return items.filter((item) => {
    const picture = pictureFor(item.id)
    if (!picture || !('file' in picture) || seen.has(picture.file)) return false
    seen.add(picture.file)
    return true
  })
})()

const plain = (text: string) => text.toLowerCase().replace(/[\u200c\s]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک')

export function PicturePicker({ picture, onChange }: Props) {
  const [choosing, setChoosing] = useState(false)
  const [search, setSearch] = useState('')
  const [problem, setProblem] = useState<string>()
  const [address, setAddress] = useState<string>()

  useEffect(() => {
    if (!(picture instanceof Blob)) return
    const made = URL.createObjectURL(picture)
    setAddress(made)
    return () => {
      setAddress(undefined)
      URL.revokeObjectURL(made)
    }
  }, [picture])

  async function takePhoto(file: File | undefined) {
    if (!file) return
    setProblem(undefined)
    try {
      onChange(await shrinkPhoto(file))
      setChoosing(false)
    } catch {
      setProblem('این عکس باز نشد. یه عکس دیگه انتخاب کن.')
    }
  }

  const wanted = plain(search)
  const shown = drawings.filter((item) => plain(item.label).includes(wanted) || plain(item.english).includes(wanted))
  return (
    <fieldset className="field">
      <legend>عکس</legend>
      <div className="choices">
        {picture instanceof Blob
          ? address && <img className="chosen" src={address} alt="عکسی که انتخاب کردی" />
          : picture && (
              <span className="chosen">
                <PictureView picture={ownPicture(picture)} />
              </span>
            )}
        {/* On a phone this offers both the camera and the saved photos. */}
        <label className="choice">
          عکس از دستگاه
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              void takePhoto(event.target.files?.[0])
              // So that choosing the same photo again still counts.
              event.target.value = ''
            }}
          />
        </label>
        <button type="button" className="choice" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
          نقاشی‌های برنامه
        </button>
        {picture && (
          <button type="button" className="choice" onClick={() => onChange(undefined)}>
            بدون عکس
          </button>
        )}
      </div>
      {problem && <p className="detail" role="status">{problem}</p>}
      {choosing && (
        <>
          <input
            type="search"
            className="search"
            dir="auto"
            placeholder="جستجو به فارسی یا انگلیسی"
            aria-label="جستجوی نقاشی"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="drawings">
            {shown.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                onClick={() => {
                  onChange({ of: item.id })
                  setChoosing(false)
                }}
              >
                <PictureView picture={pictureFor(item.id)} />
                <small>{item.label}</small>
              </button>
            ))}
            {shown.length === 0 && <p className="detail">نقاشی‌ای پیدا نشد.</p>}
          </div>
        </>
      )}
    </fieldset>
  )
}
