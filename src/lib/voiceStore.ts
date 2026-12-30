// The voice clips that are saved on this device, so that they play without internet.
// voices.ts decides which ones. This file only keeps them.
import { database } from './database'

const use = database('farsi-aac-voice', 'clips')

/** The keys of what is saved, so that nobody has to ask the database before every word. */
let keys: Set<string> | undefined

/** Reads the list from the device the first time. Throws when the browser keeps nothing. */
export const loadKeys = async (): Promise<Set<string>> =>
  (keys ??= new Set((await use('readonly', (store) => store.getAllKeys())) as string[]))

export const isKept = (key: string) => !!keys?.has(key)

export const readClip = (key: string): Promise<ArrayBuffer | undefined> => use('readonly', (store) => store.get(key))

/** All of them or none. */
export async function keepClips(clips: Map<string, ArrayBuffer>) {
  if (clips.size === 0) return
  const known = await loadKeys()
  await use('readwrite', (store) => {
    let last!: IDBRequest
    for (const [key, data] of clips) last = store.put(data, key)
    return last
  })
  for (const key of clips.keys()) known.add(key)
}

export async function dropClips(dropped: string[]) {
  if (dropped.length === 0) return
  const known = await loadKeys()
  // First, so that nothing asks for one that is on its way out.
  for (const key of dropped) known.delete(key)
  await use('readwrite', (store) => {
    let last!: IDBRequest
    for (const key of dropped) last = store.delete(key)
    return last
  })
}
