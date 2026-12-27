// npm run voice            what is done and what comes next
// npm run voice sample     the same 24 clips in a few voices, to choose one
// npm run voice review     listen, mark bad clips, use your own recordings
// npm run voice make       make the clips that are missing or marked bad
// npm run voice voices     voices that Google lists as made for Farsi
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { stageNames, type Clip, type Stage } from '../src/lib/clips.ts'
import { cut, CutError } from './cut.ts'
import { DailyLimit, farsiVoices, readKey, sayLines, SlowDown } from './gemini.ts'
import { startReview } from './review.ts'
import { toWav, type Sound } from './sound.ts'
import {
  addTakes, clips, clipsToMake, readSample, readTakes, refresh, sampleClips, saveSample, sayings, settings,
  workFolder, type NewSound,
} from './store.ts'

const wait = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000))
const howMany = (count: number, thing: string) => `${count.toLocaleString('en')} ${thing}${count === 1 ? '' : 's'}`

let lastRequest = 0

/** Asks for one recording at the free plan's pace, and waits when Google says to. */
async function record(items: Clip[], voice: string, key: string): Promise<NewSound[]> {
  const { model, style, secondsBetweenRequests } = settings()
  const sayingOf = sayings()
  for (let tries = 1; ; tries++) {
    await wait(Math.max(0, secondsBetweenRequests - (Date.now() - lastRequest) / 1000))
    lastRequest = Date.now()
    try {
      const sound = await sayLines(items.map(sayingOf), { key, voice, model, style })
      try {
        return cut(sound, items.map((item) => item.text)).map((piece, i) => ({ clip: items[i]!, ...piece }))
      } catch (error) {
        if (error instanceof CutError) keepRefused(sound, items, error)
        throw error
      }
    } catch (error) {
      if (!(error instanceof SlowDown)) throw error
      // Three times in a row means the day's limit, even if Google doesn't say so.
      if (tries === 3) throw new DailyLimit()
      console.log(`  Google asked for a break. Waiting ${Math.ceil(error.waitSeconds)} seconds.`)
      await wait(error.waitSeconds)
    }
  }
}

/** A recording that couldn't be cut is kept, so the cutting can be improved from it. */
function keepRefused(sound: Sound, items: Clip[], error: Error) {
  const folder = join(workFolder, 'refused')
  mkdirSync(folder, { recursive: true })
  const name = join(folder, new Date().toISOString().replaceAll(':', '-'))
  writeFileSync(`${name}.wav`, toWav(sound))
  writeFileSync(`${name}.txt`, `${error.message}\n\n${items.map((item) => `${item.id}\t${item.text}`).join('\n')}\n`)
}

const outOfRequests =
  "Today's free requests are used up. Nothing is lost.\n" +
  'Run the same command again after midnight Pacific time, and it carries on from here.'

async function sample(voices: string[]) {
  const key = readKey()
  for (const voice of voices) {
    if (readSample(voice)) {
      console.log(`${voice}: already made.`)
      continue
    }
    process.stdout.write(`${voice}: making ${howMany(sampleClips().length, 'clip')}... `)
    try {
      saveSample(voice, await record(sampleClips(), voice, key))
      console.log('done.')
    } catch (error) {
      if (!(error instanceof CutError)) throw error
      console.log(`couldn't be cut apart. ${error.message}\n  Run the command again to try it once more.`)
    }
  }
  console.log('\nNext: npm run voice review')
}

async function make() {
  const { voice, clipsPerRequest } = settings()
  if (!voice) throw new Error('Choose a voice first: npm run voice sample, then npm run voice review')
  let queue = clipsToMake()
  if (queue.length === 0) return console.log('Every clip is made. To check them: npm run voice review')

  const key = readKey()
  let size = clipsPerRequest
  let refusals = 0
  let made = 0
  console.log(`${howMany(queue.length, 'clip')} to make with ${voice}. Press Ctrl+C to stop at any time.`)
  try {
    while (queue.length > 0) {
      const batch = queue.slice(0, size)
      try {
        const silent = addTakes(await record(batch, voice, key), { source: 'gemini', voice })
        // Silent ones go to the back of the line, with a new chance next time.
        queue = queue.slice(batch.length)
        made += batch.length - silent.length
        refusals = 0
        console.log(`  ${batch[0]!.text} … ${batch.at(-1)!.text}: ${batch.length - silent.length} saved, ${queue.length.toLocaleString('en')} to go`)
      } catch (error) {
        if (!(error instanceof CutError)) throw error
        if (++refusals === 3) {
          throw new Error(
            "Three recordings in a row couldn't be cut apart, so I stopped before using up today's requests.\n" +
              'They are in voice/work/refused. Send one .wav and its .txt to Claude to fix the cutting.',
          )
        }
        size = Math.max(1, Math.ceil(size / 2))
        console.log(`  Not saved: ${error.message}\n  Trying again with ${howMany(size, 'clip')} at a time.`)
      }
    }
  } finally {
    if (made > 0) console.log(`\n${howMany(made, 'new clip')} made. To check them: npm run voice review`)
  }
}

function status() {
  refresh()
  const { voice, voicesToTry } = settings()
  const missing = new Set(clipsToMake().map((clip) => clip.id))
  const takes = Object.values(readTakes())
  console.log(`Voice: ${voice ?? 'not chosen yet'}\n`)
  for (const stage of [1, 2, 3] as Stage[]) {
    const all = clips.filter((clip) => clip.stage === stage)
    const done = all.filter((clip) => !missing.has(clip.id)).length
    console.log(`  ${stage}. ${stageNames[stage]}: ${done} of ${all.length}`)
  }
  const bad = takes.filter((take) => take.status === 'bad').length
  const unheard = takes.filter((take) => take.status === 'new').length
  console.log(`\n  Not heard yet: ${unheard}. Marked bad: ${bad}.\n`)
  const next = voice
    ? missing.size > 0 ? 'make' : 'review'
    : voicesToTry.some(readSample) ? 'review' : 'sample'
  console.log(`Next: npm run voice ${next}`)
}

async function listVoices() {
  const voices = await farsiVoices(readKey())
  if (voices.length === 0) return console.log('Google lists no voice made for Farsi. Its general voices still speak it.')
  for (const { id, display_name, gender, pitch, description } of voices) {
    console.log([id, display_name, gender, pitch && `${pitch} pitch`, description].filter(Boolean).join(' | '))
  }
  console.log('\nTo hear one: npm run voice sample NAME, with the name from the start of its line')
}

const [command, ...names] = process.argv.slice(2)
try {
  if (!command) status()
  else if (command === 'sample') await sample(names.length > 0 ? names : settings().voicesToTry)
  else if (command === 'make') await make()
  else if (command === 'review') startReview()
  else if (command === 'voices') await listVoices()
  else throw new Error(`I don't know "${command}". Use sample, review, make or voices.`)
} catch (error) {
  console.error(`\n${error instanceof DailyLimit ? outOfRequests : (error as Error).message}`)
  process.exitCode = 1
}
