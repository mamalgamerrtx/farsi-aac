// What else a word can be, for the menu that opens when a finger rests on it.
// Only forms that the word list has, so every one of them has a voice.
import { findItem } from '../data/board'
import type { Token, WordToken } from './grammar'
import { verbChoices } from './verbChoices'

/** The same words for «شما» instead of «تو», or the other way around: «دوستت دارم» and «دوستتون دارم». */
export const otherAddress = (token: Token): WordToken | undefined =>
  token.kind === 'word' && findItem(token.id)?.label_polite ? { ...token, polite: !token.polite } : undefined

export function hasOtherForms(token: Token, polite: boolean): boolean {
  if (token.kind !== 'verb') return !!otherAddress(token)
  const { forms, people } = verbChoices(token, polite)
  return forms.length + people.length > 0
}
