// Puts the voice clips in packs, for people who download them for offline use.
// `npm run build` writes the packs into dist/, and `npm run dev` makes them when asked.
import { readFileSync, statSync } from 'node:fs'
import type { Plugin } from 'vite'
import { clipKey, newestClips, packFile, packsOf, writePack, type Clips } from '../src/lib/packs.ts'

const readClips = () => JSON.parse(readFileSync('src/data/voice.json', 'utf8')) as Clips
const fileOf = (id: string) => `public/voice/${id}.mp3`

/** For the size beside the download button. */
export const voiceBytes = () => Object.keys(readClips()).reduce((sum, id) => sum + statSync(fileOf(id)).size, 0)

function* packedFiles(): Generator<[file: string, make: () => Uint8Array | string]> {
  const clips = readClips()
  yield [newestClips, () => JSON.stringify(clips)]
  for (const [i, ids] of packsOf(clips).entries()) {
    yield [packFile(i), () => writePack(ids.map((id) => [clipKey(id, clips), readFileSync(fileOf(id))]))]
  }
}

export function voicePacks(): Plugin {
  return {
    name: 'voice-packs',
    generateBundle() {
      for (const [fileName, make] of packedFiles()) this.emitFile({ type: 'asset', fileName, source: make() })
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const wanted = request.url?.split('?')[0]
        for (const [file, make] of packedFiles()) if (wanted === `/${file}`) return void response.end(make())
        next()
      })
    },
  }
}
