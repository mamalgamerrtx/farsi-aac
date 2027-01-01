// The voice. It plays recorded clips when every word has one. If any is missing, Mana
// says the whole sentence, so that the voice never changes halfway. On a device that
// hasn't downloaded her, the device's own Farsi voice does. With neither, it says
// nothing and reports the word: a sentence without its «نه» could mean the opposite.
import { attention, politeClip, saidFromParts, verbClip } from './clips'
import { findItem, verbForms } from '../data/board'
import {
  messageText, tokenLabel, tokenSpoken, type Token, type VerbToken, type WordToken,
} from './grammar'
import { CantSay, isManaHere, manaSeemsHere, sentenceWithMana, unreadable } from './mana'
import { typedText } from './message'
import { clipCount, hasClip, NotHere, playClips, playSound, prepare, stopClips, type Step } from './player'
import { splitText, suggest } from './typing'

export type Problem =
  /** No recorded clips at all, and no Farsi voice on the device. */
  | { kind: 'no-voice' }
  /** This word has no clip, and neither Mana nor the device can say it. */
  | { kind: 'missing'; word: string }
  /** No internet, and the clip isn't saved on the device. */
  | { kind: 'offline' }
  | { kind: 'failed' }

// ---------- Which clips ----------

interface SpokenPart extends Step {
  /** What to name when this part has no clip. */
  word: string
}

function tokenClips(token: WordToken | VerbToken): string[] {
  if (token.kind === 'verb') {
    const form = token.negative ? `${token.form}_negative` : token.form
    const clip = verbClip(token.verb, verbForms(token.verb), form, token.person)
    return clip ? [clip] : []
  }
  if (saidFromParts[token.id]) return saidFromParts[token.id]!
  return [token.polite && findItem(token.id)?.label_polite ? politeClip(token.id) : token.id]
}

const isPhrase = (token: Token | undefined) =>
  !!token && (token.kind === 'text' ? /\s/.test(token.text.trim()) : findItem(token.id)?.folder === 'phrases')
/** People take a breath before these. */
const newThought = new Set(['words-but', 'words-because'])
/** A name that no clip has. */
const noClip = ''

/** The clips of a sentence, with short pauses between words and longer ones between thoughts. */
export function clipSteps(tokens: Token[]): SpokenPart[] {
  return tokens.flatMap((token, i) => {
    const next = tokens[i + 1]
    const pause = isPhrase(token) || isPhrase(next) ? 0.35 : next && newThought.has(next.id) ? 0.22 : 0.07
    if (token.kind === 'text') {
      const parts = splitText(token.text)
      return parts.map(({ text, clip = noClip, stops }, part) => ({
        clip,
        word: text,
        pause: stops ? 0.35 : part < parts.length - 1 ? 0.07 : pause,
      }))
    }
    const clips = tokenClips(token)
    // «من … هستم»: leave the gap open for the name.
    return clips.map((clip, part) => ({
      clip,
      word: tokenLabel(token),
      pause: part < clips.length - 1 ? 0.5 : pause,
    }))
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

// ---------- Waiting for Mana ----------

/** `long` once the person would wonder why nothing is heard. Before that, «توقف» is enough. */
type Wait = 'none' | 'short' | 'long'
let wait: Wait = 'none'
let becomesLong: ReturnType<typeof setTimeout> | undefined
const waitListeners = new Set<() => void>()

function setWait(next: Wait) {
  clearTimeout(becomesLong)
  if (next === 'short') becomesLong = setTimeout(() => setWait('long'), 1000)
  if (next === wait) return
  wait = next
  for (const listener of waitListeners) listener()
}
export const isLongWait = () => wait === 'long'
export function onWait(listener: () => void): () => void {
  waitListeners.add(listener)
  return () => void waitListeners.delete(listener)
}

/** For a message that has changed: what Mana is still making would say the old one. */
export const stopWaiting = () => void (wait !== 'none' && stopSpeaking())

if (typeof document !== 'undefined') {
  // Phones pause a page that is out of sight. The sentence would come when the person is back, long after its moment.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stopWaiting()
  })
}

// ---------- Speaking ----------

/** Goes up with every start and stop, so an older sentence knows it is over. */
let turn = 0
/** Ends the wait for the current sentence. Some browsers never report a cancelled one. */
let interrupt = () => {}

export function stopSpeaking() {
  turn++
  setWait('none')
  interrupt()
  stopClips()
  synth()?.cancel()
}

interface Speech {
  text: string
  steps: SpokenPart[]
}

let speaking: Promise<unknown> = Promise.resolve()

/** Resolves when nothing is being said, also when more was said in the meantime. */
export async function whenQuiet() {
  for (let now; now !== speaking; ) {
    now = speaking
    await now
  }
}

/** Call it from a tap. Resolves when it is over, with a problem if nothing was heard. */
function speak(speech: Speech, delay = 0): Promise<Problem | undefined> {
  stopSpeaking()
  const interrupted = new Promise<undefined>((done) => {
    interrupt = () => done(undefined)
  })
  const spoken = Promise.race([play(speech, delay), interrupted])
  speaking = spoken
  return spoken
}

async function play({ text, steps }: Speech, delay: number): Promise<Problem | undefined> {
  const mine = turn
  const voice = findFarsiVoice()
  const missing = steps.findIndex((step) => !hasClip(step.clip))
  let problem: Problem
  if (missing < 0 && steps.length > 0) {
    try {
      await playClips(steps, delay)
      return undefined
    } catch (error) {
      if (mine !== turn) return undefined
      problem = { kind: error instanceof NotHere ? 'offline' : 'failed' }
    }
  } else {
    problem = clipCount() === 0 ? { kind: 'no-voice' } : { kind: 'missing', word: steps[missing]?.word ?? text }
  }

  let here = isManaHere()
  if (here !== false && problem.kind !== 'failed') {
    // Her sound comes later than the tap, so the sound system starts here.
    prepare([])
    here = await here
    if (mine !== turn) return undefined
    const foreign = unreadable(text)
    if (here && !foreign) {
      setWait('short')
      try {
        const sound = await sentenceWithMana(text)
        if (mine !== turn) return undefined
        setWait('none')
        await playSound(sound)
        return undefined
      } catch (error) {
        if (mine !== turn) return undefined
        setWait('none')
        if (error instanceof CantSay) problem = { kind: 'missing', word: error.word }
      }
    } else if (here && foreign) problem = { kind: 'missing', word: foreign }
  }

  if (!voice) return problem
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
  })

/**
 * Says a feeling with what was added about energy and body. Each of those is a sentence of its own, so one
 * without a sound can be left out and the rest still means the same. The problem is told either way.
 */
export async function speakFeeling(tokens: Token[]): Promise<Problem | undefined> {
  // Sound has to start in the tap itself.
  prepare([])
  const canSay = (token: Token) => clipSteps([token]).every((step) => hasClip(step.clip))
  const problem = await speakMessage(tokens)
  const rest = tokens.filter((token) => token.kind !== 'text' || canSay(token))
  if (problem?.kind !== 'missing' || rest.length === tokens.length || !rest.every(canSay)) return problem
  return (await speakMessage(rest)) ?? problem
}

/** Waits for the two notes of the chime. */
export const speakAttention = () =>
  speak({ text: attention.text, steps: [{ clip: attention.id, pause: 0, word: attention.text }] }, 0.6)

/** Loads a word's clip ahead of time, so that the whole sentence starts at once. */
export const prepareToken = (token: Token) => prepare(clipSteps([token]).map((step) => step.clip))

/**
 * Mana makes the sound of a message ahead of time, so that «بگو» starts sooner. Only when she is on the
 * device and will be needed: not for a word that is still being typed and may get a clip.
 */
export async function prepareMessage(tokens: Token[], isOver: () => boolean) {
  const typing = typedText(tokens)
  if (!manaSeemsHere() || clipSteps(tokens).every((step) => hasClip(step.clip)) || (typing && suggest(typing, 1).length > 0)) return
  // A word that is being said comes first.
  await whenQuiet()
  const text = messageText(tokens, tokenSpoken)
  if (!isOver() && !unreadable(text)) void sentenceWithMana(text).catch(() => undefined)
}

export type VoiceSource = 'recorded' | 'mana' | 'device' | 'none'

/** What will say a text, so that the person knows before they need it. */
export function voiceFor(text: string): VoiceSource {
  const parts = splitText(text)
  if (parts.length > 0 && parts.every(({ clip }) => clip && hasClip(clip))) return 'recorded'
  if (manaSeemsHere() && !unreadable(text)) return 'mana'
  return findFarsiVoice() ? 'device' : 'none'
}
