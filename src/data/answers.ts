// What a person can add to a feeling in «حس من»: their energy and their body. Each one is
// a short sentence that is said as it stands. The voice maker reads this file too.

export type Energy = 'low' | 'middle' | 'high'
export type Sign = 'heart' | 'tense' | 'stomach' | 'heavy' | 'calm' | 'restless'

export interface Answer<Id extends string = string> {
  id: Id
  /** The sound file, without its ending. */
  clip: string
  label: string
  english: string
  /** A file in public/symbols/. */
  picture: string
}

const energy = (id: Energy, label: string, english: string): Answer<Energy> =>
  ({ id, clip: `feel-energy-${id}`, label, english, picture: `own-energy-${id}.svg` })
const sign = (id: Sign, label: string, english: string): Answer<Sign> =>
  ({ id, clip: `feel-${id}`, label, english, picture: `own-body-${id}.svg` })

export const energies = [
  energy('high', 'انرژیم زیاده', 'I have a lot of energy'),
  energy('middle', 'انرژیم معمولیه', 'My energy is normal'),
  energy('low', 'انرژیم کمه', 'I have little energy'),
]
export const signs = [
  sign('heart', 'قلبم تند می‌زنه', 'My heart beats fast'),
  sign('tense', 'بدنم سفت شده', 'My body is tense'),
  sign('stomach', 'دلم یه جوریه', 'My stomach feels odd'),
  sign('heavy', 'بدنم سنگینه', 'My body is heavy'),
  sign('restless', 'نمی‌تونم آروم بگیرم', "I can't keep still"),
  sign('calm', 'بدنم آرومه', 'My body is calm'),
]
export const answers: Answer[] = [...energies, ...signs]
