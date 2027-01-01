// Puts a backup back. It only adds: what is on the device stays as it is, and with any
// problem halfway nothing has changed.
import { categories, categoryOfPage, mine } from '../data/categories'
import { BackupError, type Backup, type Progress } from './backup'
import { addToHistory, getHistory, newToHistory, pastFeelings, reloadHistory, type Said } from './history'
import { askToKeep, deleteMedia, putMedia } from './media'
import { nextPlace } from './pages'
import {
  changePersonal, freePlaces, getPersonal, mediaOf, reloadPersonal, showButton, type Name, type OwnPicture, type Personal, type PersonalButton,
} from './personal'
import { read, write } from './storage'

export interface Plan {
  /** Cards to add, each with its place on this device. */
  add: PersonalButton[]
  /** How many of those are another version of a card that is here. Both stay. */
  versions: number
  /** Cards that are here already, just the same. */
  same: number
  /** Cards to add with a word that this version of the app doesn't have. They wait until it does. */
  hidden: number
  /** Cards that this version of the app can't read. */
  unknown: number
  /** The name to save, when there is none here yet or it had no recording. */
  name?: Name
  /** There is another name here, and it stays. */
  keepsName: boolean
  history: Said[]
  feelings: Said[]
  /** Which photos and recordings to save, and under which key. */
  media: { from: string; to: string }[]
}

/** A short number for a text. Two versions of a card get two, and the same version always the same. */
function mark(content: string): string {
  let sum = 0xcbf29ce484222325n
  for (const byte of new TextEncoder().encode(content)) sum = BigInt.asUintN(64, (sum ^ BigInt(byte)) * 0x100000001b3n)
  return sum.toString(36)
}

/** What a card is, without where it is. */
function content(button: PersonalButton): string {
  if (button.kind === 'word') return JSON.stringify(['word', button.item])
  if (button.kind === 'message') return JSON.stringify(['message', button.tokens.map((token) => Object.entries(token).sort(([a], [b]) => (a < b ? -1 : 1)))])
  const { label, say, picture, sound } = button
  return JSON.stringify(['own', label, say, picture && ('of' in picture ? ['of', picture.of] : ['photo', picture.photo]), sound])
}

/** Its own place if that is free here, then its own category, then «کارت‌های من», then anywhere. */
function placeFor({ page, place }: PersonalButton, buttons: PersonalButton[]) {
  const own = categoryOfPage(page)
  const isFree = ({ row, column_from_right }: typeof place) => row === place.row && column_from_right === place.column_from_right
  if (own && freePlaces(page, buttons).some(isFree)) return { page, place }
  for (const id of [...(own ? [own.id] : []), mine, ...categories.map((category) => category.id)]) {
    const next = nextPlace(id, buttons)
    if (next) return next
  }
  return undefined
}

const newKey = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

/** What bringing it back would do. Changes nothing. */
export function planOf(backup: Backup, personal: Personal = getPersonal(), history: Said[] = getHistory(), feelings: Said[] = pastFeelings.get()): Plan {
  const here = new Map(personal.buttons.map((button) => [button.id, button]))
  const all = [...personal.buttons]
  const add: PersonalButton[] = []
  const media: Plan['media'] = []
  let [versions, same] = [0, 0]

  // Two cards never share a photo or a recording, because it goes when its card is deleted.
  const taken = new Set([personal.name?.sound, ...personal.buttons.flatMap(mediaOf)])
  function keep(from: string | undefined): string | undefined {
    if (!from) return undefined
    const to = taken.has(from) ? newKey() : from
    taken.add(to)
    media.push({ from, to })
    return to
  }

  for (const button of backup.buttons) {
    const old = here.get(button.id)
    if (old && content(old) === content(button)) {
      same++
      continue
    }
    // The other version of a card gets a name of its own, so that it is known the next time.
    const id = old ? `${button.id}-${mark(content(button))}` : button.id
    if (here.has(id)) {
      same++
      continue
    }
    const place = placeFor(button, all)
    if (!place) throw new BackupError('crowded')
    let added: PersonalButton = { ...button, ...place, id }
    if (added.kind === 'own') {
      const picture: OwnPicture | undefined = added.picture && 'photo' in added.picture ? { photo: keep(added.picture.photo)! } : added.picture
      added = { ...added, picture, sound: keep(added.sound) }
    }
    if (old) versions++
    here.set(id, button)
    all.push(added)
    add.push(added)
  }

  let name: Name | undefined
  const mineNow = personal.name
  if (backup.name && (!mineNow || (mineNow.text === backup.name.text && !mineNow.sound && backup.name.sound))) {
    name = { ...backup.name, sound: keep(backup.name.sound) }
  }
  return {
    add,
    versions,
    same,
    hidden: add.filter((button) => !showButton(button, false)).length,
    unknown: backup.unknown,
    name,
    keepsName: !!backup.name && !!mineNow && mineNow.text !== backup.name.text,
    history: newToHistory(history, backup.history ?? []),
    feelings: newToHistory(feelings, backup.feelings ?? []),
    media,
  }
}

// ---------- Doing it ----------

/** The keys of what is being saved, in case the app is closed halfway. */
const startedKey = 'farsi-aac:bringing-back'
const anHour = 60 * 60 * 1000

/** Deletes what a stop halfway left behind. No card uses it, so nobody would ever find it. */
export async function tidyAfterStop(olderThan = anHour) {
  const started = read(startedKey) as { at?: number; keys?: string[] } | null
  // A younger one may be another tab that is still busy.
  if (!started || !Array.isArray(started.keys) || Date.now() - (started.at ?? 0) < olderThan) return
  const { name, buttons } = getPersonal()
  const used = new Set([name?.sound, ...buttons.flatMap(mediaOf)])
  for (const key of started.keys) if (!used.has(key)) await deleteMedia(key)
  write(startedKey, null)
}

/** Adds everything of the plan, or throws and has added nothing. */
export async function bringBack(backup: Backup, onProgress: Progress = () => {}): Promise<Plan> {
  await tidyAfterStop(0)
  reloadPersonal()
  reloadHistory()
  pastFeelings.reload()
  const before = getPersonal()
  const plan = planOf(backup)
  if (!write(startedKey, { at: Date.now(), keys: plan.media.map(({ to }) => to) })) throw new BackupError('full')
  try {
    // First the photos and recordings. Until the cards are saved, nobody sees them.
    for (const [i, { from, to }] of plan.media.entries()) {
      onProgress(i, plan.media.length)
      const piece = backup.media.get(from)!
      const data = await piece.arrayBuffer().catch(() => {
        throw new BackupError('unreadable')
      })
      await putMedia(to, piece.type, data)
    }
    // From here on nothing waits, so nothing can come in between.
    reloadPersonal()
    if (JSON.stringify(getPersonal()) !== JSON.stringify(before)) throw new BackupError('changed')
    const saved = changePersonal((personal) => ({
      ...personal,
      name: plan.name ?? personal.name,
      buttons: [...personal.buttons, ...plan.add],
    }))
    if (!saved) throw new BackupError('full')
    const feelingsBefore = pastFeelings.get()
    if (
      (plan.feelings.length > 0 && !pastFeelings.addAll(plan.feelings)) ||
      (plan.history.length > 0 && !addToHistory(plan.history))
    ) {
      if (pastFeelings.get() !== feelingsBefore) pastFeelings.put(feelingsBefore)
      changePersonal(() => before)
      throw new BackupError('full')
    }
  } catch (error) {
    for (const { to } of plan.media) await deleteMedia(to)
    if (error instanceof BackupError) throw error
    throw new BackupError((error as DOMException | null)?.name === 'QuotaExceededError' ? 'full' : 'failed')
  } finally {
    write(startedKey, null)
  }
  askToKeep()
  return plan
}
