// The person's own buttons, favorites and name. Words and places are saved in
// localStorage. Photos and recordings are in media.ts, and are named here by key.
import { useSyncExternalStore } from 'react'
import {
  findItem, folders, items, pictureFor, type Item, type Picture, type Position,
} from '../data/board'
import { messageText, newToken, textToken, tokenLabel, type Token } from './grammar'
import { deleteMedia } from './media'
import { read, usableTokens, write } from './storage'

/** Pages that belong to the person alone. */
export const favorites = 'favorites'
export const interests = 'interests'

interface Placed {
  id: string
  /** The folder it is in, or `favorites`. */
  page: string
  place: Position
  /** In «جمله‌ها»: the filter it comes with. See phraseFilters.ts. */
  group?: string
}
/** A word or sentence that the person added. */
export interface OwnButton extends Placed {
  kind: 'own'
  label: string
  /** What it says, when that is more than the label. */
  say?: string
  /** Kept from phase 4, where it chose the color. */
  type?: string
  picture?: OwnPicture
  /** Key of the recording. */
  sound?: string
  /** The text that Mana made the sound for. Missing when the person recorded it. */
  made?: string
}
/** A second button for a word that is already on the board. The first one stays where it is. */
export interface WordButton extends Placed {
  kind: 'word'
  item: string
}
/** A whole message, kept as it was built. */
export interface MessageButton extends Placed {
  kind: 'message'
  tokens: Token[]
}
export type PersonalButton = OwnButton | WordButton | MessageButton
export type OwnPicture =
  /** The picture of a word on the board. */
  | { of: string }
  /** Key of the photo. */
  | { photo: string }

export interface Name {
  text: string
  sound?: string
  /** As on a card. */
  made?: string
}

export interface Personal {
  /** Goes up if this shape ever changes, so that older saved data can be converted. */
  version: 1
  name?: Name
  buttons: PersonalButton[]
}

const key = 'farsi-aac:personal'
const nothing: Personal = { version: 1, buttons: [] }

function load(): Personal {
  const saved = read(key) as Partial<Personal> | null
  if (!saved || !Array.isArray(saved.buttons)) return nothing
  return { ...saved, version: 1, buttons: saved.buttons }
}

// ---------- Reading and changing ----------

let current: Personal | undefined
const listeners = new Set<() => void>()

export const getPersonal = (): Personal => (current ??= load())

/** Reads it again from the device, for another tab's changes and for tests. */
export function reloadPersonal() {
  current = undefined
  for (const listener of listeners) listener()
}

const onStorage = (event: StorageEvent) => {
  if (event.key === key || event.key === null) reloadPersonal()
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

export const usePersonal = () => useSyncExternalStore(subscribe, getPersonal)

/** Always starts from what is saved, so two open tabs can't undo each other. False if it can't be saved. */
export function changePersonal(edit: (personal: Personal) => Personal): boolean {
  const next = edit(load())
  if (!write(key, next)) return false
  current = next
  for (const listener of listeners) listener()
  return true
}

/** The keys of a button's photo and recording. */
export const mediaOf = (button: PersonalButton | undefined) =>
  button?.kind === 'own' ? [button.sound, button.picture && 'photo' in button.picture ? button.picture.photo : undefined] : []

/** Adds a button, or replaces the one with the same id. */
export function saveButton(button: PersonalButton): boolean {
  const old = getPersonal().buttons.find(({ id }) => id === button.id)
  const saved = changePersonal((personal) => {
    const exists = personal.buttons.some(({ id }) => id === button.id)
    return {
      ...personal,
      buttons: exists
        ? personal.buttons.map((other) => (other.id === button.id ? button : other))
        : [...personal.buttons, button],
    }
  })
  if (saved) {
    const kept = mediaOf(button)
    for (const media of mediaOf(old)) if (!kept.includes(media)) void deleteMedia(media)
  }
  return saved
}

export function deleteButton(button: PersonalButton): boolean {
  const saved = changePersonal((personal) => ({
    ...personal,
    buttons: personal.buttons.filter(({ id }) => id !== button.id),
  }))
  if (saved) for (const media of mediaOf(button)) void deleteMedia(media)
  return saved
}

export function saveName(name: Name | undefined): boolean {
  const old = getPersonal().name
  const saved = changePersonal((personal) => ({ ...personal, name }))
  if (saved && old?.sound !== name?.sound) void deleteMedia(old?.sound)
  return saved
}

export const newId = () => `own-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

// ---------- Places ----------

const wordRows = 7
const allColumns = 10
/** Folders keep columns 6 to 10 free for the person. Columns 1 to 5 stay with the word list. */
const firstOwnColumn = 6

const sign = ({ row, column_from_right }: Position) => `${row} ${column_from_right}`
const folderPlaces = new Set(folders.map((folder) => sign(folder.position)))

/** Where a new button can go. Home is full, so it has none. */
export function freePlaces(page: string, buttons: PersonalButton[]): Position[] {
  if (page === 'home') return []
  const first = page === favorites || page === interests ? 1 : firstOwnColumn
  const taken = new Set([
    ...folderPlaces,
    ...items.filter((item) => item.folder === page).map((item) => sign(item.tablet)),
    ...buttons.filter((button) => button.page === page).map((button) => sign(button.place)),
  ])
  const places: Position[] = []
  for (let row = 1; row <= wordRows; row++) {
    for (let column = first; column <= allColumns; column++) {
      const place = { row, column_from_right: column }
      if (!taken.has(sign(place))) places.push(place)
    }
  }
  return places
}

// ---------- What a button shows and adds ----------

export const spokenText = (button: OwnButton) => button.say || button.label

export type ShownPicture = Picture | { photo: string } | undefined
export const ownPicture = (picture: OwnPicture | undefined): ShownPicture =>
  picture && ('of' in picture ? pictureFor(picture.of) : picture)

const findOwn = (id: string) =>
  getPersonal().buttons.find((button): button is OwnButton => button.id === id && button.kind === 'own')

export const tokenPicture = (token: Token): ShownPicture =>
  token.kind === 'text' ? ownPicture(findOwn(token.id)?.picture) : pictureFor(token.id)

export interface Shown {
  label: string
  hint?: string | null
  english?: string
  picture: ShownPicture
}

/** Undefined when a later word list no longer has the word. It stays saved, in case the word returns. */
export function showButton(button: PersonalButton, polite: boolean): Shown | undefined {
  if (button.kind === 'own') {
    return { label: button.label, picture: ownPicture(button.picture) }
  }
  if (button.kind === 'word') {
    const item = findItem(button.item)
    return item && showItem(item, polite)
  }
  const tokens = usableTokens(button.tokens)
  if (tokens.length === 0) return undefined
  return {
    label: messageText(tokens, tokenLabel),
    picture: tokens.map(tokenPicture).find(Boolean),
  }
}

/** «من … هستم», with the person's name in it once they have set one. */
export const nameButton = 'phrase-39'

/** «من مکس هستم»: three words, so the verb can change too. */
export const nameSentence = (name: string, polite: boolean): Token[] => [
  newToken(findItem('home-i')!, [], polite),
  textToken('name', name),
  newToken(findItem('home-verb-be')!, [], polite),
]

export function showItem(item: Item, polite: boolean): Shown {
  const name = item.id === nameButton ? getPersonal().name?.text : undefined
  return {
    label: name ? item.label.replace('…', name) : (polite && item.label_polite) || item.label,
    hint: item.label_hint,
    english: item.english,
    picture: pictureFor(item.id),
  }
}
