// Turns button presses into words, and picks the right form of each verb.
import {
  findItem,
  thatFormAfter,
  verbForms,
  type Item,
  type Person,
  type VerbForm,
} from '../data/board'

export type Token = WordToken | VerbToken | TextToken

export interface WordToken {
  kind: 'word'
  id: string
  /** Chosen when pressed, so changing the «شما» switch never rewrites a message. */
  polite: boolean
}

export interface VerbToken {
  kind: 'verb'
  id: string
  verb: string
  form: VerbForm
  negative: boolean
  person: Person
  /** The form and person to go back to when a form is switched off. */
  startForm: VerbForm
  startPerson: Person
}

/** Typed words, or a button that the person made. */
export interface TextToken {
  kind: 'text'
  /** The button's id, or `typed`. */
  id: string
  /** Kept here, so changing the button later never rewrites a message. */
  text: string
}

export const typed = 'typed'
export const textToken = (id: string, text: string): TextToken => ({ kind: 'text', id, text })

/** The ways to change the last verb. */
export type StripSlot = 'negative' | 'past' | 'that_form' | 'command' | 'other_people'

export const people: { person: Person; label: string }[] = [
  { person: 'I', label: 'من' },
  { person: 'you', label: 'تو' },
  { person: 'he_she', label: 'اون' },
  { person: 'we', label: 'ما' },
  { person: 'you_plural', label: 'شما' },
  { person: 'they', label: 'اونا' },
]

const pronouns: Record<string, Person> = {
  'home-i': 'I',
  'home-you-informal': 'you',
  'home-he-she': 'he_she',
  'home-we': 'we',
  'home-you-polite': 'you_plural',
  'home-they': 'they',
}

/** After one of these, a pronoun isn't doing the action: «با تو می‌رم». */
const prepositions = new Set([
  'home-with',
  'home-from-than',
  'home-to',
  'home-for',
  'home-in-at',
  'words-like-similar-to',
  'words-without',
])
const objectMarker = 'home-ra'

/** These start a new thought, so «می‌خوام» no longer changes the next verb. */
const newThought = new Set(['words-but', 'words-because'])

// ---------- Text ----------

export function verbText(token: VerbToken): string | undefined {
  const key = token.negative ? (`${token.form}_negative` as const) : token.form
  return verbForms(token.verb)[key]?.[token.person]
}

const politeText = (item: Item, polite: boolean) => (polite && item.label_polite) || undefined

export function tokenLabel(token: Token): string {
  if (token.kind === 'verb') return verbText(token) ?? ''
  if (token.kind === 'text') return token.text.trim()
  const item = findItem(token.id)
  return item ? (politeText(item, token.polite) ?? item.label) : ''
}

export function tokenSpoken(token: Token): string {
  if (token.kind === 'verb') return verbText(token) ?? ''
  if (token.kind === 'text') return token.text.trim()
  const item = findItem(token.id)
  return item ? (politeText(item, token.polite) ?? item.spoken) : ''
}

/** Whole sentences keep their own question mark, even with more words after them. */
const isSentence = (token: Token) => token.kind === 'text' || findItem(token.id)?.folder === 'phrases'

/** The text of each word. The question mark of «می‌شه؟» moves to the last one. */
export function messageParts(tokens: Token[], textOf: (token: Token) => string): string[] {
  let question = false
  const words = tokens.map((token, i) => {
    const text = textOf(token)
    if (i === tokens.length - 1 || !text.endsWith('؟') || isSentence(token)) return text
    question = true
    return text.slice(0, -1)
  })
  const last = words.at(-1)
  return question && last && !last.endsWith('؟') ? [...words.slice(0, -1), `${last}؟`] : words
}

export const messageText = (tokens: Token[], textOf: (token: Token) => string): string =>
  messageParts(tokens, textOf).join(' ')

// ---------- Adding a word ----------

/** Who is doing the action: the last pronoun that is a subject. */
function subjectOf(words: Token[]): Person | undefined {
  for (let i = words.length - 1; i >= 0; i--) {
    const person = pronouns[words[i]!.id]
    const before = words[i - 1]?.id ?? ''
    const after = words[i + 1]?.id
    if (person && !prepositions.has(before) && after !== objectMarker) return person
  }
  return undefined
}

/** «باید» is the same for everyone, so «باید من برم» is still one sentence. */
const saysWho = (token: VerbToken) => verbText({ ...token, person: 'I' }) !== verbText({ ...token, person: 'they' })

/**
 * The person is done with «می‌خوام» and says something new, so it no longer changes the next verb.
 * That is when they press the same verb again, or the same person: «من آب می‌خوام من می‌رم».
 * Someone else can still be part of what they want: «می‌خوام تو بری».
 */
function startsAgain(item: Item, message: Token[], linkedAt: number): boolean {
  const linked = message[linkedAt] as VerbToken
  if (linked.id === item.id) return true
  const subject = subjectOf(message.slice(linkedAt + 1))
  if (saysWho(linked)) return subject === linked.person
  const verbBefore = message.slice(0, linkedAt).findLastIndex((token) => token.kind === 'verb')
  return subject !== undefined && subject === subjectOf(message.slice(verbBefore + 1, linkedAt))
}

function newVerb(item: Item, message: Token[]): VerbToken {
  const forms = verbForms(item.verb!)
  const lastVerbAt = message.findLastIndex((token) => token.kind === 'verb')
  const lastVerb = message[lastVerbAt] as VerbToken | undefined
  const between = message.slice(lastVerbAt + 1)

  const thoughtAt = between.findLastIndex((token) => newThought.has(token.id))
  const sinceThought = between.slice(thoughtAt + 1)
  const linkedVerb =
    thoughtAt < 0 && lastVerb && thatFormAfter.has(lastVerb.id) ? lastVerb : undefined

  const wantsThatForm =
    (linkedVerb !== undefined && !startsAgain(item, message, lastVerbAt)) || sinceThought.some((token) => thatFormAfter.has(token.id))

  // «تو می‌خوای» then «می‌رم» gives «بری»: the second verb keeps the same person.
  let person = subjectOf(sinceThought) ?? subjectOf(between) ?? linkedVerb?.person ?? 'I'
  let form: VerbForm = 'present'
  if (wantsThatForm && forms.that_form) form = 'that_form'
  if (!forms.present) {
    // «تموم شد» only exists in the past, about a thing.
    form = 'past'
    person = 'he_she'
  }
  return {
    kind: 'verb',
    id: item.id,
    verb: item.verb!,
    form,
    negative: false,
    person,
    startForm: form,
    startPerson: person,
  }
}

export function newToken(item: Item, message: Token[], polite: boolean): Token {
  return item.verb ? newVerb(item, message) : { kind: 'word', id: item.id, polite }
}

// ---------- Changing the verb ----------

/** What the verb becomes when a form is pressed, or undefined if it has no such form. */
export function applySlot(
  token: VerbToken,
  slot: Exclude<StripSlot, 'other_people'>,
  polite: boolean,
): VerbToken | undefined {
  let next: VerbToken
  if (slot === 'negative') {
    next = { ...token, negative: !token.negative }
  } else if (token.form === slot) {
    const form = token.startForm === slot ? 'present' : token.startForm
    next = { ...token, form, person: token.startPerson }
  } else {
    next = { ...token, form: slot, person: token.startPerson }
    if (slot === 'command') {
      next.person = polite || token.startPerson === 'you_plural' ? 'you_plural' : 'you'
    }
  }
  return verbText(next) === undefined ? undefined : next
}

/** The plain verb, as its card says it, or undefined if it already is or has none: «تموم شد» is always past. */
export function toNormal(token: VerbToken): VerbToken | undefined {
  if (token.form === 'present' && !token.negative) return undefined
  const next: VerbToken = { ...token, form: 'present', negative: false, person: token.startPerson, startForm: 'present' }
  return verbText(next) === undefined ? undefined : next
}

/** The same verb for another person, or undefined if it has no such form. */
export function withPerson(token: VerbToken, person: Person): VerbToken | undefined {
  const next = { ...token, person, startPerson: person }
  if (verbText(next) !== undefined) return next
  // Only «تو» and «شما» can be told to do something.
  const statement = { ...next, form: token.startForm }
  return verbText(statement) === undefined ? undefined : statement
}

export const lastVerbIndex = (message: Token[]) =>
  message.findLastIndex((token) => token.kind === 'verb')
