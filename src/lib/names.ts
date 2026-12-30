// Finds a first name in the list, also when it is written a little differently:
// «صحر» for «سحر», or "Hosein" and "Husain" for «حسین».
import { names } from '../data/board'
import type { NameItem } from './clips'
import { looseKey } from './typing'

/** Letters that sound the same become one, and double letters become single. */
const soundsLike: [RegExp, string][] = [
  [/[ثص]/g, 'س'], [/[ذضظ]/g, 'ز'], [/ط/g, 'ت'], [/ح/g, 'ه'], [/ق/g, 'غ'], [/[آعء]/g, 'ا'], [/ئ/g, 'ی'], [/ؤ/g, 'و'],
]
const farsiKey = (text: string) =>
  soundsLike.reduce((key, [letters, one]) => key.replace(letters, one), looseKey(text)).replace(/(.)\1+/g, '$1')

/** There is no one way to write a Farsi name in English letters, so the vowels count loosely. */
const latinKey = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/gh|q/g, 'g')
    .replace(/a[eiy]|e[iy]/g, 'i')
    .replace(/[eiy]+/g, 'i')
    .replace(/[ouw]+/g, 'u')
    .replace(/(.)\1+/g, '$1')
    // «فاطمه» is Fateme, Fatemeh and Fatima.
    .replace(/[ai]h?$/, 'a')

const list = names
  .map((name) => ({ name, farsi: [name.label, ...(name.also ?? [])].map(farsiKey), latin: latinKey(name.romanized) }))
  .sort((a, b) => a.name.label.localeCompare(b.name.label, 'fa'))

/** Every name from «آ» to «ی», or the ones that fit what is typed: first those that start like it. */
export function findNames(typed: string): NameItem[] {
  const inLatin = /[a-z]/i.test(typed)
  const wanted = inLatin ? latinKey(typed) : farsiKey(typed)
  if (!wanted) return typed.trim() ? [] : list.map(({ name }) => name)
  // The end of a word that is still being typed says nothing yet.
  const start = inLatin && wanted.length > 1 ? wanted.replace(/a$/, '') : wanted
  const fits = list.flatMap(({ name, farsi, latin }) => {
    const keys = inLatin ? [latin] : farsi
    if (keys.includes(wanted)) return [{ name, order: 0 }]
    if (keys.some((key) => key.startsWith(start))) return [{ name, order: 1 }]
    return start.length > 1 && keys.some((key) => key.includes(start)) ? [{ name, order: 2 }] : []
  })
  return fits.sort((a, b) => a.order - b.order).map(({ name }) => name)
}
