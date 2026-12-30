// What has been made so far. voice/takes.json remembers every clip, so the work
// can stop at any time and carry on another day.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { allClips, type Clip, type VoiceData } from '../src/lib/clips.ts'
import { finish, seconds, toMp3, type Sound } from './sound.ts'

/** A test can point this at a copy of the project, so it never touches the real clips. */
const root = process.env.VOICE_TEST_FOLDER ?? join(import.meta.dirname, '..')
const file = (...path: string[]) => join(root, ...path)
const takesFile = file('voice/takes.json')
const listFile = file('src/data/voice.json')
const soundFolder = file('public/voice')
export const workFolder = file('voice/work')

export interface Take {
  /** The words this clip says. If words.json changes, the clip is made again. */
  text: string
  source: 'gemini' | 'own'
  voice?: string
  /** Goes up each time, so phones load the new file. */
  number: number
  status: 'new' | 'heard' | 'bad'
  doubt?: string
  seconds: number
}

export interface Settings {
  voice: string | null
  voicesToTry: string[]
  model: string
  style: string
  clipsPerRequest: number
  secondsBetweenRequests: number
}

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'))

/** Writes to the side first, so a crash never leaves half a file. */
function save(path: string, content: string | Buffer) {
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(`${path}.part`, content)
  renameSync(`${path}.part`, path)
}

const lines = (entries: [string, unknown][]) =>
  entries.length === 0
    ? '{}\n'
    : `{\n${entries.map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n')}\n}\n`

export const clips: Clip[] = allClips({
  ...readJson(file('src/data/words.json')),
  names: readJson(file('src/data/names.json')),
} as VoiceData)
export const clipById = new Map(clips.map((clip) => [clip.id, clip]))

export const settings = (): Settings => readJson(file('voice/settings.json'))
export function saveSettings(next: Settings) {
  save(file('voice/settings.json'), `${JSON.stringify(next, null, 2)}\n`)
}

// ---------- Pronunciation ----------

type SayList = Record<string, { text: string; say: string }>
const sayFile = file('voice/say.json')
const readSayList = (): SayList => (existsSync(sayFile) ? readJson(sayFile) : {})

/** How each clip is written for the voice. A line for an older wording is ignored. */
export function sayings(): (clip: Clip) => string {
  const list = readSayList()
  return ({ id, text }) => (list[id]?.text === text ? list[id].say : text)
}

export function saveSaying(clip: Clip, say: string) {
  const list = readSayList()
  if (say && say !== clip.text) list[clip.id] = { text: clip.text, say }
  else delete list[clip.id]
  save(sayFile, lines(Object.entries(list)))
}

// ---------- Takes ----------

export const readTakes = (): Record<string, Take> => (existsSync(takesFile) ? readJson(takesFile) : {})

export const soundFile = (id: string) => join(soundFolder, `${id}.mp3`)

/** True when the app can use this clip: right words, right voice, not marked bad. */
export function isReady(clip: Clip, take: Take | undefined, voice: string | null): boolean {
  if (!take || take.status === 'bad' || take.text !== clip.text) return false
  return (take.source === 'own' || take.voice === voice) && existsSync(soundFile(clip.id))
}

function saveTakes(takes: Record<string, Take>) {
  const voice = settings().voice
  const kept = clips.filter((clip) => takes[clip.id])
  save(takesFile, lines(kept.map((clip) => [clip.id, takes[clip.id]])))
  // The app only learns about the clips it may play.
  const ready = kept.filter((clip) => isReady(clip, takes[clip.id], voice))
  save(listFile, lines(ready.map((clip) => [clip.id, takes[clip.id]!.number])))
}

/** Brings the app's list up to date after words or settings changed. */
export const refresh = () => saveTakes(readTakes())

export type NewSound = { clip: Clip; sound: Sound; doubt?: string }

/** Evens out the sounds, saves them, and returns the ones that turned out silent. */
export function addTakes(sounds: NewSound[], from: { source: Take['source']; voice?: string }): Clip[] {
  const takes = readTakes()
  const silent: Clip[] = []
  for (const { clip, sound, doubt } of sounds) {
    let finished: Sound
    try {
      finished = finish(sound)
    } catch {
      silent.push(clip)
      continue
    }
    save(soundFile(clip.id), toMp3(finished))
    takes[clip.id] = {
      text: clip.text,
      ...from,
      number: (takes[clip.id]?.number ?? 0) + 1,
      status: from.source === 'own' ? 'heard' : 'new',
      doubt,
      seconds: Math.round(seconds(finished) * 100) / 100,
    }
  }
  saveTakes(takes)
  return silent
}

export function setStatus(changes: Record<string, Take['status']>) {
  const takes = readTakes()
  for (const [id, status] of Object.entries(changes)) if (takes[id]) takes[id].status = status
  saveTakes(takes)
}

/** The clips still to make, first the ones people need most. */
export function clipsToMake(): Clip[] {
  const takes = readTakes()
  const { voice } = settings()
  return clips.filter((clip) => !isReady(clip, takes[clip.id], voice))
}

// ---------- The small sample ----------

/** Chosen because they are easy to get wrong: look-alikes, short vowels, ezafe and one question. */
const sampleIds = [
  'home-no', 'home-yes', 'home-hello', 'home-you-informal', 'home-who', 'home-when', 'time-nine', 'time-ten',
  'food-stew', 'things-bag', 'body-head', 'want-present-I', 'go-that_form-I', 'go-that_form_negative-I',
  'carry-past-I', 'sit-past-I', 'wash-past_negative-I', 'draw-present-I', 'places-work-workplace',
  'phrase-01', 'phrase-24', 'phrase-30', 'phrase-37', 'phrase-54',
]
export const sampleClips = () => sampleIds.map((id) => clipById.get(id)!)

export const sampleFile = (voice: string, id: string) => join(workFolder, 'samples', voice, `${id}.mp3`)
const sampleList = (voice: string) => join(workFolder, 'samples', voice, 'list.json')

interface SampleClip {
  id: string
  seconds: number
  doubt?: string
}

export function saveSample(voice: string, sounds: NewSound[]) {
  rmSync(join(workFolder, 'samples', voice), { recursive: true, force: true })
  const list: SampleClip[] = sounds.map(({ clip, sound, doubt }) => {
    const finished = finish(sound)
    save(sampleFile(voice, clip.id), toMp3(finished))
    return { id: clip.id, seconds: Math.round(seconds(finished) * 100) / 100, doubt }
  })
  save(sampleList(voice), JSON.stringify(list))
}
export const readSample = (voice: string): SampleClip[] | undefined =>
  existsSync(sampleList(voice)) ? readJson(sampleList(voice)) : undefined

/** Picks the voice for every clip. Its sample becomes the first real clips. */
export function chooseVoice(voice: string) {
  saveSettings({ ...settings(), voice })
  const takes = readTakes()
  for (const { id, seconds, doubt } of readSample(voice) ?? []) {
    const clip = clipById.get(id)
    if (!clip || isReady(clip, takes[id], voice)) continue
    save(soundFile(id), readFileSync(sampleFile(voice, id)))
    const number = (takes[id]?.number ?? 0) + 1
    takes[id] = { text: clip.text, source: 'gemini', voice, number, status: 'new', doubt, seconds }
  }
  saveTakes(takes)
}
