// The listening page. It runs only on this computer and needs no internet.
import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer, type IncomingMessage } from 'node:http'
import { join } from 'node:path'
import { stageNames } from '../src/lib/clips.ts'
import {
  addTakes, chooseVoice, clipById, clips, readSample, readTakes, sampleClips, sampleFile, saveSaying, sayings,
  setStatus, settings, soundFile, type Take,
} from './store.ts'

const port = 5180
/** The page sends its own recordings as plain samples at this rate. */
const ownRate = 24000

function state() {
  const { voice, voicesToTry } = settings()
  const takes = readTakes()
  const sayingOf = sayings()
  const samples = [...new Set([...voicesToTry, ...(voice ? [voice] : [])])]
    .map((name) => ({ name, clips: readSample(name)?.map((clip) => clip.id) }))
    .filter((sample) => sample.clips)
  return {
    voice,
    stageNames,
    samples,
    sampleIds: sampleClips().map((clip) => clip.id),
    clips: clips.map((clip) => {
      const take: Take | undefined = existsSync(soundFile(clip.id)) ? takes[clip.id] : undefined
      const old = take && (take.text !== clip.text || (take.source === 'gemini' && take.voice !== voice))
      return { ...clip, say: sayingOf(clip), take: old ? undefined : take }
    }),
  }
}

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const parts: Buffer[] = []
  let size = 0
  for await (const part of request) {
    size += part.length
    if (size > 20_000_000) throw new Error('That recording is too long.')
    parts.push(part)
  }
  return Buffer.concat(parts)
}

const knownClip = (id: string) => {
  const clip = clipById.get(id)
  if (!clip) throw new Error(`There is no clip called ${id}.`)
  return clip
}

async function change(path: string, body: Buffer) {
  if (path.startsWith('/own/')) {
    const clip = knownClip(path.slice(5))
    const samples = new Float32Array(Math.floor(body.length / 2))
    for (let i = 0; i < samples.length; i++) samples[i] = body.readInt16LE(i * 2) / 32768
    const silent = addTakes([{ clip, sound: { samples, rate: ownRate } }], { source: 'own' })
    if (silent.length > 0) throw new Error('I heard nothing in that recording.')
    return
  }
  const data = JSON.parse(body.toString())
  if (path === '/status') setStatus(data)
  else if (path === '/say') saveSaying(knownClip(data.id), String(data.say).trim())
  else if (path === '/choose') chooseVoice(String(data.voice))
  else throw new Error('Unknown request.')
}

export function startReview() {
  const address = `http://localhost:${port}`
  const server = createServer(async (request, response) => {
    // Only this page may talk to this server, not another website in the same browser.
    const { host, origin } = request.headers
    if (host !== `localhost:${port}` || (origin && origin !== address)) {
      response.writeHead(403).end()
      return
    }
    const path = decodeURIComponent(new URL(request.url!, address).pathname)
    try {
      if (request.method === 'POST') {
        if (origin !== address) throw new Error('Unknown request.')
        await change(path, await readBody(request))
        response.end(JSON.stringify(state()))
      } else if (path === '/') {
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.end(readFileSync(join(import.meta.dirname, 'review.html')))
      } else if (path === '/state') {
        response.end(JSON.stringify(state()))
      } else if (path.startsWith('/clip/')) {
        response.setHeader('Content-Type', 'audio/mpeg')
        response.end(readFileSync(soundFile(knownClip(path.slice(6)).id)))
      } else if (path.startsWith('/sample/')) {
        const [voice, id] = path.slice(8).split('/')
        const sample = state().samples.find(({ name }) => name === voice)
        if (!sample) throw new Error('There is no such sample.')
        response.setHeader('Content-Type', 'audio/mpeg')
        response.end(readFileSync(sampleFile(sample.name, knownClip(id ?? '').id)))
      } else {
        response.writeHead(404).end()
      }
    } catch (error) {
      response.writeHead(400).end((error as Error).message)
    }
  })
  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error(error.code === 'EADDRINUSE' ? `The listening page is already open: ${address}` : error.message)
    process.exitCode = 1
  })
  server.listen(port, 'localhost', () => {
    console.log(`Listening page: ${address}\nPress Ctrl+C here when you finish.`)
    if (process.env.VOICE_TEST_FOLDER) return
    const [open, ...before] =
      process.platform === 'win32' ? ['cmd', '/c', 'start'] : [process.platform === 'darwin' ? 'open' : 'xdg-open']
    // If no browser opens, the address above still works.
    execFile(open!, [...before, address], () => {})
  })
}
