// The voice. It plays recorded clips when every word has one. If any is missing
// it uses the device's own Farsi voice for the whole sentence, so that the voice
// never changes halfway. With neither, it says nothing and reports the word:
// a sentence without its «نه» could mean the opposite.
import { attention, politeClip, saidFromParts, verbClip } from './clips'
import { findItem, verbForms } from '../data/board'
import { messageText, tokenLabel, tokenSpoken, type Token } from './grammar'
import { clipCount, hasClip, playClips, prepare, stopClips, type Step } from './player'

export type Problem =
  /** No recorded clips at all, and no Farsi voice on the device. */
  | { kind: 'no-voice' }
  /** This word has no clip, and the device can't say it. */
  | { kind: 'missing'; word: string }
  | { kind: 'failed' }

// ---------- Which clips ----------

function tokenClips(token: Token): string[] {
  if (token.kind === 'verb') {
    const form = token.negative ? `${token.form}_negative` : token.form
    const clip = verbClip(token.verb, verbForms(token.verb), form, token.person)
    return clip ? [clip] : []
  }
  if (saidFromParts[token.id]) return saidFromParts[token.id]!
  return [token.polite && findItem(token.id)?.label_polite ? politeClip(token.id) : token.id]
}

const isPhrase = (token: Token | undefined) => !!token && findItem(token.id)?.folder === 'phrases'
/** People take a breath before these. */
const newThought = new Set(['words-but', 'words-because'])

/** The clips of a sentence, with short pauses between words and longer ones between thoughts. */
export function clipSteps(tokens: Token[]): Step[] {
  return tokens.flatMap((token, i) => {
    const next = tokens[i + 1]
    const pause = isPhrase(token) || isPhrase(next) ? 0.35 : next && newThought.has(next.id) ? 0.22 : 0.07
    const clips = tokenClips(token)
    // «من … هستم»: leave the gap open for the name.
    return clips.map((clip, part) => ({ clip, pause: part < clips.length - 1 ? 0.5 : pause }))
  })
}

// ---------- The device's own voice ----------

const synth = () => (typeof window === 'undefined' ? undefined : window.speechSynthesis)

/** Only a real Farsi voice counts. Another language's voice would misread the words. */
export function findFarsiVoice(): SpeechSynthesisVoice | undefined {
  const voices = synth()?.getVoices() ?? []
  const language = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replace('_', '-')
  return (
    voices.find((voice) => language(voice) === 'fa-ir') ??
    voices.find((voice) => /^fa(-|$)/.test(language(voice)))
  )
}

/** Browsers load their voices late, so tell the app when the list changes. */
export function onVoicesChanged(listener: () => void): () => void {
  const speech = synth()
  speech?.addEventListener?.('voiceschanged', listener)
  return () => speech?.removeEventListener?.('voiceschanged', listener)
}

function speakOnDevice(text: string, voice: SpeechSynthesisVoice): Promise<void> {
  return new Promise((done, fail) => {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.onend = () => done()
    utterance.onerror = (event) => {
      // Being cut off by the next word is normal, not a failure.
      if (event.error === 'interrupted' || event.error === 'canceled') done()
      else fail(new Error(event.error))
    }
    synth()!.speak(utterance)
  })
}

// ---------- Speaking ----------

/** Goes up with every start and stop, so an older sentence knows it is over. */
let turn = 0
/** Ends the wait for the current sentence. Some browsers never report a cancelled one. */
let interrupt = () => {}

export function stopSpeaking() {
  turn++
  interrupt()
  stopClips()
  synth()?.cancel()
}

interface Speech {
  text: string
  steps: Step[]
  /** What to name when a clip is missing, in the same order as the steps. */
  words: string[]
}

/** Call it from a tap. Resolves when it is over, with a problem if nothing was heard. */
function speak(speech: Speech, delay = 0): Promise<Problem | undefined> {
  stopSpeaking()
  const interrupted = new Promise<undefined>((done) => {
    interrupt = () => done(undefined)
  })
  return Promise.race([play(speech, delay), interrupted])
}

async function play({ text, steps, words }: Speech, delay: number): Promise<Problem | undefined> {
  const mine = turn
  const voice = findFarsiVoice()
  const missing = steps.findIndex((step) => !hasClip(step.clip))
  if (missing < 0 && steps.length > 0) {
    try {
      await playClips(steps, delay)
      return undefined
    } catch {
      if (mine !== turn) return undefined
      if (!voice) return { kind: 'failed' }
    }
  } else if (!voice) {
    return clipCount() === 0 ? { kind: 'no-voice' } : { kind: 'missing', word: words[missing] ?? text }
  }
  try {
    await speakOnDevice(text, voice)
    return undefined
  } catch {
    return mine === turn ? { kind: 'failed' } : undefined
  }
}

export const speakMessage = (tokens: Token[]) =>
  speak({
    text: messageText(tokens, tokenSpoken),
    steps: clipSteps(tokens),
    words: tokens.flatMap((token) => tokenClips(token).map(() => tokenLabel(token))),
  })

/** Waits for the two notes of the chime. */
export const speakAttention = () =>
  speak({ text: attention.text, steps: [{ clip: attention.id, pause: 0 }], words: [attention.text] }, 0.6)

/** Loads a word's clip ahead of time, so that the whole sentence starts at once. */
export const prepareToken = (token: Token) => prepare(tokenClips(token))
