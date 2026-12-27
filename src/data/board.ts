// Loads the word list and gives it types. Every word, position and verb form
// lives in words.json, so correcting a word never needs a code change.
import { allClips, type VoiceData } from '../lib/clips'
import picturesJson from './pictures.json'
import wordsJson from './words.json'

export type Person = 'I' | 'you' | 'he_she' | 'we' | 'you_plural' | 'they'
export type VerbForm = 'present' | 'that_form' | 'past' | 'command'
type FormKey = VerbForm | `${VerbForm}_negative`

export type VerbForms = Partial<Record<FormKey, Partial<Record<Person, string>>>>

/** Rows count from the top and columns from the right, both from 1. */
export interface Position {
  row: number
  column_from_right: number
}

export interface Item {
  id: string
  /** What the button shows. */
  label: string
  /** Small text that tells look-alike words apart. Shown, never spoken. */
  label_hint?: string | null
  /** The version for «شما», or null when nothing changes. */
  label_polite: string | null
  /** What the voice says. */
  spoken: string
  english: string
  type: string
  folder: string
  tablet: Position
  /** Key into `verbs`, on verb buttons only. */
  verb?: string
}

export interface Folder {
  id: string
  label: string
  english: string
  position: Position
}

interface BoardData {
  layout: { verb_rules: { that_form_after: string[] } }
  colors: Record<string, string>
  folders: Folder[]
  words: Item[]
  phrases: Item[]
  verbs: Record<string, { spoken: Record<string, Record<string, string>> }>
}

/** A picture file, a big character (numbers), or a patch of color. */
export type Picture = { file: string; mirror?: boolean } | { glyph: string } | { swatch: string }

const data = wordsJson as unknown as BoardData
export const voiceData: VoiceData = data
const pictures = picturesJson as Record<string, Picture>

export const folders = data.folders
export const items: Item[] = [...data.words, ...data.phrases]
export const thatFormAfter = new Set(data.layout.verb_rules.that_form_after)

const itemsById = new Map(items.map((item) => [item.id, item]))
export const findItem = (id: string) => itemsById.get(id)

/** The everyday forms of a verb: what the button shows and the voice says. */
export const verbForms = (verb: string): VerbForms => data.verbs[verb]?.spoken ?? {}

/** How many sound files a complete voice has. */
export const clipsNeeded = () => allClips(data).length

export const pictureFor = (id: string): Picture | undefined => pictures[id]

/** Word types that aren't in the color list fall back to these. */
const colorOfType: Record<string, string> = {
  thing: '#ffffff',
  place: '#ffffff',
  time: '#ffffff',
  number: '#ffffff',
  'whole phrase': '#ffffff',
  linking: data.colors['small word']!,
  'amount, place or manner': data.colors['describing']!,
}

export const colorFor = (type: string) => data.colors[type] ?? colorOfType[type] ?? '#ffffff'
