// Recordings that couldn't be cut apart are kept. After the cutting improves,
// the clips in them are saved without asking Google for anything.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Clip } from '../src/lib/clips.ts'
import { cut, CutError } from './cut.ts'
import { readWav, toWav, type Sound } from './sound.ts'
import { addTakes, clipById, clipsToMake, readTakes, sampleClips, workFolder } from './store.ts'

const refused = join(workFolder, 'refused')
/** Recordings that were cut in the end. They aren't needed any more. */
const done = join(refused, 'done')

export function keepRefused(sound: Sound, items: Clip[], voice: string, error: Error) {
  mkdirSync(refused, { recursive: true })
  const name = join(refused, new Date().toISOString().replaceAll(':', '-'))
  writeFileSync(`${name}.wav`, toWav(sound))
  const lines = items.map((item) => `${item.id}\t${item.text}`)
  writeFileSync(`${name}.txt`, `${error.message}\nVoice: ${voice}\n\n${lines.join('\n')}\n`)
}

/** Which clips a recording holds, or undefined when it may be in another voice. */
function readList(path: string, voice: string): { id: string; text: string }[] | undefined {
  const lines = readFileSync(path, 'utf8').split(/\r?\n/)
  const items = lines.filter((line) => line.includes('\t')).map((line) => {
    const [id = '', text = ''] = line.split('\t')
    return { id, text }
  })
  const recordedIn = lines.find((line) => line.startsWith('Voice: '))?.slice(7)
  if (recordedIn) return recordedIn === voice ? items : undefined
  // Older lists don't name the voice. Only the sample was ever made in several.
  const inSample = new Set(sampleClips().map((clip) => clip.id))
  return items.every(({ id }) => inSample.has(id)) ? undefined : items
}

/** Cuts the kept recordings again, and saves only clips that are still missing. */
export function recoverRefused(voice: string): Clip[] {
  if (!existsSync(refused)) return []
  const saved: Clip[] = []
  for (const file of readdirSync(refused).filter((name) => name.endsWith('.wav')).sort()) {
    const name = file.slice(0, -4)
    try {
      const items = readList(join(refused, `${name}.txt`), voice)
      if (!items) continue
      const pieces = cut(readWav(readFileSync(join(refused, file))), items.map((item) => item.text))
      const takes = readTakes()
      // A clip marked bad needs a new reading, not an older one.
      const missing = new Set(clipsToMake().filter((clip) => takes[clip.id]?.status !== 'bad'))
      const sounds = items.flatMap(({ id, text }, i) => {
        const clip = clipById.get(id)
        return clip && clip.text === text && missing.has(clip) ? [{ clip, ...pieces[i]! }] : []
      })
      if (sounds.length > 0) {
        const silent = new Set(addTakes(sounds, { source: 'gemini', voice }))
        saved.push(...sounds.map((sound) => sound.clip).filter((clip) => !silent.has(clip)))
      }
    } catch (error) {
      // Still can't be cut, or its list is gone: leave it where it is.
      if (error instanceof CutError || (error as NodeJS.ErrnoException).code === 'ENOENT') continue
      throw error
    }
    mkdirSync(done, { recursive: true })
    for (const ending of ['.wav', '.txt']) renameSync(join(refused, name + ending), join(done, name + ending))
  }
  return saved
}
