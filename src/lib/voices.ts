// Which voices are saved on this device. Every device gets the few that a person can't be
// without. The rest come only when someone presses the button in the settings. After that,
// clips that are new or remade are added by themselves, and nothing is downloaded twice.
import { useSyncExternalStore } from 'react'
import { alwaysThere, urgent } from '../data/categories'
import clipNumbers from '../data/voice.json'
import { attention, politeClip } from './clips'
import { clipKey, newestClips, packFile, packsOf, readPack, type Clips } from './packs'
import { read, write } from './storage'
import { dropClips, isKept, keepClips, loadKeys } from './voiceStore'

const clips = clipNumbers as Clips
const everyClip = Object.keys(clips)

/** What is always there and everything behind «فوری». */
export const helpClips = [...[...alwaysThere, ...urgent].flatMap(({ id }) => [id, politeClip(id)]), attention.id]

export type VoiceProblem = 'offline' | 'full' | 'failed'
interface Voices {
  /** How many of the app's clips are on the device. */
  saved: number
  all: number
  /** The voices for help are on the device. */
  help: boolean
  /** Someone asked for all of them, and hasn't deleted them since. */
  wanted: boolean
  loading: boolean
  problem?: VoiceProblem
}

/** What the person asked for: all of it, or to stop halfway. Nothing saved means they never asked. */
const wantedKey = 'farsi-aac:offline'
const wanted = () => read(wantedKey) as 'all' | 'stopped' | null

let voices: Voices = { saved: 0, all: everyClip.length, help: false, wanted: false, loading: false }
const listeners = new Set<() => void>()
function set(change: Partial<Voices> = {}) {
  voices = {
    ...voices,
    saved: everyClip.filter((id) => isKept(clipKey(id, clips))).length,
    help: helpClips.every((id) => !(id in clips) || isKept(clipKey(id, clips))),
    wanted: !!wanted(),
    ...change,
  }
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useVoices = () => useSyncExternalStore(subscribe, () => voices)

/** About how many megabytes are still to come. */
export const megabytesLeft = ({ saved, all }: Voices) => Math.max(1, Math.round((__VOICE_BYTES__ * (1 - saved / all)) / 1e6))

// ---------- Downloading ----------

class Problem extends Error {
  kind: VoiceProblem
  constructor(kind: VoiceProblem) {
    super(kind)
    this.kind = kind
  }
}

const atOnce = 3
/** With fewer missing from a pack, asking for the clips themselves is less to download. */
const worthAPack = 10
/** A pack is about 300 KB. A connection that needs longer than this has stopped. */
const longest = 90_000

async function get(address: string, stop: AbortSignal): Promise<ArrayBuffer> {
  const request = new AbortController()
  const abort = () => request.abort()
  const timer = setTimeout(abort, longest)
  stop.addEventListener('abort', abort)
  try {
    // Straight into our own database. The browser doesn't need a second copy.
    const response = await fetch(`${import.meta.env.BASE_URL}${address}`, { signal: request.signal, cache: 'no-store' })
    // Some servers answer with their start page instead of saying that a file isn't there.
    if (!response.ok || response.headers.get('content-type')?.includes('html')) throw new Problem('failed')
    return await response.arrayBuffer()
  } catch (error) {
    throw error instanceof Problem ? error : new Problem('offline')
  } finally {
    clearTimeout(timer)
    stop.removeEventListener('abort', abort)
  }
}

async function keep(found: Map<string, ArrayBuffer>) {
  try {
    await keepClips(found)
  } catch (error) {
    throw new Problem((error as DOMException | null)?.name === 'QuotaExceededError' ? 'full' : 'failed')
  }
  set()
}

/** Saves those of the ids that aren't on the device yet. Every pack counts, so stopping loses nothing. */
async function save(from: Clips, ids: string[], stop: AbortSignal) {
  await loadKeys().catch(() => {
    throw new Problem('failed')
  })
  const missing = new Set(ids.filter((id) => id in from && !isKept(clipKey(id, from))))
  const one = async (id: string) => keep(new Map([[clipKey(id, from), await get(`voice/${id}.mp3?${from[id]}`, stop)]]))
  const pack = async (number: number, wantedHere: string[]) => {
    const inside = readPack(await get(packFile(number), stop))
    const keys = wantedHere.map((id) => clipKey(id, from))
    await keep(new Map(keys.flatMap((key) => (inside.has(key) ? [[key, inside.get(key)!]] : []))))
    // The server has moved on to a newer version than this one, so its packs are different.
    for (const id of wantedHere) if (!inside.has(clipKey(id, from))) await one(id)
  }
  const jobs = packsOf(from).flatMap((inPack, number) => {
    const here = inPack.filter((id) => missing.has(id))
    return here.length >= worthAPack ? [() => pack(number, here)] : here.map((id) => () => one(id))
  })
  let problem: Problem | undefined
  const work = async () => {
    for (let job = jobs.shift(); job && !stop.aborted; job = jobs.shift()) {
      try {
        await job()
      } catch (error) {
        problem = error instanceof Problem ? error : new Problem('failed')
        // One bad file shouldn't keep the others away. No internet or no room ends it.
        if (problem.kind !== 'failed') jobs.length = 0
      }
    }
  }
  await Promise.all(Array.from({ length: atOnce }, work))
  if (problem && !stop.aborted) throw problem
}

/** One thing at a time, in the order it was asked for. */
let last: Promise<unknown> = Promise.resolve()
function inTurn(job: () => Promise<unknown>): Promise<unknown> {
  last = last.then(job).catch(() => undefined)
  return last
}

let stopping = new AbortController()

function downloadAll() {
  if (voices.loading) return
  const { signal } = (stopping = new AbortController())
  set({ loading: true, problem: undefined })
  return inTurn(async () => {
    let problem: VoiceProblem | undefined
    try {
      if (!signal.aborted) await save(clips, everyClip, signal)
    } catch (error) {
      problem = (error as Problem).kind
    }
    set({ loading: false, problem })
  })
}

// ---------- What the settings can do ----------

export function downloadVoices() {
  write(wantedKey, 'all')
  // Asks the browser not to delete them when space runs low. It may say no.
  void navigator.storage?.persist?.().catch(() => undefined)
  return downloadAll()
}

/** What has arrived stays. */
export function stopDownload() {
  write(wantedKey, 'stopped')
  stopping.abort()
}

/** All but the voices for help. */
export function deleteVoices() {
  write(wantedKey, null)
  stopping.abort()
  return inTurn(async () => {
    await tidy()
    set({ problem: undefined })
  })
}

/** Deletes what this version doesn't play: old copies of remade clips, and everything that wasn't asked for. */
async function tidy() {
  const needed = new Set((wanted() ? everyClip : helpClips).filter((id) => id in clips).map((id) => clipKey(id, clips)))
  await dropClips([...(await loadKeys())].filter((key) => !needed.has(key)))
}

// ---------- By itself ----------

/** Gets the voices for help, and whatever is new since a full download. */
async function catchUp() {
  await inTurn(async () => {
    await loadKeys()
    set()
    await save(clips, helpClips, new AbortController().signal)
  })
  set()
  if (wanted() === 'all') await downloadAll()
}

/** Call it once, after the first drawing. */
export async function keepVoices() {
  window.addEventListener('online', () => void catchUp())
  await catchUp()
  // Old copies go last, and only when the new ones are here.
  if (voices.help && (!wanted() || voices.saved === voices.all)) await inTurn(async () => {
    await tidy()
    set()
  })
}

/**
 * A new version of the app has arrived and opens at the next start. That may be without
 * internet, so its new voices have to be here before it is.
 */
export const keepNewestVoices = () =>
  inTurn(async () => {
    const { signal } = new AbortController()
    const newest = JSON.parse(new TextDecoder().decode(await get(newestClips, signal))) as Clips
    await save(newest, wanted() === 'all' ? Object.keys(newest) : helpClips, signal)
  })
