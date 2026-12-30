import { expect, it } from 'vitest'
import { packsOf, readPack, writePack } from './packs'

it('puts every clip in one pack', () => {
  const clips = Object.fromEntries(Array.from({ length: 120 }, (_, i) => [`clip-${i}`, 1]))
  expect(packsOf(clips).map((pack) => pack.length)).toEqual([50, 50, 20])
  expect(packsOf(clips).flat()).toEqual(Object.keys(clips))
  expect(packsOf({})).toEqual([])
})

it('gives back exactly what was packed, and refuses half a pack', () => {
  const clips: [string, Uint8Array][] = [['a?1', Uint8Array.of(1, 2, 3)], ['b?7', Uint8Array.of()], ['c?2', Uint8Array.of(255, 0)]]
  const pack = writePack(clips).buffer as ArrayBuffer
  expect([...readPack(pack)].map(([key, data]) => [key, [...new Uint8Array(data)]])).toEqual([['a?1', [1, 2, 3]], ['b?7', []], ['c?2', [255, 0]]])
  expect(() => readPack(pack.slice(0, -1))).toThrow()
})
