// The message being built, and the cleared messages that can come back.
import type { Token, VerbToken } from './grammar'
import { lastVerbIndex } from './grammar'

export interface MessageState {
  tokens: Token[]
  /** Cleared messages, newest last. */
  cleared: Token[][]
}

export type MessageAction =
  | { type: 'add'; token: Token }
  | { type: 'change-verb'; token: VerbToken }
  | { type: 'delete-last' }
  | { type: 'clear' }
  | { type: 'restore' }

export const emptyMessage: MessageState = { tokens: [], cleared: [] }
const clearedToKeep = 5

export function messageReducer(state: MessageState, action: MessageAction): MessageState {
  const { tokens, cleared } = state
  switch (action.type) {
    case 'add':
      return { ...state, tokens: [...tokens, action.token] }
    case 'change-verb': {
      const at = lastVerbIndex(tokens)
      return { ...state, tokens: tokens.map((token, i) => (i === at ? action.token : token)) }
    }
    case 'delete-last':
      return { ...state, tokens: tokens.slice(0, -1) }
    case 'clear':
      if (tokens.length === 0) return state
      return { tokens: [], cleared: [...cleared, tokens].slice(-clearedToKeep) }
    case 'restore': {
      const last = cleared.at(-1)
      return last ? { tokens: last, cleared: cleared.slice(0, -1) } : state
    }
  }
}
