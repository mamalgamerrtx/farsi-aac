import { statSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { manaFiles, manaMegabytes, unreadable } from './mana'

it('knows the real size of every file, or a download would never be whole', () => {
  for (const { name, size } of Object.values(manaFiles)) expect(statSync(`public/mana/${name}`).size, name).toBe(size)
  expect(manaMegabytes).toBe(40)
})

// ---------- Sentences, with a stand-in for her worker ----------

const { files } = vi.hoisted(() => ({ files: new Map<string, ArrayBuffer>() }))
vi.mock('./database', () => ({
  database: () => async (_: string, work: (store: unknown) => unknown) =>
    work({ getAllKeys: () => [...files.keys()], get: (key: string) => files.get(key), clear: () => files.clear() }),
}))

/** The texts that reached her, in order. */
let asked: string[]
let answer: (more?: object) => Promise<void>
let left: number
beforeEach(() => {
  asked = []
  left = 0
  files.clear()
  for (const { name } of Object.values(manaFiles)) files.set(`${name}?1`, new ArrayBuffer(1))
  vi.resetModules()
  vi.stubGlobal('Worker', class {
    onmessage?: (event: { data: object }) => void
    postMessage(ask: { id?: number; text?: string }) {
      if (ask.id === undefined) return
      asked.push(ask.text!)
      const samples = Float32Array.from({ length: 24000 }, (_, i) => Math.sin(i / 20) / 4)
      answer = async (more) => {
        this.onmessage?.({ data: { id: ask.id, samples, ...more } })
        await settle()
      }
    }
    terminate() {
      left++
    }
  })
})
afterEach(() => vi.unstubAllGlobals())
const settle = () => new Promise((done) => setTimeout(done, 5))
const state = (sound: Promise<Blob>) => sound.then(() => 'made', (error: Error) => error.constructor.name)

it('makes only the newest sentence, and keeps the last ones for the next time', async () => {
  const { sentenceWithMana, sayWithMana } = await import('./mana')
  const first = state(sentenceWithMana('یک'))
  const second = state(sentenceWithMana('دو'))
  const card = state(sayWithMana('کارت'))
  await settle()
  // The first one never got its turn, so she is free for what counts.
  expect(asked).toEqual(['دو'])
  expect(await first).toBe('Passed')
  await answer()
  expect(await second).toBe('made')
  // A card is never left out.
  expect(asked).toEqual(['دو', 'کارت'])
  await answer()
  expect(await card).toBe('made')
  expect(await state(sentenceWithMana('دو'))).toBe('made')
  expect(asked).toHaveLength(2)
})

it('stays when she isn’t sure of a word, and tries again after a failure', async () => {
  const { sentenceWithMana } = await import('./mana')
  let sound = state(sentenceWithMana('نمی‌پرم'))
  await settle()
  await answer({ samples: undefined, error: 'x', unsure: 'نمی‌پرم' })
  expect(await sound).toBe('CantSay')
  expect(left).toBe(0)
  sound = state(sentenceWithMana('نمی‌پرم'))
  await settle()
  await answer({ samples: undefined, error: 'No memory' })
  expect(await sound).toBe('Error')
  expect(left).toBe(1)
  sound = state(sentenceWithMana('نمی‌پرم'))
  await settle()
  await answer()
  expect(await sound).toBe('made')
})

it('knows that she is gone when the browser has thrown out one of her files', async () => {
  const { isManaHere, sentenceWithMana } = await import('./mana')
  expect(await isManaHere()).toBe(true)
  files.delete('voice.onnx?1')
  expect(await state(sentenceWithMana('سلام'))).toBe('Error')
  expect(isManaHere()).toBe(false)
})

it('knows which words she can’t read', () => {
  for (const text of ['من ۵ سالمه', 'رُقَیه، بیا!', 'علي و كتاب 🙂', '50%']) expect(unreadable(text), text).toBeUndefined()
  expect(unreadable('من Max هستم')).toBe('Max')
})
