// The ways to change a verb, for the panel and for the wheel.
import { applySlot, people, toNormal, verbText, withPerson, type VerbToken } from './grammar'
import type { Person } from '../data/board'

const slots = ['negative', 'past', 'that_form', 'command'] as const
export type Slot = 'normal' | (typeof slots)[number]

export interface VerbChoice<Name> {
  name: Name
  /** The verb is like this now. */
  on: boolean
  /** What pressing it makes of the verb. */
  next: VerbToken
  /** The verb in this form, also when it already is. */
  text: string
}

/** Only what this verb really has. The normal form comes first, whenever the verb isn't in it. */
export function verbChoices(verb: VerbToken, polite: boolean): { forms: VerbChoice<Slot>[]; people: VerbChoice<Person>[] } {
  const choice = <Name,>(name: Name, on: boolean, next: VerbToken | undefined): VerbChoice<Name>[] =>
    next ? [{ name, on, next, text: verbText(on ? verb : next)! }] : []
  const forYou = withPerson(verb, 'you')
  const forThem = withPerson(verb, 'he_she')
  // «باید» is the same for everyone.
  const hasPeople = !!forYou && !!forThem && verbText(forYou) !== verbText(forThem)
  return {
    forms: [
      ...choice<Slot>('normal', false, toNormal(verb)),
      ...slots.flatMap((slot) => choice<Slot>(slot, slot === 'negative' ? verb.negative : verb.form === slot, applySlot(verb, slot, polite))),
    ],
    people: hasPeople ? people.flatMap(({ person }) => choice(person, verb.person === person, withPerson(verb, person))) : [],
  }
}
