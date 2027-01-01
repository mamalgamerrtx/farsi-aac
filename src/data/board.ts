// Loads the word list and gives it types. Every word, position and verb form
// lives in words.json, so correcting a word never needs a code change.
import { allClips, type NameItem, type VoiceData } from '../lib/clips'
import picturesJson from './pictures.json'
import namesJson from './names.json'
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
  /** What a phrase is for. Only phrases have it. */
  group?: string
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
  folders: Folder[]
  words: Item[]
  phrases: Item[]
  verbs: Record<string, { spoken: Record<string, Record<string, string>> }>
}

/** A picture file, a big character (numbers), or a patch of color. */
export type Picture = { file: string; mirror?: boolean } | { glyph: string } | { swatch: string }

const data = wordsJson as unknown as BoardData
/** First names that people can pick in «اسم من», the most common ones first. */
export const names: NameItem[] = namesJson
export const voiceData: VoiceData = { ...data, names }
const pictures = picturesJson as Record<string, Picture>

export const folders = data.folders
export const items: Item[] = [...data.words, ...data.phrases]
export const thatFormAfter = new Set(data.layout.verb_rules.that_form_after)

const itemsById = new Map(items.map((item) => [item.id, item]))
export const findItem = (id: string) => itemsById.get(id)

/** The everyday forms of a verb: what the button shows and the voice says. */
export const verbForms = (verb: string): VerbForms => data.verbs[verb]?.spoken ?? {}

/** The sound files that a complete board has. The names to pick from come on top. */
export const boardClips = () => allClips(data).map((clip) => clip.id)

export const pictureFor = (id: string): Picture | undefined => pictures[id]
