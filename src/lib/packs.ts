// A full voice is thousands of small files, and asking for each one is slow. So the
// build also puts them in packs of 50. vite.config.ts writes the packs with this file,
// and the app opens them with it.

/** What voice.json holds: a clip's id, and a number that goes up when it is remade. */
export type Clips = Record<string, number>

/** A remade clip has a new key, so an old copy is never mistaken for it. */
export const clipKey = (id: string, clips: Clips) => `${id}?${clips[id]}`

const clipsInPack = 50

/** The ids in each pack. */
export function packsOf(clips: Clips): string[][] {
  const ids = Object.keys(clips)
  return Array.from({ length: Math.ceil(ids.length / clipsInPack) }, (_, i) =>
    ids.slice(i * clipsInPack, (i + 1) * clipsInPack))
}

export const packFile = (pack: number) => `voice-packs/${pack}.bin`
/** The clips of the newest version on the server. The app that is running may still be an older one. */
export const newestClips = 'voice-packs/clips.json'

/** The length of the list, the list of keys and sizes, and then the clips one after the other. */
export function writePack(clips: [key: string, data: Uint8Array][]): Uint8Array {
  const list = new TextEncoder().encode(JSON.stringify(clips.map(([key, data]) => [key, data.length])))
  const pack = new Uint8Array(4 + list.length + clips.reduce((sum, [, data]) => sum + data.length, 0))
  new DataView(pack.buffer).setUint32(0, list.length)
  pack.set(list, 4)
  let at = 4 + list.length
  for (const [, data] of clips) {
    pack.set(data, at)
    at += data.length
  }
  return pack
}

/** Throws when the pack isn't whole. */
export function readPack(pack: ArrayBuffer): Map<string, ArrayBuffer> {
  const length = new DataView(pack).getUint32(0)
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(pack, 4, length))) as [string, number][]
  let at = 4 + length
  const clips = new Map(list.map(([key, size]) => [key, pack.slice(at, (at += size))]))
  if (at !== pack.byteLength) throw new Error('This pack is cut short.')
  return clips
}
