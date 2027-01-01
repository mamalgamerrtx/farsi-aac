// The backup: everything the person made, in one file that stays with them. Nothing is
// sent anywhere. bringBack.ts puts it back.
//
// The file starts with a word that says what it is, then the length and the checksum of a
// list, then the list, then the photos and recordings one after the other. The list has
// their sizes and checksums, so a file that was cut off or changed is always noticed. They
// are read one at a time, because a phone may not have the memory for all of them at once.
//
// A file can come from anyone, so nothing in it is trusted: only what this file knows
// is taken over, field by field.
import type { Person, Position, VerbForm } from '../data/board'
import { textToken, type Token } from './grammar'
import { getHistory, pastFeelings, reloadHistory, type Said } from './history'
import { findMedia } from './media'
import { getPersonal, mediaOf, reloadPersonal, type Name, type OwnButton, type OwnPicture, type PersonalButton } from './personal'
import { defaultSettings, loadSettings, type Settings } from './storage'

export interface Backup {
  /** When it was made, in milliseconds since 1970. */
  made: number
  name?: Name
  buttons: PersonalButton[]
  /** Cards that this version of the app can't read. */
  unknown: number
  settings: Partial<Settings>
  /** Only when the person chose to have it in there. */
  history?: Said[]
  /** The history of «حس من». It goes with the other one. */
  feelings?: Said[]
  /** The photos and recordings by key. Each is a piece of the file, and is read only when it is needed. */
  media: Map<string, Blob>
}

export type BackupTrouble =
  /** Not a backup of this app. */
  | 'other'
  /** Cut off or changed. */
  | 'damaged'
  /** Made by a newer version of the app. */
  | 'newer'
  /** The device can't open the file. */
  | 'unreadable'
  | 'full'
  /** No category has room for more cards. */
  | 'crowded'
  /** Another tab changed the cards in the meantime. */
  | 'changed'
  | 'failed'

export class BackupError extends Error {
  kind: BackupTrouble
  constructor(kind: BackupTrouble) {
    super(kind)
    this.kind = kind
  }
}

export type Progress = (done: number, all: number) => void

const opening = 'gooya-backup'
/** Goes up when an older app could no longer read the file rightly. */
const format = 1
/** The opening, four bytes for the length of the list, and its checksum. */
const listAt = opening.length + 4 + 32
const longestList = 30_000_000
const longestText = 100_000

interface MediaEntry {
  key: string
  type: string
  size: number
  sum: string
}

// ---------- Checksums and kinds ----------

const checksum = async (data: ArrayBuffer | Uint8Array<ArrayBuffer>) => new Uint8Array(await crypto.subtle.digest('SHA-256', data))
const hex = (bytes: Uint8Array) => [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')

/** The size of a JPEG picture is in one of the first parts of the file. */
function jpegSides(view: DataView): [number, number] | undefined {
  for (let at = 2; at + 9 < view.byteLength && view.getUint8(at) === 0xff; at += 2 + view.getUint16(at + 2)) {
    const part = view.getUint8(at + 1)
    if (part >= 0xc0 && part <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(part)) return [view.getUint16(at + 5), view.getUint16(at + 7)]
  }
  return undefined
}

/**
 * What the app itself saves: see shrinkPhoto in media.ts and toWav in recorder.ts. Anything
 * else could be too much for a phone, and one bad card would then stop the whole board.
 */
const kinds: Record<string, { most: number; fits: (view: DataView) => boolean }> = {
  'image/jpeg': {
    most: 3_000_000,
    fits: (view) => {
      const sides = view.byteLength > 4 && view.getUint16(0) === 0xffd8 && jpegSides(view)
      return !!sides && sides.every((side) => side > 0 && side <= 2000)
    },
  },
  'audio/wav': {
    most: 5_000_000,
    fits: (view) =>
      view.byteLength > 44 &&
      view.getUint32(0) === 0x52494646 && // RIFF
      view.getUint32(8) === 0x57415645 && // WAVE
      view.getUint16(20, true) === 1 &&
      [1, 2].includes(view.getUint16(22, true)) &&
      view.getUint32(24, true) >= 8000 && view.getUint32(24, true) <= 48000,
  },
}
const isKind = (type: string, data: ArrayBuffer) =>
  Object.hasOwn(kinds, type) && data.byteLength <= kinds[type]!.most && kinds[type]!.fits(new DataView(data))

// ---------- Making one ----------

export interface MadeBackup {
  file: File
  cards: number
  name?: string
  messages: number
  feelings: number
  /** Photos and recordings that were no longer on the device. */
  gone: number
  /** Cards that can't be read back. It should never happen, and if it does, the person has to know. */
  leftOut: number
}

const twoDigits = (value: number) => String(value).padStart(2, '0')
function fileName(now: Date) {
  return `gooya-backup-${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}.gooya`
}

export async function makeBackup(withHistory: boolean, onProgress: Progress = () => {}): Promise<MadeBackup> {
  // What is really saved, also by another tab.
  reloadPersonal()
  reloadHistory()
  pastFeelings.reload()
  const { name, buttons } = getPersonal()
  const history = withHistory ? getHistory() : undefined
  const feelings = withHistory ? pastFeelings.get() : undefined
  const keys = [...new Set([name?.sound, ...buttons.flatMap(mediaOf)])].filter((key) => key !== undefined)
  const list: MediaEntry[] = []
  const pieces: Blob[] = []
  const gone = new Set<string>()
  // Each one is read twice: once to put it in, and once to see that the file can be read back.
  const all = keys.length * 2
  for (const [i, key] of keys.entries()) {
    onProgress(i, all)
    const blob = await findMedia(key).catch(() => {
      throw new BackupError('failed')
    })
    const data = await blob?.arrayBuffer()
    if (blob && data && isKind(blob.type, data)) {
      list.push({ key, type: blob.type, size: data.byteLength, sum: hex(await checksum(data)) })
      pieces.push(blob)
    } else gone.add(key)
  }
  const kept = (key: string | undefined) => (key && !gone.has(key) ? key : undefined)
  const made = new Date()
  const text = JSON.stringify({
    format,
    app: __APP_VERSION__,
    made: made.getTime(),
    name: name && { ...name, sound: kept(name.sound) },
    buttons: buttons.map((button) => {
      if (button.kind !== 'own') return button
      const photo = button.picture && 'photo' in button.picture ? kept(button.picture.photo) : undefined
      return { ...button, sound: kept(button.sound), picture: button.picture && 'photo' in button.picture ? photo && { photo } : button.picture }
    }),
    settings: loadSettings(),
    history,
    feelings,
    media: list,
  })
  const bytes = new TextEncoder().encode(text)
  const length = new DataView(new ArrayBuffer(4))
  length.setUint32(0, bytes.length)
  // No type that a phone would try to open by itself.
  const file = new File([opening, length, await checksum(bytes), bytes, ...pieces], fileName(made), { type: 'application/octet-stream' })
  // A backup that can't be brought back is worse than none, so it is tried right away.
  const back = await readBackup(file, (done) => onProgress(keys.length + done, all))
  return { file, cards: back.buttons.length, name: back.name?.text, messages: back.history?.length ?? 0, feelings: back.feelings?.length ?? 0, gone: gone.size, leftOut: back.unknown }
}

// ---------- Reading one ----------

/** Reads and checks the whole file. Changes nothing on the device. */
export async function readBackup(file: Blob, onProgress: Progress = () => {}): Promise<Backup> {
  const read = (from: number, to: number) =>
    file.slice(from, to).arrayBuffer().catch(() => {
      throw new BackupError('unreadable')
    })
  const start = new DataView(await read(0, listAt))
  const word = String.fromCharCode(...new Uint8Array(start.buffer, 0, Math.min(opening.length, start.byteLength)))
  if (word !== opening) throw new BackupError('other')
  if (start.byteLength < listAt) throw new BackupError('damaged')
  const length = start.getUint32(opening.length)
  if (length > longestList || listAt + length > file.size) throw new BackupError('damaged')
  const bytes = await read(listAt, listAt + length)
  if (hex(await checksum(bytes)) !== hex(new Uint8Array(start.buffer, opening.length + 4, 32))) throw new BackupError('damaged')

  const saved = object(parse(new TextDecoder().decode(bytes)))
  if (!Number.isInteger(saved.format)) throw new BackupError('damaged')
  if ((saved.format as number) > format) throw new BackupError('newer')

  const entries = array(saved.media).map(cleanEntry)
  const media = new Map<string, Blob>()
  let at = listAt + length
  for (const entry of entries) {
    if (!entry || media.has(entry.key)) throw new BackupError('damaged')
    media.set(entry.key, file.slice(at, at + entry.size, entry.type))
    at += entry.size
  }
  if (at !== file.size) throw new BackupError('damaged')
  for (const [i, entry] of entries.entries()) {
    onProgress(i, entries.length)
    const data = await media.get(entry!.key)!.arrayBuffer().catch(() => {
      throw new BackupError('unreadable')
    })
    if (hex(await checksum(data)) !== entry!.sum || !isKind(entry!.type, data)) throw new BackupError('damaged')
  }

  const has = (key: unknown) => (typeof key === 'string' && media.has(key) ? key : undefined)
  const isPhoto = (key: string) => media.get(key)!.type.startsWith('image/')
  const sound = (key: unknown) => (has(key) && !isPhoto(key as string) ? (key as string) : undefined)
  const photo = (key: unknown) => (has(key) && isPhoto(key as string) ? (key as string) : undefined)
  const buttons = array(saved.buttons).map((button) => cleanButton(button, sound, photo))
  const name = object(saved.name)
  const nameText = text(name.text, 200)
  return {
    made: isTime(saved.made) ? saved.made : 0,
    name: nameText ? whole<Name>()({ text: nameText, sound: sound(name.sound), made: sound(name.sound) && text(name.made, 200) }) : undefined,
    buttons: buttons.filter((button) => button !== undefined),
    unknown: buttons.filter((button) => button === undefined).length,
    settings: cleanSettings(object(saved.settings)),
    history: cleanHistory(saved.history),
    feelings: cleanHistory(saved.feelings),
    media,
  }
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json)
  } catch {
    throw new BackupError('damaged')
  }
}

// ---------- Taking over only what is known ----------

type Fields = Record<string, unknown>
const object = (value: unknown): Fields => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Fields) : {})
const array = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const text = (value: unknown, most: number) => (typeof value === 'string' && value.trim() && value.length <= most ? value : undefined)
const oneOf = <T extends string>(options: readonly T[], value: unknown) => options.find((option) => option === value)
/** Names of words, cards and files. Never one that every object in JavaScript already has. */
const isId = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{1,200}$/.test(value) && !(value in {})
/** Up to the year 2096. Beyond a certain number, a time can no longer be shown. */
const isTime = (value: unknown): value is number => typeof value === 'number' && value > 0 && value < 4e12

const people = ['I', 'you', 'he_she', 'we', 'you_plural', 'they'] as const satisfies Person[]
const forms = ['present', 'that_form', 'past', 'command'] as const satisfies VerbForm[]
/** Every setting that is more than on or off. A missing one doesn't compile. */
const choices: { [Key in keyof Settings as Settings[Key] extends boolean ? never : Key]: Record<Extract<Settings[Key], string>, true> } = {
  language: { fa: true, en: true },
  opensForms: { hold: true, tap: true },
  hold: { fast: true, normal: true, slow: true, slowest: true, off: true },
  shakeStrength: { gentle: true, normal: true, hard: true },
  tiltSize: { small: true, normal: true, big: true },
  size: { normal: true, large: true, largest: true },
  letters: { standard: true, alphabet: true },
}

function cleanEntry(value: unknown): MediaEntry | undefined {
  const { key, type, size, sum } = object(value)
  if (!isId(key) || typeof type !== 'string' || !Object.hasOwn(kinds, type)) return undefined
  if (!Number.isInteger(size) || (size as number) < 1 || (size as number) > kinds[type]!.most) return undefined
  return typeof sum === 'string' ? { key, type, size: size as number, sum } : undefined
}

function cleanToken(value: unknown): Token | undefined {
  const token = object(value)
  if (!isId(token.id)) return undefined
  if (token.kind === 'text') {
    const words = text(token.text, longestText)
    return words ? textToken(token.id, words) : undefined
  }
  if (token.kind === 'word') return { kind: 'word', id: token.id, polite: token.polite === true }
  if (token.kind !== 'verb' || !isId(token.verb)) return undefined
  const [form, person] = [oneOf(forms, token.form), oneOf(people, token.person)]
  if (!form || !person) return undefined
  const [startForm, startPerson] = [oneOf(forms, token.startForm) ?? form, oneOf(people, token.startPerson) ?? person]
  return { kind: 'verb', id: token.id, verb: token.verb, form, negative: token.negative === true, person, startForm, startPerson }
}

/** All of them, or undefined: a sentence without one of its words could mean the opposite. */
function cleanTokens(value: unknown): Token[] | undefined {
  const tokens = array(value).map(cleanToken)
  return tokens.length > 0 && tokens.every((token) => token !== undefined) ? tokens : undefined
}

/** Doesn't compile when a field is missing here. A new one would never get into a backup, and nobody would notice. */
const whole = <Whole>() => <Part extends Whole & Record<keyof Whole, unknown>>(part: Part): Whole => part

type KeyOf = (key: unknown) => string | undefined

function cleanButton(value: unknown, sound: KeyOf, photo: KeyOf): PersonalButton | undefined {
  const button = object(value)
  const place = object(button.place) as unknown as Position
  if (!isId(button.id)) return undefined
  const base = {
    id: button.id,
    // Whether they exist here is up to bringBack.ts, which finds another place if they don't.
    page: isId(button.page) ? button.page : '',
    place: { row: Number(place.row) || 0, column_from_right: Number(place.column_from_right) || 0 },
    group: isId(button.group) ? button.group : undefined,
  }
  if (button.kind === 'word') return isId(button.item) ? { ...base, kind: 'word', item: button.item } : undefined
  if (button.kind === 'message') {
    const tokens = cleanTokens(button.tokens)
    return tokens && { ...base, kind: 'message', tokens }
  }
  const label = text(button.label, 500)
  if (button.kind !== 'own' || !label) return undefined
  const { of, photo: photoKey } = object(button.picture)
  const picture: OwnPicture | undefined = isId(of) ? { of } : photo(photoKey) ? { photo: photo(photoKey)! } : undefined
  return whole<OwnButton>()({ ...base, kind: 'own', label, say: text(button.say, longestText), type: text(button.type, 50), picture, sound: sound(button.sound), made: sound(button.sound) && text(button.made, longestText) })
}

function cleanSaid(value: unknown): Said | undefined {
  const { id, at, tokens, aloud } = object(value)
  const words = cleanTokens(tokens)
  return isId(id) && isTime(at) && words ? { id, at, tokens: words, aloud: aloud === true } : undefined
}

const cleanHistory = (saved: unknown) => (Array.isArray(saved) ? saved.map(cleanSaid).filter((said) => said !== undefined) : undefined)

function cleanSettings(saved: Fields): Partial<Settings> {
  const known = Object.entries(defaultSettings).filter(([key, start]) =>
    typeof start === 'boolean' ? typeof saved[key] === 'boolean' : typeof saved[key] === 'string' && Object.hasOwn(choices[key as keyof typeof choices], saved[key]))
  return Object.fromEntries(known.map(([key]) => [key, saved[key]]))
}
