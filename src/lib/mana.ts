// Mana, a free Farsi voice that runs on the person's own device. She says a sentence with a
// word that the app's own voice can't say, and makes the sound of a name or a card. That one is
// saved with the card like a recording, so it needs no wait later.
// Her files are big, so they come only when someone asks for them. See public/mana/LICENSE.md.
import { useSyncExternalStore } from 'react'
import type { Answer, Ask } from '../mana/worker'
import { database } from './database'
import { finish } from './finish'
import { rate, toWav } from './recorder'

/** Raise it when a file changes, so that an old copy isn't used. */
const edition = 1
/** The sizes tell how far a download is, and that a file is whole. mana.test.ts checks them. */
export const manaFiles = {
  engine: { name: 'ort-wasm-simd-threaded.wasm', size: 11246032 },
  reader1: { name: 'reader-1.onnx', size: 3459754 },
  reader2: { name: 'reader-2.onnx', size: 5305604 },
  voice: { name: 'voice.onnx', size: 19688813 },
}
type File = keyof typeof manaFiles
const fileNames = Object.keys(manaFiles) as File[]
const allBytes = Object.values(manaFiles).reduce((sum, { size }) => sum + size, 0)
export const megabytes = (bytes: number) => Math.round(bytes / 1e6)
export const manaMegabytes = megabytes(allBytes)
const keyOf = (file: File) => `${manaFiles[file].name}?${edition}`
const folder = () => new URL(`${import.meta.env.BASE_URL}mana/`, document.baseURI).href

const use = database('farsi-aac-mana', 'files')

// ---------- Is she here ----------

export type ManaProblem = 'offline' | 'full' | 'failed'
interface Mana {
  /** Undefined until the device has been asked. */
  here?: boolean
  loading: boolean
  /** Megabytes that have arrived. */
  got: number
  problem?: ManaProblem
}
let mana: Mana = { loading: false, got: 0 }
const listeners = new Set<() => void>()
function set(change: Partial<Mana>) {
  mana = { ...mana, ...change }
  for (const listener of listeners) listener()
}
export const useMana = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      if (mana.here === undefined) void findMana()
      return () => void listeners.delete(listener)
    },
    () => mana,
  )

/** Files that this browser wouldn't save. They work until the app is closed. */
const unsaved = new Map<File, ArrayBuffer>()

async function savedFiles(): Promise<Set<File>> {
  const keys = new Set(await use('readonly', (store) => store.getAllKeys()).catch(() => []))
  return new Set(fileNames.filter((file) => keys.has(keyOf(file)) || unsaved.has(file)))
}

async function findMana(): Promise<boolean> {
  const saved = await savedFiles()
  if (mana.here === undefined) set({ here: saved.size === fileNames.length })
  return !!mana.here
}

/** At once when the device has been asked before, because some sounds may only start inside a tap. */
export const isManaHere = (): boolean | Promise<boolean> => mana.here ?? findMana()
/** The same for a text on the screen. */
export const manaSeemsHere = () => !!mana.here

// ---------- Downloading ----------

let stopping = new AbortController()

async function download(file: File, stop: AbortSignal, onBytes: (count: number) => void): Promise<ArrayBuffer> {
  const { name, size } = manaFiles[file]
  const response = await fetch(`${folder()}${name}?${edition}`, { signal: stop, cache: 'no-store' })
  if (!response.ok || !response.body) throw new Error(`${response.status} for ${name}`)
  const whole = new Uint8Array(size)
  let at = 0
  for (const reader = response.body.getReader(); ; ) {
    const { done, value } = await reader.read()
    if (done) break
    if (at + value.length > size) break
    whole.set(value, at)
    at += value.length
    onBytes(value.length)
  }
  if (at !== size) throw new TypeError(`${name} is cut short`)
  return whole.buffer
}

/** Resolves to true when she is ready. Files that have arrived stay, so a second try goes on from there. */
export async function downloadMana(): Promise<boolean> {
  if (mana.loading) return false
  const { signal } = (stopping = new AbortController())
  const saved = await savedFiles()
  let bytes = [...saved].reduce((sum, file) => sum + manaFiles[file].size, 0)
  set({ loading: true, problem: undefined, got: megabytes(bytes) })
  // Asks the browser not to delete her when space runs low. It may say no.
  void navigator.storage?.persist?.().catch(() => undefined)
  try {
    for (const file of fileNames.filter((name) => !saved.has(name))) {
      const data = await download(file, signal, (count) => {
        bytes += count
        if (megabytes(bytes) !== mana.got) set({ got: megabytes(bytes) })
      })
      await use('readwrite', (store) => store.put(data, keyOf(file))).catch((error: DOMException | null) => {
        if (error?.name === 'QuotaExceededError') throw error
        unsaved.set(file, data)
      })
    }
    set({ here: true, loading: false })
    return true
  } catch (error) {
    // A lost connection is a TypeError in every browser.
    const problem = signal.aborted ? undefined
      : (error as Error).name === 'QuotaExceededError' ? 'full'
      : error instanceof TypeError ? 'offline' : 'failed'
    set({ here: false, loading: false, problem })
    return false
  }
}

export const stopMana = () => stopping.abort()

/** What she has already made stays with its cards. */
export async function deleteMana() {
  stopping.abort()
  dismiss()
  sentences.clear()
  unsaved.clear()
  await use('readwrite', (store) => store.clear()).catch(() => undefined)
  set({ here: false, problem: undefined })
}

// ---------- Making a sound ----------

/** She may read this word as something else, or leave it out. */
export class CantSay extends Error {
  readonly word: string
  constructor(word: string) {
    super(`Can't say ${word}`)
    this.word = word
  }
}
/** There is no Farsi word in the text. */
export class NothingToSay extends Error {}

let worker: Worker | undefined
let asked = 0
const waiting = new Map<number, (answer: Answer) => void>()
let rest: ReturnType<typeof setTimeout> | undefined
/** She takes a lot of memory, so she leaves when nobody has needed her for a while. */
const restAfter = 60_000
/** Something went wrong if she takes longer. */
const giveUpAfter = 60_000

function dismiss(error = 'Stopped') {
  clearTimeout(rest)
  worker?.terminate()
  worker = undefined
  for (const [id, answer] of waiting) answer({ id, error })
  waiting.clear()
}

async function wake(): Promise<Worker> {
  if (worker) return worker
  const files = Object.fromEntries(await Promise.all(fileNames.map(async (file) => {
    const data = (await use<ArrayBuffer | undefined>('readonly', (store) => store.get(keyOf(file))).catch(() => undefined)) ?? unsaved.get(file)?.slice(0)
    if (!data) {
      set({ here: false })
      throw new Error(`${file} is gone`)
    }
    return [file, data]
  }))) as Record<File, ArrayBuffer>
  if (worker) return worker
  worker = new Worker(new URL('../mana/worker.ts', import.meta.url))
  worker.onmessage = ({ data }: MessageEvent<Answer>) => {
    waiting.get(data.id)?.(data)
    waiting.delete(data.id)
  }
  worker.onerror = (event) => {
    event.preventDefault()
    dismiss(event.message || 'The worker stopped')
  }
  worker.postMessage({ base: folder(), files } satisfies Ask, Object.values(files))
  return worker
}

async function make(text: string): Promise<Blob> {
  clearTimeout(rest)
  const awake = await wake()
  const id = ++asked
  const tooLong = setTimeout(() => dismiss('Too slow'), giveUpAfter)
  const answer = await new Promise<Answer>((done) => {
    waiting.set(id, done)
    awake.postMessage({ id, text } satisfies Ask)
  })
  clearTimeout(tooLong)
  clearTimeout(rest)
  if (waiting.size === 0) rest = setTimeout(dismiss, restAfter)
  if (answer.nothing) throw new NothingToSay()
  if (answer.unsure) throw new CantSay(answer.unsure)
  if (!answer.samples) {
    dismiss()
    throw new Error(answer.error)
  }
  return toWav(finish({ samples: answer.samples, rate }).samples)
}

let line: Promise<unknown> = Promise.resolve()
/** She makes one sound at a time. */
function inLine<T>(work: () => Promise<T>): Promise<T> {
  const turn = line.then(work)
  line = turn.catch(() => undefined)
  return turn
}

/** For a name or a card: a finished sound file, as loud as the rest of the app. */
export const sayWithMana = (text: string): Promise<Blob> => inLine(() => make(text))

// ---------- Sentences ----------

/** Another sentence was asked for before this one had its turn. */
class Passed extends Error {}

/** The last few, so that saying one again needs no wait. */
const sentences = new Map<string, Promise<Blob>>()
const sentencesToKeep = 10
let newest: string | undefined

/** Only the newest sentence counts: older ones that are still in line are left out. */
export function sentenceWithMana(text: string): Promise<Blob> {
  newest = text
  const sound = sentences.get(text) ?? inLine(() => {
    if (text !== newest) throw new Passed()
    return make(text)
  })
  sentences.delete(text)
  sentences.set(text, sound)
  sound.catch(() => sentences.get(text) === sound && sentences.delete(text))
  if (sentences.size > sentencesToKeep) sentences.delete(sentences.keys().next().value!)
  return sound
}

/** The first word with letters that she can't read, as in «من Max هستم». She would leave it out. */
export const unreadable = (text: string) => text.split(/\s+/).find((word) => /(?![\u0621-\u06cc])\p{L}/u.test(word))
