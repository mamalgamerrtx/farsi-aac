import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Take } from './store'

/** An empty voice in its own folder, so the real clips are never touched. */
let folder: string
let recover: typeof import('./recover')
let store: typeof import('./store')

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'voice-'))
  mkdirSync(join(folder, 'src/data'), { recursive: true })
  mkdirSync(join(folder, 'voice'))
  for (const name of ['words', 'names']) cpSync(`src/data/${name}.json`, join(folder, `src/data/${name}.json`))
  writeFileSync(join(folder, 'voice/settings.json'), JSON.stringify({ voice: 'Sulafat' }))
  vi.stubEnv('VOICE_TEST_FOLDER', folder)
  vi.resetModules()
  store = await import('./store')
  recover = await import('./recover')
})
afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(folder, { recursive: true, force: true })
})

const rate = 24000
/** One tone for each clip, with a pause after it. */
function tones(count: number) {
  const samples = new Float32Array(count * rate)
  for (let clip = 0; clip < count; clip++) {
    for (let i = 0; i < 0.4 * rate; i++) samples[clip * rate + i] = 0.3 * Math.sin(i / 10)
  }
  return { samples, rate }
}
const ids = ['go-present-I', 'go-present_negative-I', 'go-past-I']
const clipsOf = (list: string[]) => list.map((id) => store.clipById.get(id)!)
const refuse = (voice: string, count = ids.length) =>
  recover.keepRefused(tones(count), clipsOf(ids), voice, new Error('Not cut'))
const saved = () => recover.recoverRefused('Sulafat').map((clip) => clip.id)

it('saves the clips of a refused recording once', () => {
  refuse('Sulafat')
  expect(saved()).toEqual(ids)
  expect(Object.keys(store.readTakes())).toHaveLength(3)
  expect(existsSync(store.soundFile(ids[0]!))).toBe(true)
  expect(saved()).toEqual([])
})

it('leaves good clips alone, and clips marked bad for a new reading', () => {
  store.addTakes([{ clip: clipsOf(ids)[0]!, sound: tones(1) }], { source: 'gemini', voice: 'Sulafat' })
  store.addTakes([{ clip: clipsOf(ids)[1]!, sound: tones(1) }], { source: 'gemini', voice: 'Sulafat' })
  store.setStatus({ [ids[1]!]: 'bad' })
  const before = readFileSync(store.soundFile(ids[0]!))
  refuse('Sulafat')
  expect(saved()).toEqual([ids[2]])
  const takes: Record<string, Take> = store.readTakes()
  expect(takes[ids[0]!]!.number).toBe(1)
  expect(takes[ids[1]!]!.status).toBe('bad')
  expect(readFileSync(store.soundFile(ids[0]!)).equals(before)).toBe(true)
})

it('skips other voices, and keeps recordings that still cannot be cut', () => {
  refuse('Kore')
  expect(saved()).toEqual([])
  rmSync(join(folder, 'voice/work'), { recursive: true })
  refuse('Sulafat', 2)
  expect(saved()).toEqual([])
  expect(existsSync(join(folder, 'voice/work/refused/done'))).toBe(false)
})

it('reads the older lists that do not name the voice', () => {
  refuse('Sulafat')
  const work = join(folder, 'voice/work/refused')
  const list = join(work, readdirSync(work).find((name) => name.endsWith('.txt'))!)
  writeFileSync(list, readFileSync(list, 'utf8').replace('Voice: Sulafat\n', ''))
  expect(saved()).toEqual(ids)
})
