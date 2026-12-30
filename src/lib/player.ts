// Plays the recorded clips. It doesn't care who made them: Gemini or a person.
import clipNumbers from '../data/voice.json'
import { readMedia } from './media'
import { clipKey } from './packs'
import { isKept, readClip } from './voiceStore'

const recorded = clipNumbers as Record<string, number>
/** Marks the recordings that a person made in the app. The rest is their key in media.ts. */
export const ownPrefix = 'own:'
export const hasClip = (id: string) => id in recorded || id.startsWith(ownPrefix)
export const clipCount = () => Object.keys(recorded).length

export interface Step {
  clip: string
  /** Seconds of quiet before the next clip. */
  pause: number
}

// ---------- The sound system ----------

let context: AudioContext | undefined

/** Tells an iPhone what the sound is for. Other browsers don't have this. */
export function setSession(type: 'playback' | 'play-and-record') {
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session) session.type = type
}

/** The page was out of sight since the last tap: another app, a locked screen or a phone call. */
let wasAway = false
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') wasAway = true
  })
}

/**
 * After that, or after a call that rang over the page, an iPhone may never wake the old sound
 * system, or say that it runs while nothing is heard. Then the first tap would stay silent.
 */
function isLost(audio: AudioContext) {
  if (audio.state === 'closed' || (audio.state as string) === 'interrupted') return true
  // A sentence that went on out of sight isn't cut off.
  return wasAway && (audio.state !== 'running' || playing.length === 0)
}

function letGo(audio: AudioContext) {
  context = undefined
  loaded.clear()
  if (audio.state !== 'closed') void audio.close().catch(() => undefined)
}

/** Must run inside a tap: phones allow sound to start only from one. */
function wakeUp(): AudioContext | undefined {
  if (typeof AudioContext === 'undefined') return undefined
  // A new one starts in this same tap, so this tap is heard too.
  if (context && isLost(context)) letGo(context)
  wasAway = false
  if (!context) {
    // Without this, an iPhone on silent plays nothing. A person's voice should always work.
    setSession('playback')
    context = new AudioContext()
  }
  // It may still be starting, or be paused, so ask again on every tap.
  if (context.state !== 'running') void context.resume().catch(() => undefined)
  return context
}

const timeLimit = <T>(work: Promise<T>, seconds: number): Promise<T> =>
  Promise.race([
    work,
    new Promise<never>((_, fail) => setTimeout(() => fail(new Error('Too slow')), seconds * 1000)),
  ])

// ---------- Loading ----------

/** Decoded clips, the most recently used last. */
const loaded = new Map<string, Promise<AudioBuffer>>()
const clipsToKeep = 150

/** There is no internet, and the clip isn't saved on this device. */
export class NotHere extends Error {}

async function clipData(id: string): Promise<ArrayBuffer> {
  // The number goes up when a clip is remade, so the phone doesn't play an old copy.
  const key = clipKey(id, recorded)
  // A saved one starts at once, however slow the connection is.
  const kept = isKept(key) && (await readClip(key).catch(() => undefined))
  if (kept) return kept
  const response = await fetch(`${import.meta.env.BASE_URL}voice/${id}.mp3?${recorded[id]}`).catch(() => undefined)
  if (!response) {
    // In the first moment after the start, the list of saved clips may not be there yet.
    const late = await readClip(key).catch(() => undefined)
    if (late) return late
    throw new NotHere()
  }
  if (!response.ok) throw new Error(`No sound file for ${id}`)
  return response.arrayBuffer()
}

async function fetchClip(audio: AudioContext, id: string): Promise<AudioBuffer> {
  if (id.startsWith(ownPrefix)) {
    const recording = await readMedia(id.slice(ownPrefix.length))
    return audio.decodeAudioData(await recording.arrayBuffer())
  }
  return audio.decodeAudioData(await clipData(id))
}

function load(audio: AudioContext, id: string): Promise<AudioBuffer> {
  const clip = loaded.get(id) ?? fetchClip(audio, id)
  loaded.delete(id)
  loaded.set(id, clip)
  // Try again next time, rather than remember a failure.
  clip.catch(() => loaded.delete(id))
  if (loaded.size > clipsToKeep) loaded.delete(loaded.keys().next().value!)
  return clip
}

/** Gets clips ready, so that they start the moment they are needed. Call it from a tap. */
export function prepare(ids: string[]) {
  const audio = wakeUp()
  if (!audio) return
  for (const id of ids) if (hasClip(id)) void load(audio, id).catch(() => undefined)
}

/** Where the sound really starts and ends. MP3 files add a little silence to both ends. */
export function soundEdges(samples: Float32Array, rate: number): { start: number; length: number } {
  const quiet = 0.004
  const first = samples.findIndex((sample) => Math.abs(sample) > quiet)
  if (first < 0) return { start: 0, length: samples.length / rate }
  const last = samples.findLastIndex((sample) => Math.abs(sample) > quiet)
  const start = Math.max(0, first / rate - 0.01)
  return { start, length: Math.min(samples.length / rate, last / rate + 0.03) - start }
}

// ---------- Playing ----------

let volume: GainNode | undefined
let playing: AudioBufferSourceNode[] = []
/** Goes up with every start and stop, so an older sentence knows it is over. */
let turn = 0

export function stopClips() {
  turn++
  if (!volume || !context) return
  // A very short fade: stopping dead makes a click.
  const { gain } = volume
  const now = context.currentTime
  gain.cancelScheduledValues(now)
  gain.setValueAtTime(gain.value, now)
  gain.linearRampToValueAtTime(0, now + 0.02)
  for (const source of playing) source.stop(now + 0.03)
  playing = []
  volume = undefined
}

/**
 * Plays clips one after the other. Call it from a tap. Resolves at the end, or
 * when something else takes over, and throws when it can't play.
 */
export async function playClips(steps: Step[], delay = 0): Promise<void> {
  stopClips()
  const mine = turn
  const audio = wakeUp()
  if (!audio) throw new Error('This browser has no sound system.')

  const start = audio.currentTime + delay
  const buffers = await timeLimit(Promise.all(steps.map((step) => load(audio, step.clip))), 6)
  if (mine !== turn) return
  if (audio.state !== 'running') {
    try {
      await timeLimit(audio.resume(), 1.5)
    } catch (error) {
      // Phones can lose the sound system for good. A new one starts at the next tap.
      if (context === audio) letGo(audio)
      throw error
    }
    if (mine !== turn) return
  }

  const output = audio.createGain()
  output.connect(audio.destination)
  volume = output
  let at = Math.max(start, audio.currentTime + 0.02)
  playing = steps.map((step, i) => {
    const buffer = buffers[i]!
    const edges = soundEdges(buffer.getChannelData(0), buffer.sampleRate)
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.connect(output)
    source.start(at, edges.start, edges.length)
    at += edges.length + step.pause
    return source
  })
  const last = playing.at(-1)
  await new Promise<void>((done) => {
    if (last) last.onended = () => done()
    else done()
  })
  output.disconnect()
  if (mine === turn) playing = []
}

/** Plays a sound that isn't saved yet. `prepare` in the tap before it lets it start later than the tap. */
export async function playSound(sound: Blob): Promise<void> {
  const audio = wakeUp()
  if (!audio) throw new Error('This browser has no sound system.')
  const id = `${ownPrefix}unsaved`
  loaded.set(id, sound.arrayBuffer().then((data) => audio.decodeAudioData(data)))
  await playClips([{ clip: id, pause: 0 }])
}

/** Two soft notes, to get someone's attention even with no Farsi voice. */
export function chime() {
  const audio = wakeUp()
  if (!audio) return
  const start = audio.currentTime
  for (const [i, pitch] of [660, 880].entries()) {
    const note = audio.createOscillator()
    const level = audio.createGain()
    const at = start + i * 0.25
    note.frequency.value = pitch
    level.gain.setValueAtTime(0, at)
    level.gain.linearRampToValueAtTime(0.25, at + 0.03)
    level.gain.linearRampToValueAtTime(0, at + 0.45)
    note.connect(level).connect(audio.destination)
    note.start(at)
    note.stop(at + 0.5)
  }
}
