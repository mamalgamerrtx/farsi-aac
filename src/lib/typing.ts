// Gives typed Farsi a voice, and guesses the word being typed. The recorded clips
// can say most everyday words, so a typed sentence often works on a phone with no
// Farsi voice of its own.
import { items, voiceData } from '../data/board'
import { allClips } from './clips'
import { getPersonal, spokenText } from './personal'
import { ownPrefix } from './player'

const marks = /[\u064b-\u0652\u0670]/g

/** Puts Arabic letters and foreign digits in their Farsi form, and takes out what isn't heard. */
const tidy = (text: string) =>
  text
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ۀة]/g, 'ه')
    .replace(/[أٱ]/g, 'ا')
    .replace(/[٠-٩]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0x0660 + 0x06f0))
    .replace(/[0-9]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0x30 + 0x06f0))
    .replace(/[\s\u200b-\u200f\u0640.،؛:!…«»()"'-]/g, '')

/** «می‌خوام», «میخوام» and «می خوام» are the same to the ear, so they get the same key. */
const exactKey = (text: string) => tidy(text).replace(/؟+(?=.)/g, '')
export const looseKey = (text: string) => exactKey(text).replace(marks, '').replace(/؟/g, '')

/**
 * Everyday words that are read in two ways, where the clip has only one of them.
 * «این بده» is "this is bad", but the clip says "give". Saying the wrong word is
 * worse than saying none, so these are left to Mana or the device’s own voice.
 */
const readTwoWays = new Set(['کی', 'بده', 'بدی', 'بدم', 'بدین', 'نرم', 'نره', 'ببر'])

const numbers = ['یک', 'دو', 'سه', 'چهار', 'پنج', 'شیش', 'هفت', 'هشت', 'نُه', 'ده']
const inDigits = (value: number) => value.toLocaleString('fa')

const clips = allClips(voiceData)
const exact = new Map<string, string>()
const loose = new Map<string, string>()
const addTo = (map: Map<string, string>, key: string, id: string) => {
  if (!map.has(key)) map.set(key, id)
}
for (const { id, text } of clips) addTo(exact, exactKey(text), id)
// «نه» is "no" and «نُه» is nine: the plain spelling belongs to the word that is written plainly.
for (const plain of [true, false]) {
  for (const { id, text } of clips) {
    if ((exactKey(text) === looseKey(text)) === plain) addTo(loose, looseKey(text), id)
  }
}
for (const { id, also } of clips) for (const spelling of also ?? []) addTo(loose, looseKey(spelling), id)
numbers.forEach((word, i) => exact.set(exactKey(inDigits(i + 1)), exact.get(exactKey(word))!))

/** The person's own recordings, by what they say. */
function ownSounds(): Map<string, string> {
  const { name, buttons } = getPersonal()
  const sounds = new Map<string, string>()
  if (name?.sound) sounds.set(looseKey(name.text), name.sound)
  for (const button of buttons) {
    if (button.kind === 'own' && button.sound) sounds.set(looseKey(spokenText(button)), button.sound)
  }
  return sounds
}

function clipFor(text: string, own: Map<string, string>): string | undefined {
  const recorded = own.get(looseKey(text))
  if (recorded) return ownPrefix + recorded
  if (readTwoWays.has(exactKey(text).replace(/؟/g, ''))) return undefined
  return exact.get(exactKey(text)) ?? loose.get(looseKey(text))
}

export interface TextPart {
  /** The words this part says. */
  text: string
  /** Undefined when nothing recorded can say it. */
  clip?: string
  /** A comma or the end of a sentence follows. */
  stops: boolean
}

/** The longest clip or recording that comes next, e.g. «درست می‌کنم» rather than «درست». */
const longestPart = 8

export function splitText(text: string): TextPart[] {
  const own = ownSounds()
  // A mark that stands alone, like « ؟», belongs to the word before it.
  const words = text.trim().replace(/\s+(?=[؟!.،؛:]+(\s|$))/g, '').split(/\s+/).filter((word) => looseKey(word))
  const parts: TextPart[] = []
  for (let at = 0; at < words.length; ) {
    let size = Math.min(longestPart, words.length - at)
    let clip: string | undefined
    // A whole sentence can be one recording, however long it is.
    const rest = clipFor(words.slice(at).join(' '), own)
    if (rest) {
      size = words.length - at
      clip = rest
    }
    while (!clip && size > 0) {
      clip = clipFor(words.slice(at, at + size).join(' '), own)
      if (!clip) size--
    }
    const said = words.slice(at, at + Math.max(1, size)).join(' ')
    parts.push({ text: clip ? said : said.replace(/[؟!.،؛:]+$/, ''), clip, stops: /[؟!.،؛:]$/.test(said) })
    at += Math.max(1, size)
  }
  return parts
}

// ---------- Suggestions ----------

const longestSuggestion = 22
/** The board starts with the most useful words. Verb buttons show their "I" form. */
const boardOrder = new Map(items.map((item, i) => [item.verb ? `${item.verb}-present-I` : item.id, i]))
/** The words on the board first, then the other verb forms. */
const dictionary = clips
  .filter((clip) => clip.stage < 3 && clip.text.length <= longestSuggestion && !clip.text.includes('…'))
  .map((clip) => ({ text: clip.text, key: looseKey(clip.text), order: boardOrder.get(clip.id) ?? clip.stage * 1000 }))
  .sort((a, b) => a.order - b.order)

export interface Suggestion {
  word: string
  /** The whole text once the suggestion is taken, ready for the next word. */
  text: string
}

/** Words that start like the one being typed. The person's own words come first. */
export function suggest(text: string, count: number): Suggestion[] {
  const { name, buttons } = getPersonal()
  const own = [
    ...(name ? [name.text] : []),
    ...buttons.flatMap((button) => (button.kind === 'own' ? [button.label] : [])),
  ].map((word) => ({ text: word, key: looseKey(word) }))

  const found = new Map<string, Suggestion>()
  if (!text || /\s$/.test(text)) return []
  // «درست م» can become «درست می‌کنم», so try the last words together first.
  const starts = [...text.matchAll(/\S+/g)].map((match) => match.index).slice(-3)
  for (const start of starts) {
    const typed = looseKey(text.slice(start))
    if (!typed) continue
    for (const word of [...own, ...dictionary]) {
      if (found.size === count) return [...found.values()]
      if (word.key.length <= typed.length || !word.key.startsWith(typed) || found.has(word.text)) continue
      found.set(word.text, { word: word.text, text: `${text.slice(0, start)}${word.text} ` })
    }
  }
  return [...found.values()]
}
