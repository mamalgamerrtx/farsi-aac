// The message being built, and the cleared messages that can come back.
import { lastVerbIndex, textToken, typed, type Token, type VerbToken } from './grammar'

export interface MessageState {
  tokens: Token[]
  /** Cleared messages, newest last. */
  cleared: Token[][]
}

export type MessageAction =
  | { type: 'add'; tokens: Token[] }
  /** Changes the text being typed, or starts one. */
  | { type: 'type'; text: string }
  | { type: 'change-verb'; token: VerbToken }
  | { type: 'delete-last' }
  | { type: 'clear' }
  | { type: 'restore' }

export const emptyMessage: MessageState = { tokens: [], cleared: [] }
const clearedToKeep = 5

/** The text being typed: only when it is the last thing in the message. */
export function typedText(tokens: Token[]): string | undefined {
  const last = tokens.at(-1)
  return last?.kind === 'text' && last.id === typed ? last.text : undefined
}

/** Takes away one button press, or one typed word. */
function withoutLast(tokens: Token[]): Token[] {
  const before = tokens.slice(0, -1)
  const shorter = typedText(tokens)?.trimEnd().match(/^.*\s/s)?.[0]
  return shorter?.trim() ? [...before, textToken(typed, shorter)] : before
}

export function messageReducer(state: MessageState, action: MessageAction): MessageState {
  const { tokens, cleared } = state
  switch (action.type) {
    case 'add':
      return { ...state, tokens: [...tokens, ...action.tokens] }
    case 'type': {
      const before = typedText(tokens) === undefined ? tokens : tokens.slice(0, -1)
      return { ...state, tokens: action.text ? [...before, textToken(typed, action.text)] : before }
    }
    case 'change-verb': {
      const at = lastVerbIndex(tokens)
      return { ...state, tokens: tokens.map((token, i) => (i === at ? action.token : token)) }
    }
    case 'delete-last':
      return { ...state, tokens: withoutLast(tokens) }
    case 'clear':
      if (tokens.length === 0) return state
      return { tokens: [], cleared: [...cleared, tokens].slice(-clearedToKeep) }
    case 'restore': {
      const last = cleared.at(-1)
      return last ? { tokens: last, cleared: cleared.slice(0, -1) } : state
    }
  }
}
