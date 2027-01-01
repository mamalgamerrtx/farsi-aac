// Which sound file says what. The app and the voice maker in voice/ both use
// this, so they always agree on the names. Files are named by word id, or by
// verb, form and person, never by spelling, because some spellings are shared.

import { answers } from '../data/answers.ts'

export interface VoiceData {
  words: VoiceItem[]
  phrases: VoiceItem[]
  verbs: Record<string, { spoken: Record<string, Record<string, string>> }>
  names?: NameItem[]
}

/** A first name that people can pick. See names.json. */
export interface NameItem {
  id: string
  label: string
  romanized: string
  /** Other ways to write the same name. */
  also?: string[]
}

interface VoiceItem {
  id: string
  spoken: string
  label_polite?: string | null
  english: string
  romanized?: string
  verb?: string
}

export interface Clip {
  id: string
  /** What it says, in everyday spelling. */
  text: string
  /** Made first when lower: words and phrases, then the verb forms people use most. */
  stage: Stage
  english: string
  romanized?: string
  also?: string[]
}

export type Stage = 1 | 2 | 3 | 4
export const stageNames: Record<Stage, string> = {
  1: 'Words, phrases and «I» verbs',
  2: '«You» and «he or she» verbs',
  3: '«We», «you all» and «they» verbs',
  4: 'First names to pick from',
}

/** Buttons in the bottom bar that aren't in the word list. */
export const attention = { id: 'attention', text: 'توجه لطفاً' }

/** Said from other clips, for as long as the person hasn't set a name. */
export const saidFromParts: Record<string, string[]> = { 'phrase-39': ['home-i', 'be-present-I'] }

export const politeClip = (id: string) => `${id}-polite`

/**
 * The clip for one verb form. Forms that read the same share a clip:
 * «برین» is both "that you all go" and "go!".
 */
export function verbClip(
  verb: string,
  spoken: Record<string, Record<string, string> | undefined>,
  formKey: string,
  person: string,
): string | undefined {
  const text = spoken[formKey]?.[person]
  if (!text) return undefined
  for (const [form, people] of Object.entries(spoken)) {
    for (const [who, said] of Object.entries(people ?? {})) {
      if (said === text) return `${verb}-${form}-${who}`
    }
  }
  return undefined
}

const stageOf: Record<string, Stage> = { I: 1, you: 2, he_she: 2, we: 3, you_plural: 3, they: 3 }

/** Every clip the app can ask for, in the order they are made. */
export function allClips(data: VoiceData): Clip[] {
  const clips = new Map<string, Clip>()
  const add = (clip: Clip) => clips.has(clip.id) || clips.set(clip.id, clip)

  for (const item of [...data.words, ...data.phrases]) {
    if (item.verb || saidFromParts[item.id]) continue
    const { id, english, romanized } = item
    add({ id, text: item.spoken, stage: 1, english, romanized })
    if (item.label_polite) {
      add({ id: politeClip(id), text: item.label_polite, stage: 1, english: `${english} (شما)` })
    }
  }
  add({ ...attention, stage: 1, english: 'attention, please' })
  for (const { clip, label, english } of answers) add({ id: clip, text: label, stage: 1, english })

  const verbs = new Map(data.words.filter((word) => word.verb).map((word) => [word.verb!, word.english]))
  for (const [verb, { spoken }] of Object.entries(data.verbs)) {
    for (const [form, people] of Object.entries(spoken)) {
      for (const person of Object.keys(people)) {
        const id = verbClip(verb, spoken, form, person)!
        // Telling one person to do something is as common as the «I» forms.
        const stage = form.startsWith('command') && person === 'you' ? 1 : stageOf[person]!
        const about = `${form.replaceAll('_', ' ')}, ${person.replace('_', ' ')}`
        add({ id, text: people[person]!, stage, english: `${verbs.get(verb) ?? verb}: ${about}` })
      }
    }
  }
  // Last, so that the board is never kept waiting for them. «هستی» is on the board already, and sounds the same.
  const onBoard = new Set([...clips.values()].map((clip) => clip.text))
  for (const { id, label, romanized, also } of data.names ?? []) {
    if (!onBoard.has(label)) add({ id, text: label, stage: 4, english: 'first name', romanized, also })
  }
  return [...clips.values()].sort((a, b) => a.stage - b.stage)
}
