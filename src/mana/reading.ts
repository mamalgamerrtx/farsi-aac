// From Farsi text to what the voice model takes. The two models themselves run in worker.ts.
// Adapted from the browser demo of tiny-ava (github.com/mallahyari/tiny-ava, Apache-2.0).
import { fixes } from './fixes.ts'

/** Every sound the voice knows. Its place in the list is its number. English sounds are here too, unused. */
const sounds = [
  '<pad>', '<bos>', '<eos>', '<sp>', '<unk>', ',', '.', '?', '!', ';', ':', '"', "'", '(', ')', '—', '…',
  'p', 'b', 't', 'd', 'k', 'ɡ', 'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'h', 'm', 'n', 'ŋ', 'l', 'ɹ', 'j', 'w', 'tʃ', 'dʒ', 'ɾ', 'ʔ', 'q', 'x', 'r',
  'ə', 'ɐ', 'ɚ', 'ᵻ', 'ɪ', 'i', 'iː', 'ɛ', 'æ', 'ʌ', 'ɑː', 'ɔ', 'ɔː', 'ʊ', 'uː', 'ɜː', 'eɪ', 'aɪ', 'ɔɪ', 'oʊ', 'aʊ', 'iə', 'oː',
  'ɑːɹ', 'ɔːɹ', 'oːɹ', 'ɪɹ', 'ɛɹ', 'ʊɹ', 'aɪɚ', 'aɪə', 'əl', 'n̩', 'a', 'e', 'o', 'u', 'ɑ',
]
const numberOf = new Map(sounds.map((sound, i) => [sound, i]))
const firstSpoken = numberOf.get('p')!
const vowels = new Set(['a', 'e', 'o', 'i', 'u', 'ɑ'])

/** The reader's letters. */
const soundOf: Record<string, string> = {
  a: 'a', A: 'ɑ', e: 'e', o: 'o', i: 'i', u: 'u', p: 'p', b: 'b', t: 't', d: 'd', k: 'k', g: 'ɡ', q: 'q', '?': 'ʔ', f: 'f', v: 'v', s: 's', z: 'z',
  S: 'ʃ', Z: 'ʒ', ';': 'ʒ', x: 'x', h: 'h', C: 'tʃ', j: 'dʒ', m: 'm', n: 'n', l: 'l', r: 'r', y: 'j',
}

// ---------- The text ----------

const ones = ' یک دو سه چهار پنج شش هفت هشت نه ده یازده دوازده سیزده چهارده پونزده شونزده هفده هجده نوزده'.split(' ')
const tens = '  بیست سی چهل پنجاه شصت هفتاد هشتاد نود'.split(' ')
const hundreds = ' صد دویست سیصد چهارصد پونصد ششصد هفتصد هشتصد نهصد'.split(' ')

/** Numbers up to 999. The reader leaves digits out without a word. */
export function numberWords(value: number): string {
  if (value === 0) return 'صفر'
  const rest = value % 100
  return [hundreds[Math.floor(value / 100)], ...(rest < 20 ? [ones[rest]] : [tens[Math.floor(rest / 10)], ones[rest % 10]])]
    .filter(Boolean)
    .join(' و ')
}

/** Letters and signs that look alike to a person but not to the reader. */
const alike: Record<string, string> = {
  'ي': 'ی', 'ى': 'ی', 'ك': 'ک', 'ة': 'ه', 'ۀ': 'ه', 'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا', 'ـ': '', '\u00a0': ' ',
  '،': ',', '؟': '?', '؛': ';', '«': '"', '»': '"',
}

/** Undefined when there is nothing in Farsi to say. Other alphabets are left out. */
export function cleanText(text: string): string | undefined {
  const clean = [...text.normalize('NFC').replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15))]
    .map((letter) => alike[letter] ?? letter)
    .join('')
    .replace(/\d{4,}/g, ' ')
    .replace(/\d+/g, (digits) => ` ${numberWords(Number(digits))} `)
    .replace(/[\u064b-\u064d\u0652-\u065f\u0670]/g, '')
    .replace(/\.{3,}/g, '…')
    .replace(/[^\u0621-\u0651\u067e-\u06cc\u200c\s,.?!;:"()—…]/g, ' ')
    .replace(/\u200c+/g, '\u200c')
    .replace(/\s+\u200c|\u200c\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!/[\u0621-\u064a\u067e-\u06cc]/.test(clean)) return undefined
  return /[.!?…,;:]$/.test(clean) ? clean : `${clean}.`
}

// ---------- Corrections ----------

/** Consonants are always written in Farsi, so a wrong one can be put right from the spelling. Vowels can't. */
function repair(written: string, read: string): string {
  let word = read
  if (written.includes('خ')) word = word.replace(/kh/g, 'x')
  if (written.includes('ش')) word = word.replace(/sh/g, 'S')
  if (written.includes('چ') && !written.includes('ژ')) word = word.replace(/[Z;]+|zh/g, 'C')
  return word
}

/** Puts right what the reader is known to get wrong. */
export function correct(clause: string, letters: string): string {
  const written = clause.split(' ')
  const read = letters.split(/\s+/)
  // Only when each written word has its own reading is it clear which is which.
  if (written.length !== read.length) return read.map((word) => repair(clause, word)).join(' ')
  return read
    .map((word, i) => {
      const fix = fixes[written[i]!]
      if (!fix) return repair(written[i]!, word)
      return fix.includes('-') ? fix : fix + (word.match(/-(ye|e)$/)?.[0] ?? '')
    })
    .join(' ')
}

// ---------- The sounds ----------

export interface Script {
  sounds: number[]
  /** 1 on the last vowel of a word, 2 on the vowel that joins it to the next. */
  stress: number[]
}

function wordSounds(letters: string): [sound: string, stress: number][] {
  const [, stem = letters, link = ''] = letters.match(/^(.+)-(ye|e)$/) ?? []
  const word = [...stem.replace(/-/g, '').replace(/^\?(?=[aAeoiu])/, '')].flatMap((letter): [string, number][] =>
    soundOf[letter] ? [[soundOf[letter], 0]] : [],
  )
  const last = word.findLast(([sound]) => vowels.has(sound))
  if (last) last[1] = 1
  return [...word, ...[...link].map((letter): [string, number] => [soundOf[letter]!, letter === 'e' ? 2 : 0])]
}

/** `read` is the reader model: one piece of text in, its letters out. Undefined when nothing can be said. */
export async function makeScript(text: string, read: (clause: string) => Promise<string>): Promise<Script | undefined> {
  const clean = cleanText(text)
  if (!clean) return undefined
  const script: [string, number][] = [['<bos>', 0]]
  const spoken = () => numberOf.get(script.at(-1)![0])! >= firstSpoken
  for (const part of clean.split(/([,.?!;:"()—…])/)) {
    const clause = part.trim()
    if (!clause) continue
    if (numberOf.has(clause) && numberOf.get(clause)! < firstSpoken) {
      if (script.at(-1)![0] !== clause) script.push([clause, 0])
      continue
    }
    for (const word of correct(clause, await read(clause)).split(' ')) {
      const said = wordSounds(word)
      if (said.length && spoken()) script.push(['<sp>', 0])
      script.push(...said)
    }
  }
  script.push(['<eos>', 0])
  const numbers = script.map(([sound]) => numberOf.get(sound)!)
  return numbers.some((number) => number >= firstSpoken) ? { sounds: numbers, stress: script.map(([, stress]) => stress) } : undefined
}
