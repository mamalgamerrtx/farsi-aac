import { beforeEach, expect, it, vi } from 'vitest'
import { items } from '../data/board'
import { BackupError, makeBackup, readBackup, type BackupTrouble } from './backup'
import { bringBack, planOf, tidyAfterStop } from './bringBack'
import { getHistory, mostToKeep, reloadHistory, remember, type Said } from './history'
import { getPersonal, reloadPersonal, saveButton, saveName, type OwnButton, type PersonalButton } from './personal'
import { toWav } from './recorder'
import { defaultSettings, write } from './storage'

/** Stands in for the photos and recordings of one device. */
const media = vi.hoisted(() => ({ saved: new Map<string, Blob>(), room: Infinity }))
vi.mock('./media', () => ({
  findMedia: vi.fn(async (key: string) => media.saved.get(key)),
  putMedia: vi.fn(async (key: string, type: string, data: ArrayBuffer) => {
    if (media.saved.size >= media.room) throw new DOMException('Full', 'QuotaExceededError')
    media.saved.set(key, new Blob([data], { type }))
  }),
  deleteMedia: vi.fn(async (key: string | undefined) => void media.saved.delete(key!)),
  askToKeep: vi.fn(),
}))

/** The beginning of a real JPEG of 480 by 360, and something to tell two of them apart. */
const photo = (mark = 1, [high, wide] = [360, 480]) =>
  new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, high >> 8, high & 255, wide >> 8, wide & 255, 1, 1, 0x11, 0, 0xff, 0xd9, mark])], { type: 'image/jpeg' })
const sound = (level = 0.5) => toWav(new Float32Array(50).fill(level))
const bytesOf = async (blob: Blob | undefined) => [...new Uint8Array(await blob!.arrayBuffer())]

const dog: OwnButton = {
  kind: 'own', id: 'own-dog', page: 'things', place: { row: 1, column_from_right: 6 }, label: 'سگم', say: 'سگم رو بیار',
  picture: { photo: 'photo-1' }, sound: 'sound-1',
}
const water: PersonalButton = { kind: 'word', id: 'own-water', page: 'favorites', place: { row: 1, column_from_right: 1 }, item: 'food-water' }
const sentence: PersonalButton = {
  kind: 'message', id: 'own-message', page: 'favorites', place: { row: 1, column_from_right: 2 },
  tokens: [
    { kind: 'word', id: 'home-i', polite: false },
    { kind: 'text', id: 'typed', text: 'پیتزا' },
    { kind: 'verb', id: 'home-verb-want', verb: 'want', form: 'present', negative: true, person: 'I', startForm: 'present', startPerson: 'I' },
  ],
}

function emptyDevice() {
  localStorage.clear()
  media.saved.clear()
  media.room = Infinity
  reloadPersonal()
  reloadHistory()
}
function fill() {
  media.saved.set('photo-1', photo()).set('sound-1', sound()).set('sound-me', sound(0.2))
  for (const button of [dog, water, sentence]) saveButton(button)
  saveName({ text: 'مکس', sound: 'sound-me', made: 'مکس' })
  remember([{ kind: 'text', id: 'typed', text: 'سلام' }], true, 1_700_000_000_000)
}
const everything = () => JSON.stringify([{ ...localStorage }, [...media.saved.keys()].sort()])

beforeEach(emptyDevice)

/** The file with other contents in its list, but right checksums, like someone who knows how could make it. */
async function changed(file: Blob, edit: (list: Record<string, any>) => void, more: BlobPart[] = []) {
  const start = new DataView(await file.slice(0, 48).arrayBuffer())
  const end = 48 + start.getUint32(12)
  const list = JSON.parse(await file.slice(48, end).text())
  edit(list)
  const bytes = new TextEncoder().encode(JSON.stringify(list))
  const length = new DataView(new ArrayBuffer(4))
  length.setUint32(0, bytes.length)
  return new Blob(['gooya-backup', length, await crypto.subtle.digest('SHA-256', bytes), bytes, file.slice(end), ...more])
}
const troubleWith = (file: Blob): Promise<BackupTrouble | 'none'> =>
  readBackup(file).then(() => 'none' as const, (error: BackupError) => error.kind)

it('brings everything back on an empty device, just as it was', async () => {
  fill()
  write('farsi-aac:settings', { dark: true, size: 'large', opensForms: 'tap', hold: 'slowest' })
  const before = { personal: getPersonal(), history: getHistory(), media: await Promise.all([...media.saved].map(async ([key, blob]) => [key, blob.type, await bytesOf(blob)])) }
  const { file, cards, messages, gone, leftOut } = await makeBackup(true)
  expect([cards, messages, gone, leftOut]).toEqual([3, 1, 0, 0])
  expect(file.name).toMatch(/^gooya-backup-\d{4}-\d\d-\d\d\.gooya$/)

  emptyDevice()
  const backup = await readBackup(file)
  expect(backup.settings).toEqual({ ...defaultSettings, dark: true, size: 'large', opensForms: 'tap', hold: 'slowest' })
  await bringBack(backup)
  // Also after the app is opened again.
  reloadPersonal()
  reloadHistory()
  expect(getPersonal()).toEqual(before.personal)
  expect(getHistory()).toEqual(before.history)
  expect(await Promise.all([...media.saved].map(async ([key, blob]) => [key, blob.type, await bytesOf(blob)]))).toEqual(before.media)
})

it('leaves the history out unless it was asked for', async () => {
  fill()
  const { file, messages } = await makeBackup(false)
  expect(messages).toBe(0)
  expect(await file.text()).not.toContain('سلام')
  expect((await readBackup(file)).history).toBeUndefined()
})

it('adds nothing the second time', async () => {
  fill()
  const { file } = await makeBackup(true)
  for (const start of [() => {}, emptyDevice]) {
    start()
    await bringBack(await readBackup(file))
    const once = everything()
    const plan = await bringBack(await readBackup(file))
    expect([plan.add, plan.same, plan.name, plan.history]).toEqual([[], 3, undefined, []])
    expect(everything()).toBe(once)
  }
})

it('never replaces what is on the device', async () => {
  fill()
  const { file } = await makeBackup(true)
  // The card was changed since, another one took a place, and there is another name.
  emptyDevice()
  media.saved.set('sound-1', sound(0.9))
  const newer: OwnButton = { ...dog, label: 'سگ من', picture: undefined }
  const other: OwnButton = { ...dog, id: 'own-other', page: 'favorites', place: water.place, picture: undefined, sound: undefined }
  saveButton(newer)
  saveButton(other)
  saveName({ text: 'سارا' })
  const kept = await bytesOf(media.saved.get('sound-1'))

  const plan = await bringBack(await readBackup(file))
  expect([plan.add.length, plan.versions, plan.keepsName]).toEqual([3, 1, true])
  const { name, buttons } = getPersonal()
  expect(name).toEqual({ text: 'سارا' })
  expect(buttons.slice(0, 2)).toEqual([newer, other])
  expect(await bytesOf(media.saved.get('sound-1'))).toEqual(kept)
  // The older version has its own recording, or deleting one card would silence the other.
  const older = buttons[2] as OwnButton
  expect(older).toMatchObject({ label: 'سگم', picture: { photo: 'photo-1' } })
  expect(older.sound).not.toBe('sound-1')
  expect(await bytesOf(media.saved.get(older.sound!))).toEqual(await bytesOf(sound()))
  // No two cards are in one place, or one of them could never be seen.
  const places = buttons.map(({ page, place }) => `${page} ${place.row} ${place.column_from_right}`)
  expect(new Set(places).size).toBe(places.length)

  const again = everything()
  await bringBack(await readBackup(file))
  expect(everything()).toBe(again)
})

it('keeps the newest of the history, and everything that was here', async () => {
  const said = (id: string, at: number): Said => ({ id, at, aloud: true, tokens: [{ kind: 'text', id: 'typed', text: id }] })
  write('farsi-aac:history', Array.from({ length: 1500 }, (_, i) => said(`file-${i}`, 3e9 - i)))
  const { file } = await makeBackup(true)
  emptyDevice()
  const own = Array.from({ length: 1000 }, (_, i) => said(`own-${i}`, 2e9 - i))
  write('farsi-aac:history', own)
  await bringBack(await readBackup(file))
  const history = getHistory()
  expect(history).toHaveLength(mostToKeep)
  expect(history.filter(({ id }) => id.startsWith('own-'))).toEqual(own)
  expect(history[0]!.id).toBe('file-0')
  expect(history.toSorted((a, b) => b.at - a.at)).toEqual(history)
})

it('notices every file that is cut off, changed or something else', async () => {
  fill()
  const { file } = await makeBackup(true)
  const bytes = new Uint8Array(await file.arrayBuffer())
  expect(await troubleWith(new Blob([]))).toBe('other')
  expect(await troubleWith(photo())).toBe('other')
  expect(await troubleWith(new Blob(['gooya-backup']))).toBe('damaged')
  expect(await troubleWith(new Blob([bytes, 'x']))).toBe('damaged')
  for (let end = 12; end < bytes.length; end += 37) expect(await troubleWith(new Blob([bytes.slice(0, end)])), `cut at ${end}`).toBe('damaged')
  for (let at = 0; at < bytes.length; at += 23) {
    const wrong = bytes.slice()
    wrong[at]! ^= 1
    expect(await troubleWith(new Blob([wrong])), `changed at ${at}`).toBe(at < 12 ? 'other' : 'damaged')
  }
  expect(await troubleWith(await changed(file, () => {}))).toBe('none')
  expect(await troubleWith(await changed(file, (list) => (list.format = 2)))).toBe('newer')
})

it('says so when the device can’t open the file', async () => {
  fill()
  const { file } = await makeBackup(false)
  const lost = vi.spyOn(Blob.prototype, 'arrayBuffer').mockRejectedValue(new DOMException('Gone', 'NotReadableError'))
  expect(await troubleWith(file)).toBe('unreadable')
  lost.mockRestore()
})

it('takes over nothing that could harm the board', async () => {
  fill()
  const { file } = await makeBackup(true)
  const place = { row: 1, column_from_right: 6 }
  const strange = await changed(file, (list) => {
    list.name = { text: { html: '<img>' }, sound: 5 }
    list.settings = { dark: 'yes', size: 'huge', language: 'fr', letters: 'alphabet', __proto__: 1, extra: true }
    list.history = [{ id: 'a', at: 1e300, tokens: sentence.tokens }, { id: 'b', at: 5, tokens: [{ kind: 'word' }] }, null]
    list.buttons = [
      null, 7, 'x', [], { kind: 'video', id: 'own-a' },
      { kind: 'own', id: 'own-b', label: 5 },
      { kind: 'own', id: '__proto__', label: 'a' },
      { kind: 'word', id: 'own-c', item: 'constructor' },
      { kind: 'message', id: 'own-d', tokens: [...sentence.tokens, { kind: 'dance', id: 'x' }] },
      // These three are fine, but for a place, a picture, or keys that aren't there or are something else.
      { kind: 'own', id: 'own-e', label: '<b>e</b>', page: 'nowhere', place: 'here', picture: { of: 'constructor' }, sound: 'photo-1', extra: 1 },
      { kind: 'own', id: 'own-f', label: 'f', page: 'food', place: { row: 1, column_from_right: 1 }, picture: { photo: 'sound-1' }, sound: 'missing' },
      { kind: 'word', id: 'own-g', page: 'home', place, item: 'a-word-of-the-future' },
    ]
  })
  const backup = await readBackup(strange)
  expect(backup).toMatchObject({ name: undefined, unknown: 9, history: [], settings: { letters: 'alphabet' } })
  expect(Object.keys(backup.settings)).toEqual(['letters'])
  emptyDevice()
  const plan = await bringBack(backup)
  expect(plan.hidden).toBe(1)
  const { buttons } = getPersonal()
  expect(buttons.map(({ id, page }) => [id, page])).toEqual([['own-e', 'favorites'], ['own-f', 'food'], ['own-g', 'favorites']])
  expect(buttons[0]).toEqual({ kind: 'own', id: 'own-e', label: '<b>e</b>', page: 'favorites', place: { row: 1, column_from_right: 1 } })
  // Column 1 has a word of the board, so the card is where people see it.
  expect(items.some(({ folder, tablet }) => folder === 'food' && JSON.stringify(tablet) === JSON.stringify(buttons[1]!.place))).toBe(false)
  expect([...media.saved.keys()]).toEqual([])
})

it('refuses pictures and sounds that the app would never save', async () => {
  fill()
  const { file } = await makeBackup(false)
  const drawing = new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'])
  const add = async (blob: Blob, type: string) => {
    const data = await blob.arrayBuffer()
    const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map((byte) => byte.toString(16).padStart(2, '0')).join('')
    return troubleWith(await changed(file, (list) => list.media.push({ key: 'new', type, size: data.byteLength, sum }), [blob]))
  }
  expect(await add(photo(2), 'image/jpeg')).toBe('none')
  expect(await add(sound(0.1), 'audio/wav')).toBe('none')
  expect(await add(drawing, 'image/svg+xml')).toBe('damaged')
  expect(await add(drawing, 'image/jpeg')).toBe('damaged')
  expect(await add(drawing, 'audio/wav')).toBe('damaged')
  expect(await add(photo(2), 'constructor')).toBe('damaged')
  // Small as a file, but gigabytes once it is drawn.
  expect(await add(photo(2, [65_000, 65_000]), 'image/jpeg')).toBe('damaged')
})

it('changes nothing when the space runs out, wherever that is', async () => {
  fill()
  const { file } = await makeBackup(true)
  emptyDevice()
  media.saved.set('own-sound', sound())
  saveButton({ ...dog, id: 'own-1', picture: undefined, sound: 'own-sound' })
  const backup = await readBackup(file)
  write('farsi-aac:bringing-back', null)
  const before = everything()
  for (const room of [1, 2, 3]) {
    media.room = room
    await expect(bringBack(backup)).rejects.toMatchObject({ kind: 'full' })
    expect(everything(), `room for ${room}`).toBe(before)
  }
  media.room = Infinity
  const { setItem } = Storage.prototype
  for (const full of ['farsi-aac:personal', 'farsi-aac:history']) {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      // Room for what was there before, but not for more.
      if (key === full && value.length > (localStorage.getItem(key)?.length ?? 0)) throw new DOMException('Full', 'QuotaExceededError')
      setItem.call(this, key, value)
    })
    await expect(bringBack(backup)).rejects.toMatchObject({ kind: 'full' })
    spy.mockRestore()
    expect(everything(), full).toBe(before)
    expect(getPersonal().buttons).toHaveLength(1)
  }
  await bringBack(backup)
  expect(getPersonal().buttons).toHaveLength(4)
})

it('stops when another tab changes the cards in the meantime', async () => {
  fill()
  const { file } = await makeBackup(false)
  emptyDevice()
  const backup = await readBackup(file)
  const other = { ...water, id: 'own-tab' }
  await expect(bringBack(backup, (done) => {
    if (done === 1) localStorage.setItem('farsi-aac:personal', JSON.stringify({ version: 1, buttons: [other] }))
  })).rejects.toMatchObject({ kind: 'changed' })
  reloadPersonal()
  expect(getPersonal().buttons).toEqual([other])
  expect(media.saved.size).toBe(0)
})

it('cleans up later when the app was closed halfway', async () => {
  fill()
  media.saved.set('left-behind', sound())
  write('farsi-aac:bringing-back', { at: Date.now(), keys: ['left-behind', 'sound-1'] })
  await tidyAfterStop()
  expect(media.saved.has('left-behind')).toBe(true)
  write('farsi-aac:bringing-back', { at: Date.now() - 2 * 60 * 60 * 1000, keys: ['left-behind', 'sound-1'] })
  await tidyAfterStop()
  expect([...media.saved.keys()].sort()).toEqual(['photo-1', 'sound-1', 'sound-me'])
})

it('makes a file even when a photo is gone, and says so', async () => {
  fill()
  media.saved.delete('photo-1')
  const made = await makeBackup(false)
  expect([made.cards, made.gone]).toEqual([3, 1])
  const backup = await readBackup(made.file)
  expect(backup.buttons[0]).toMatchObject({ label: 'سگم', sound: 'sound-1' })
  expect((backup.buttons[0] as OwnButton).picture).toBeUndefined()
})

it('finds room for many cards, and says when there is none', async () => {
  fill()
  const { file } = await makeBackup(false)
  const many = (count: number) => changed(file, (list) => (list.buttons = Array.from({ length: count }, (_, i) => ({ ...water, id: `own-${i}` }))))
  expect(planOf(await readBackup(await many(300))).add).toHaveLength(300)
  const tooMany = await readBackup(await many(2000))
  expect(() => planOf(tooMany)).toThrow('crowded')
})
