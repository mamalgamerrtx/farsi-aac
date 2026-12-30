import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { findItem } from '../data/board'
import { newToken, type Token } from './grammar'

vi.mock('../data/voice.json', () => ({
  default: { 'home-i': 1, 'want-present-I': 3, 'home-no': 1, 'phrase-12': 1, 'home-water': 1, attention: 1 },
}))

/** A stand-in for the browser's sound system. Every clip lasts one second, with 0.1 s of silence around it. */
class FakeAudio {
  static state = 'running'
  static all: { url: string; at: number; length: number; stopped: boolean; end: () => void }[] = []
  static made = 0
  static last: FakeAudio | undefined
  state = FakeAudio.state
  currentTime = 0
  destination = {}
  constructor() {
    FakeAudio.made++
    FakeAudio.last = this
  }
  resume = () => (this.state === 'running' ? Promise.resolve() : new Promise<void>(() => {}))
  close = async () => {
    this.state = 'closed'
  }
  decodeAudioData = async (url: unknown) => ({
    url,
    length: 1200,
    sampleRate: 1000,
    getChannelData: () => Float32Array.from({ length: 1200 }, (_, i) => (i >= 100 && i < 1100 ? 0.5 : 0)),
  })
  createGain = () => ({
    gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} },
    connect: () => {},
    disconnect: () => {},
  })
  createBufferSource() {
    const source = {
      buffer: undefined as unknown as { url: string },
      onended: undefined as undefined | (() => void),
      connect: () => {},
      start(at: number, _from: number, length: number) {
        entry.url = source.buffer.url
        entry.at = at
        entry.length = length
        FakeAudio.all.push(entry)
      },
      stop: () => {
        entry.stopped = true
      },
    }
    const entry = { url: '', at: 0, length: 0, stopped: false, end: () => source.onended?.() }
    return source
  }
}

const tokens = (...ids: string[]) =>
  ids.reduce<Token[]>((message, id) => [...message, newToken(findItem(id)!, message, false)], [])
const played = () => FakeAudio.all.map((clip) => clip.url)
const soon = () => new Promise((done) => setTimeout(done, 5))
let speech: typeof import('./speech')

beforeEach(async () => {
  vi.resetModules()
  FakeAudio.all = []
  FakeAudio.made = 0
  FakeAudio.state = 'running'
  vi.stubGlobal('AudioContext', FakeAudio)
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => ({ ok: true, arrayBuffer: async () => url })),
  )
  speech = await import('./speech')
})
afterEach(() => vi.unstubAllGlobals())

function deviceVoice() {
  const speak = vi.fn((utterance: { onend: () => void }) => utterance.onend())
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text } })
  vi.stubGlobal('speechSynthesis', { getVoices: () => [{ lang: 'fa-IR' }], cancel: () => {}, speak })
  return speak
}

it('plays the clips of a sentence in order, without overlap and without the silence in the files', async () => {
  const done = speech.speakMessage(tokens('home-i', 'home-verb-want'))
  await soon()
  expect(played()).toEqual(['/voice/home-i.mp3?1', '/voice/want-present-I.mp3?3'])
  const [first, second] = FakeAudio.all
  expect(first!.length).toBeLessThan(1.06)
  const gap = second!.at - (first!.at + first!.length)
  expect(gap).toBeGreaterThan(0.05)
  expect(gap).toBeLessThan(0.1)
  second!.end()
  expect(await done).toBeUndefined()
})

it('loads a clip only once', async () => {
  void speech.speakMessage(tokens('home-no'))
  await soon()
  void speech.speakMessage(tokens('home-no'))
  await soon()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(FakeAudio.made).toBe(1)
})

it('stops the old sentence when a new one starts, and ends its wait', async () => {
  const old = speech.speakMessage(tokens('home-i', 'home-verb-want'))
  await soon()
  void speech.speakMessage(tokens('home-no'))
  expect(await old).toBeUndefined()
  expect(FakeAudio.all.slice(0, 2).every((clip) => clip.stopped)).toBe(true)
  await soon()
  expect(played().at(-1)).toBe('/voice/home-no.mp3?1')
})

it('does not start a sentence that was stopped while loading', async () => {
  const old = speech.speakMessage(tokens('home-no'))
  speech.stopSpeaking()
  expect(await old).toBeUndefined()
  await soon()
  expect(played()).toEqual([])
})

it('never says part of a sentence: it names the word with no clip', async () => {
  const problem = await speech.speakMessage(tokens('home-i', 'food-water', 'home-verb-want'))
  expect(problem).toEqual({ kind: 'missing', word: 'آب' })
  expect(played()).toEqual([])
})

it("uses the device's Farsi voice for the whole sentence when a clip is missing", async () => {
  const speak = deviceVoice()
  expect(await speech.speakMessage(tokens('home-i', 'food-water', 'home-verb-want'))).toBeUndefined()
  expect((speak.mock.lastCall![0] as unknown as { text: string }).text).toBe('من آب می‌خوام')
  expect(played()).toEqual([])
})

it('says so when a file will not load, and tries again next time', async () => {
  vi.mocked(fetch).mockResolvedValueOnce({ ok: false } as Response)
  expect(await speech.speakMessage(tokens('home-no'))).toEqual({ kind: 'failed' })
  void speech.speakMessage(tokens('home-no'))
  await soon()
  expect(played()).toHaveLength(1)
})

it('makes a new sound system when the phone has lost the old one', async () => {
  FakeAudio.state = 'interrupted'
  expect(await speech.speakMessage(tokens('home-no'))).toEqual({ kind: 'failed' })
  FakeAudio.state = 'running'
  void speech.speakMessage(tokens('home-no'))
  await soon()
  expect(FakeAudio.made).toBe(2)
  expect(played()).toHaveLength(1)
})

it('says that it is the internet when a clip is not on the device', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('No internet'))))
  expect(await speech.speakMessage(tokens('home-no'))).toEqual({ kind: 'offline' })
  expect(played()).toEqual([])
})

it('waits until nothing is being said, also when a new sentence takes over', async () => {
  void speech.speakMessage(tokens('home-no'))
  await soon()
  let quiet = false
  const waiting = speech.whenQuiet().then(() => (quiet = true))
  void speech.speakMessage(tokens('home-i'))
  await soon()
  expect(quiet).toBe(false)
  FakeAudio.all.at(-1)!.end()
  await waiting
  expect(quiet).toBe(true)
})

/** The person goes to another app and comes back. */
function goAway() {
  for (const state of ['hidden', 'visible'] as const) {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
    document.dispatchEvent(new Event('visibilitychange'))
  }
}

it('is heard at the first tap after another app, though the phone lost the old sound system', async () => {
  const done = speech.speakMessage(tokens('home-no'))
  await soon()
  FakeAudio.all.at(-1)!.end()
  await done
  goAway()
  void speech.speakMessage(tokens('home-i'))
  await soon()
  expect(FakeAudio.made).toBe(2)
  expect(played().at(-1)).toBe('/voice/home-i.mp3?1')
})

it('is heard at the first tap after a call that interrupted it', async () => {
  void speech.speakMessage(tokens('home-no'))
  await soon()
  FakeAudio.last!.state = 'interrupted'
  void speech.speakMessage(tokens('home-i'))
  await soon()
  expect(played().at(-1)).toBe('/voice/home-i.mp3?1')
})

it('does not cut off a sentence that went on while the page was out of sight', async () => {
  void speech.speakMessage(tokens('home-no'))
  await soon()
  goAway()
  tokens('home-i').forEach(speech.prepareToken)
  await soon()
  expect(FakeAudio.made).toBe(1)
})
