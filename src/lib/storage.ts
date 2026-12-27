// Everything is saved on this device only. Nothing is sent anywhere.
import { findItem } from '../data/board'
import { tokenLabel, type Token } from './grammar'
import { emptyMessage, type MessageState } from './message'

export interface Settings {
  /** Use «شما» in phrases that speak to someone. */
  polite: boolean
  /** Say each word when its button is pressed. */
  sayEachWord: boolean
  /** Show English under the words, for people who don't read Farsi. */
  showEnglish: boolean
}

export const defaultSettings: Settings = { polite: false, sayEachWord: true, showEnglish: false }

const messageKey = 'farsi-aac:message'
const settingsKey = 'farsi-aac:settings'

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private browsing or a full disk: the board still works, it just won't remember.
  }
}

/** Drops words that a later word list no longer has. */
const knownTokens = (tokens: unknown): Token[] =>
  Array.isArray(tokens)
    ? tokens.filter((token): token is Token => !!token && !!findItem(token.id) && !!tokenLabel(token))
    : []

export function loadMessage(): MessageState {
  const saved = read(messageKey) as Partial<MessageState> | null
  if (!saved) return emptyMessage
  return {
    tokens: knownTokens(saved.tokens),
    cleared: (Array.isArray(saved.cleared) ? saved.cleared : [])
      .map(knownTokens)
      .filter((tokens) => tokens.length > 0),
  }
}

export const saveMessage = (message: MessageState) => write(messageKey, message)
export const loadSettings = (): Settings => ({
  ...defaultSettings,
  ...(read(settingsKey) as Partial<Settings> | null),
})
export const saveSettings = (settings: Settings) => write(settingsKey, settings)
