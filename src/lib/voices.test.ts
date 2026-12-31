import { beforeEach, expect, it, vi } from 'vitest'
import { alwaysThere, urgent } from '../data/categories'
import realClips from '../data/voice.json'
import { newToken } from './grammar'
import { clipKey, packFile, packsOf, writePack, type Clips } from './packs'
import { clipSteps } from './speech'
import { attention } from './clips'

const many = vi.hoisted(() => ({
  ...Object.fromEntries(Array.from({ length: 95 }, (_, i) => [`word-${i}`, 1])),
  'home-no': 1, 'home-yes': 1, 'home-enough': 1, 'home-help': 1, attention: 1,
}) as Record<string, number>)
vi.mock('../data/voice.json', () => ({ default: many }))

/** What is on the device. It outlives a restart of the app, like the real database. */
const device = new Map<string, ArrayBuffer>()
let full = false
vi.mock('./voiceStore', () => ({
  loadKeys: async () => new Set(device.keys()),
  isKept: (key: string) => device.has(key),
  readClip: async (key: string) => device.get(key),
  keepClips: async (clips: Map<string, ArrayBuffer>) => {
    if (full && device.size > 20) throw new DOMException('No room', 'QuotaExceededError')
    for (const [key, data] of clips) device.set(key, data)
  },
  dropClips: async (keys: string[]) => keys.forEach((key) => device.delete(key)),
}))

const help = ['attention?1', 'home-enough?1', 'home-help?1', 'home-no?1', 'home-yes?1']
const kept = () => [...device.keys()].sort()
let asked: string[] = []
let server: Clips
let online = true

/** Starts the app anew, with these clips in it. */
async function start(clips: Clips = many) {
  vi.resetModules()
  vi.doMock('../data/voice.json', () => ({ default: clips }))
  return import('./voices')
}

beforeEach(() => {
  device.clear()
  asked = []
  server = many
  online = true
  full = false
  vi.stubGlobal('fetch', async (address: string) => {
    if (!online) throw new TypeError('No internet')
    asked.push(address)
    const headers = new Headers()
    const pack = packsOf(server).findIndex((_, i) => address === `/${packFile(i)}`)
    const data = pack < 0 ? Uint8Array.of(1) : writePack(packsOf(server)[pack]!.map((id) => [clipKey(id, server), Uint8Array.of(1)]))
    return { ok: true, headers, arrayBuffer: async () => data.buffer }
  })
})

it('counts every voice that is always there and of «فوری» as help', async () => {
  const { helpClips } = await start()
  for (const item of [...alwaysThere, ...urgent]) {
    for (const polite of [false, true]) {
      for (const { clip } of clipSteps([newToken(item, [], polite)])) expect(helpClips).toContain(clip)
    }
  }
  expect(helpClips).toContain(attention.id)
  const { default: clips } = await vi.importActual<{ default: typeof realClips }>('../data/voice.json')
  for (const { id } of [...alwaysThere, ...urgent]) expect(clips).toHaveProperty([id])
})

it('saves only the voices for help until someone asks for the rest', async () => {
  const { keepVoices } = await start()
  await keepVoices()
  expect(kept()).toEqual(help)
  expect(asked.some((address) => address.includes('voice-packs'))).toBe(false)
})

it('downloads the rest in packs, and then nothing twice', async () => {
  const { downloadVoices, keepVoices } = await start()
  await keepVoices()
  asked = []
  await downloadVoices()
  expect(device.size).toBe(100)
  expect(asked).toEqual(['/voice-packs/0.bin', '/voice-packs/1.bin'])
  asked = []
  await (await start()).keepVoices()
  expect(asked).toEqual([])
})

it('goes on by itself where it was interrupted', async () => {
  const first = await start()
  await first.downloadVoices()
  for (const id of packsOf(many)[1]!) device.delete(clipKey(id, many))
  online = false
  await first.downloadVoices()
  expect(device.size).toBe(50)
  online = true
  asked = []
  await (await start()).keepVoices()
  expect(device.size).toBe(100)
  expect(asked).not.toContain('/voice-packs/0.bin')
})

it('gets only what is new or remade after an update, and then drops the old copy', async () => {
  await (await start()).downloadVoices()
  const { 'word-1': _, ...rest } = many
  const updated = { ...rest, 'word-2': 2, 'word-new': 1 }
  server = updated
  asked = []
  await (await start(updated)).keepVoices()
  expect(asked.sort()).toEqual(['/voice/word-2.mp3?2', '/voice/word-new.mp3?1'])
  expect(kept()).toEqual(Object.keys(updated).map((id) => clipKey(id, updated)).sort())
})

it('works when the server already has a newer version than the app', async () => {
  server = { ...many, 'word-2': 2 }
  await (await start()).downloadVoices()
  expect(asked).toContain('/voice/word-2.mp3?1')
  expect(device.size).toBe(100)
})

it('stops when asked, and does not start again by itself', async () => {
  const { downloadVoices, keepVoices, stopDownload } = await start()
  await keepVoices()
  const downloading = downloadVoices()
  stopDownload()
  await downloading
  asked = []
  await (await start()).keepVoices()
  expect(asked).toEqual([])
  expect(device.size).toBeLessThan(100)
})

it('deletes everything but the voices for help', async () => {
  const { deleteVoices, downloadVoices, keepVoices } = await start()
  await downloadVoices()
  await deleteVoices()
  expect(kept()).toEqual(help)
  asked = []
  await keepVoices()
  expect(asked).toEqual([])
})

it('keeps what it has when the device is full', async () => {
  full = true
  const { downloadVoices } = await start()
  await downloadVoices()
  expect(device.size).toBeGreaterThan(20)
  expect(device.size).toBeLessThan(100)
})
