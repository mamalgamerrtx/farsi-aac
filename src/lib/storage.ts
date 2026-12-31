// Everything is saved on this device only. Nothing is sent anywhere.
import { findItem } from '../data/board'
import { tokenLabel, type Token } from './grammar'
import { emptyMessage, type MessageState } from './message'
import type { Language } from './texts'
import type { ShakeStrength } from './shake'
import type { TiltSize } from './tilt'
import type { HoldSpeed } from './useHold'

export interface Settings {
  /** For the menus only. The words on the cards stay in Farsi. */
  language: Language
  /** Use «شما» in phrases that speak to someone. */
  polite: boolean
  /** Say each word when its button is pressed. */
  sayEachWord: boolean
  /** Show English under the words, for people who don't read Farsi. */
  showEnglish: boolean
  /** Show pictures on the buttons. */
  pictures: boolean
  /** Give each category its own color, instead of one for all. */
  manyColors: boolean
  /** Light words on a dark board, for eyes that a bright screen hurts. */
  dark: boolean
  /** Go to the next step by itself when a word is pressed. */
  nextStep: boolean
  /** What opens the other forms of a word: resting a finger on it, or any press on a verb. */
  opensForms: 'hold' | 'tap'
  /** How soon they open when a finger rests on the word, or never. A tap doesn't look at this. */
  hold: HoldSpeed | 'off'
  /** Shaking the phone clears the message. Off until someone wants it: a hand that moves a lot would lose words. */
  shake: boolean
  /** How hard a shake has to be. */
  shakeStrength: ShakeStrength
  /** A quick tilt of the phone deletes the last word. Off until someone wants it, like shaking. */
  tilt: boolean
  /** How far a tilt has to go. */
  tiltSize: TiltSize
  /** Keep what was said and written. See history.ts. */
  history: boolean
  /** Bigger buttons mean fewer on a page. */
  size: ButtonSize
  /** How the Farsi keyboard is laid out. Alphabetical has fewer, wider keys. */
  letters: 'standard' | 'alphabet'
}

export type ButtonSize = 'normal' | 'large' | 'largest'

export const defaultSettings: Settings = {
  language: 'fa',
  polite: false,
  sayEachWord: true,
  showEnglish: false,
  pictures: true,
  manyColors: true,
  dark: false,
  nextStep: true,
  opensForms: 'hold',
  hold: 'normal',
  shake: false,
  shakeStrength: 'normal',
  tilt: false,
  tiltSize: 'normal',
  history: true,
  size: 'normal',
  letters: 'standard',
}

const messageKey = 'farsi-aac:message'
const settingsKey = 'farsi-aac:settings'

export function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

/** False when it couldn't be saved. */
export function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    // Private browsing or a full disk: the board still works, it just won't remember.
    return false
  }
}

function isUsable(token: Token | null): boolean {
  if (!token) return false
  if (token.kind === 'text') return typeof token.text === 'string' && !!token.text.trim()
  return !!findItem(token.id) && !!tokenLabel(token)
}

/** Drops words that a later word list no longer has. */
export const usableTokens = (tokens: unknown): Token[] =>
  Array.isArray(tokens)
    ? tokens.filter((token): token is Token => isUsable(token))
    : []

export function loadMessage(): MessageState {
  const saved = read(messageKey) as Partial<MessageState> | null
  if (!saved) return emptyMessage
  return {
    tokens: usableTokens(saved.tokens),
    cleared: (Array.isArray(saved.cleared) ? saved.cleared : [])
      .map(usableTokens)
      .filter((tokens) => tokens.length > 0),
    kept: saved.kept === true,
  }
}

export const saveMessage = (message: MessageState) => void write(messageKey, message)
export const loadSettings = (): Settings => ({
  ...defaultSettings,
  ...(read(settingsKey) as Partial<Settings> | null),
})
export const saveSettings = (settings: Settings) => void write(settingsKey, settings)
