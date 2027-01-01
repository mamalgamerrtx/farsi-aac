// From Farsi text to what the voice model takes. The two models themselves run in worker.ts.
// Adapted from the browser demo of tiny-ava (github.com/mallahyari/tiny-ava, Apache-2.0).
import { fixes } from './fixes.ts'
import { giveOrBad } from './giveOrBad.ts'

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

const ones = ' یک دو سه چهار پنج شش هفت هشت نُه ده یازده دوازده سیزده چهارده پونزده شونزده هفده هجده نوزده'.split(' ')
const tens = '  بیست سی چهل پنجاه شصت هفتاد هشتاد نود'.split(' ')
const hundreds = ' صد دویست سیصد چهارصد پونصد ششصد هفتصد هشتصد نهصد'.split(' ')

/** Numbers up to 999,999,999. The reader leaves digits out without a word. */
export function numberWords(value: number): string {
  if (value === 0) return 'صفر'
  for (const [size, name] of [[1_000_000, 'میلیون'], [1000, 'هزار']] as const) {
    if (value < size) continue
    const count = Math.floor(value / size)
    const many = count === 1 && size === 1000 ? name : `${numberWords(count)} ${name}`
    return value % size ? `${many} و ${numberWords(value % size)}` : many
  }
  const rest = value % 100
  return [hundreds[Math.floor(value / 100)], ...(rest < 20 ? [ones[rest]] : [tens[Math.floor(rest / 10)], ones[rest % 10]])]
    .filter(Boolean)
    .join(' و ')
}

/** A phone number is said digit by digit. */
const digitWords = (digits: string) =>
  digits.length > 9 || (digits.length > 1 && digits.startsWith('0')) ? [...digits].map((digit) => numberWords(Number(digit))).join(' ') : numberWords(Number(digits))

/** Letters and signs that look alike to a person but not to the reader. */
const alike: Record<string, string> = {
  'ي': 'ی', 'ى': 'ی', 'ك': 'ک', 'ة': 'ه', 'ۀ': 'ه', 'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا', 'ـ': '', '\u00a0': ' ',
  '،': ',', '؟': '?', '؛': ';', '«': '"', '»': '"',
}

/** Undefined when there is nothing in Farsi to say. Other alphabets are left out: see `unreadable`. */
export function cleanText(text: string): string | undefined {
  const clean = [...text.normalize('NFC').replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15))]
    .map((letter) => alike[letter] ?? letter)
    .join('')
    .replace(/(\d)[٬,](?=\d{3})/g, '$1')
    .replace(/\d+/g, (digits) => ` ${digitWords(digits)} `)
    .replace(/[%٪]/g, ' درصد ')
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
  // «نمیرم» is nearly always "I'm not going".
  if (/^نمی\u200c?../.test(written)) word = word.replace(/^nami/, 'nemi')
  if (written.includes('چ') && !written.includes('ژ')) word = word.replace(/[Z;]+|zh/g, 'C')
  return word
}

/** The vowel that joins a word to the next one. */
const link = /-(ye|e)$/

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
      return fix.includes('-') ? fix.replace(/-$/, '') : fix + (word.match(link)?.[0] ?? '')
    })
    .join(' ')
}

// ---------- Nothing left out ----------

/** She lost a word, or turned it into its opposite, and couldn't put it right. */
export class NotSure extends Error {
  readonly word: string
  constructor(word: string) {
    super(`Not sure of ${word}`)
    this.word = word
  }
}

/** How each consonant can sound, in the reader's letters. «ح», «ع» and those that are vowels too aren't here. */
const consonants: Record<string, string> = {
  ب: 'b', پ: 'p', ت: 't', ث: 's', ج: 'j', چ: 'C', خ: 'x', د: 'd', ذ: 'z', ر: 'r', ز: 'z', ژ: 'Z;j', س: 's', ش: 'S', ص: 's', ض: 'z',
  ط: 't', ظ: 'z', غ: 'qx', ف: 'f', ق: 'qx', ک: 'k', گ: 'g', ل: 'l', م: 'm', ن: 'nm',
}

/** A verb without its «ن», or with one that nobody wrote, says the opposite. */
const sameSide = (written: string, read: string) =>
  written.startsWith('ن') === read.startsWith('n') && (!written.includes('نمی') || read.includes('nemi'))

/** Whether the reading has every consonant of the word. */
export function agrees(written: string, read: string): boolean {
  if (!sameSide(written, read)) return false
  let at = 0
  let before = ''
  for (const letter of written) {
    const sounds = consonants[letter]
    if (sounds && (letter !== before || sounds.includes(read[at] ?? ' '))) {
      while (at < read.length && !sounds.includes(read[at]!)) at++
      if (at++ === read.length) return false
    }
    // Two of the same, as in «مدتت», can sound as one.
    before = letter
  }
  return true
}

/** Nothing is "my" or "your" here, and the reader is wrong when the word is alone. */
const whole = new Set(['بیستم', 'یونیفرم', 'آلارم', 'دسرت'])

/**
 * «ـم» and «ـت» (my, your) are written without their vowel. In a sentence the reader sometimes takes a wrong
 * one or none, and gets it right when the word is alone: «آهنگم» became āhangom. Many words really end in st,
 * sht, ft or kht, like «کجاست», so those aren't odd.
 */
export const oddEnding = (written: string, read: string) =>
  /[^اویه\u064b-\u0652\u200c][مت]$/.test(written) && !whole.has(written) && !/(?:[aeAiu]m|[aeAiousSfx]t)$/.test(read.replace(link, ''))

/** Whether `alone` is the same word with a right ending. «سرم» isn't: serom is an IV drip, and saram is "my head". */
export function mends(read: string, alone: string): boolean {
  const start = (word: string) => word.replace(link, '').replace(/[aeo]?[mt]$/, '')
  return /(?:am|[ae]t)$/.test(alone) && start(read) === start(alone)
}

const mostWords = 8
const goesOn = new Set(['و', 'ولی', 'اما', 'چون', 'که', 'تا', 'بعد'])

/** Long pieces are slow to read, and the reader loses its way in them. So it gets a few words at a time. */
export function pieces(clause: string): string[] {
  let rest = clause.split(' ')
  const found: string[] = []
  while (rest.length > mostWords) {
    const joint = rest.slice(0, mostWords).findLastIndex((word, i) => i > 2 && goesOn.has(word))
    const size = joint > 0 ? joint : mostWords
    found.push(rest.slice(0, size).join(' '))
    rest = rest.slice(size)
  }
  return [...found, rest.join(' ')]
}

/** Reads a few words, and reads those again on their own that didn't come out right. */
async function readSurely(piece: string, read: (piece: string) => Promise<string>): Promise<string> {
  const written = piece.split(' ')
  const together = correct(piece, await read(piece)).split(' ')
  const words: string[] = []
  // One after the other: the reader can't do two at once.
  for (const [i, word] of written.entries()) {
    const known = giveOrBad(written, i)
    if (known) {
      // Nothing joins to "give": the reader took «آب بدی» for "bad water".
      if (known.startsWith('be') && words.length) words.push(words.pop()!.replace(/[هی]$/.test(written[i - 1]!) ? link : /-?(ye|e)$/, ''))
      words.push(known)
      continue
    }
    if (together.length === written.length && (word in fixes || agrees(word, together[i]!))) {
      const alone = !(word in fixes) && oddEnding(word, together[i]!) ? correct(word, await read(word)) : ''
      words.push(mends(together[i]!, alone) ? alone : together[i]!)
      continue
    }
    const alone = correct(word, await read(word))
    if (!alone || !sameSide(word, alone)) throw new NotSure(word)
    words.push(alone)
  }
  return words.join(' ')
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

/** With more sounds than this, a part ends at the next comma or full stop. */
const enough = 60
/** Twice as many sounds take the voice four times the memory, so this ends a part anywhere between two words. */
const most = 160

/**
 * `read` is the reader model: a few words in, their letters out. A long text comes in parts, to be said one
 * after the other. Undefined when nothing can be said.
 */
export async function makeScript(text: string, read: (piece: string) => Promise<string>): Promise<Script[] | undefined> {
  const clean = cleanText(text)
  if (!clean) return undefined
  const parts: [sound: string, stress: number][][] = [[]]
  const spoken = (sound: string | undefined) => !!sound && numberOf.get(sound)! >= firstSpoken
  for (const part of clean.split(/([,.?!;:"()—…])/)) {
    const clause = part.trim()
    if (!clause) continue
    const script = parts.at(-1)!
    if (numberOf.has(clause) && numberOf.get(clause)! < firstSpoken) {
      if (script.at(-1)?.[0] !== clause) script.push([clause, 0])
      if (script.length > enough && /[,.?!;…]/.test(clause)) parts.push([])
      continue
    }
    for (const piece of pieces(clause)) {
      if (parts.at(-1)!.length > most) parts.push([])
      for (const word of (await readSurely(piece, read)).split(' ')) {
        const script = parts.at(-1)!
        const said = wordSounds(word)
        if (said.length && spoken(script.at(-1)?.[0])) script.push(['<sp>', 0])
        script.push(...said)
      }
    }
  }
  const scripts = parts
    .filter((part) => part.some(([sound]) => spoken(sound)))
    .map((part) => [['<bos>', 0] as const, ...part, ['<eos>', 0] as const])
    .map((part) => ({ sounds: part.map(([sound]) => numberOf.get(sound)!), stress: part.map(([, stress]) => stress) }))
  return scripts.length > 0 ? scripts : undefined
}
