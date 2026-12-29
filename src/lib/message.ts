// The message being built, and the cleared messages that can come back.
import { lastVerbIndex, messageText, textToken, tokenLabel, typed, type Token, type VerbToken } from './grammar'

export interface MessageState {
  tokens: Token[]
  /** Cleared messages, newest last. */
  cleared: Token[][]
  /** Everything in the message is in the history already. */
  kept?: boolean
  /** The message as it was before the person started deleting it. */
  whole?: Token[]
}

export type MessageAction =
  /** `kept` when these words went into the history on their own. */
  | { type: 'add'; tokens: Token[]; kept?: boolean }
  /** Changes the text being typed, or starts one. */
  | { type: 'type'; text: string }
  | { type: 'change-verb'; token: VerbToken }
  | { type: 'delete-last' }
  | { type: 'clear' }
  | { type: 'restore' }
  /** «بگو» was pressed, so the message is in the history. */
  | { type: 'said' }
  /** Takes back the promise to bring cleared messages back: those with this text, or all. */
  | { type: 'forget'; text?: string }
  /** Another message takes its place, for the guide. */
  | { type: 'replace'; message: MessageState }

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
  const { tokens, cleared, kept } = state
  const deleting = { cleared, kept, whole: state.whole ?? tokens }
  switch (action.type) {
    case 'add':
      return { cleared, tokens: [...tokens, ...action.tokens], kept: action.kept && (kept || tokens.length === 0) }
    case 'type': {
      const text = typedText(tokens)
      const before = text === undefined ? tokens : tokens.slice(0, -1)
      if (!action.text || text?.startsWith(action.text)) {
        return { ...deleting, tokens: action.text ? [...before, textToken(typed, action.text)] : before }
      }
      return { cleared, tokens: [...before, textToken(typed, action.text)] }
    }
    case 'change-verb': {
      const at = lastVerbIndex(tokens)
      return { cleared, tokens: tokens.map((token, i) => (i === at ? action.token : token)) }
    }
    case 'delete-last':
      return { ...deleting, tokens: withoutLast(tokens) }
    case 'clear':
      if (tokens.length === 0) return state
      return { tokens: [], cleared: [...cleared, tokens].slice(-clearedToKeep) }
    case 'restore': {
      const last = cleared.at(-1)
      return last ? { tokens: last, cleared: cleared.slice(0, -1), kept: true } : state
    }
    case 'replace':
      return action.message
    case 'said':
      return { ...state, kept: true }
    case 'forget':
      return {
        ...state,
        cleared: action.text === undefined ? [] : cleared.filter((each) => messageText(each, tokenLabel) !== action.text),
      }
  }
}

/** The message that an action takes off the screen, if the history doesn't have it yet. */
export function leaving(state: MessageState, action: MessageAction): Token[] | undefined {
  if (state.kept || state.tokens.length === 0 || messageReducer(state, action).tokens.length > 0) return undefined
  const left = action.type === 'clear' ? state.tokens : (state.whole ?? state.tokens)
  // One typed letter is a slip, not a message.
  return left.length === 1 && typedText(left)?.trim().length === 1 ? undefined : left
}
