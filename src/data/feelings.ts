// «حس من»: how a person finds a word for what they feel. Four groups come first, by energy and
// by pleasant or not, as psychologists have long sorted feelings. Each group has its words.
// Energy and the body come after that, and lead to a word for someone who doesn't know it.
// It only suggests. The person decides, and not knowing is an answer too.
import type { Energy, Sign } from './answers'
import { findItem, type Item } from './board'

export type GroupId = 'highGood' | 'lowGood' | 'highBad' | 'lowBad'
export interface Group {
  id: GroupId
  label: string
  energy: string
  english: string
  picture: string
  hue: number
}

/** From the top right, as they stand on the screen. The same places hold on the map of bubbles. */
export const groups: Group[] = [
  { id: 'highGood', label: 'حس خوب', energy: 'انرژی زیاد', english: 'High energy, pleasant', picture: 'own-feel-high-good.svg', hue: 70 },
  { id: 'highBad', label: 'حس بد', energy: 'انرژی زیاد', english: 'High energy, unpleasant', picture: 'own-feel-high-bad.svg', hue: 2 },
  { id: 'lowGood', label: 'حس خوب', energy: 'انرژی کم', english: 'Low energy, pleasant', picture: 'own-feel-low-good.svg', hue: 185 },
  { id: 'lowBad', label: 'حس بد', energy: 'انرژی کم', english: 'Low energy, unpleasant', picture: 'own-feel-low-bad.svg', hue: 295 },
]

export interface Answers {
  group?: GroupId
  /** The word that the person chose. */
  feeling?: string
  energy?: Energy
  signs: Sign[]
}
export const noAnswers: Answers = { signs: [] }

interface Feeling {
  id: string
  group: GroupId
  signs: Sign[]
  /** One plain sentence, so that the person can check if the word fits. */
  when: { fa: string; en: string }
}

const feeling = (id: string, group: GroupId, signs: Sign[], fa: string, en: string): Feeling => ({ id, group, signs, when: { fa, en } })

/**
 * The first of a group stands in its middle. What goes with which word is a starting point and
 * not a test: bodies differ, so every word can always be found. The last three are easy to take
 * for a feeling. They aren't on the map, only among the suggestions.
 */
export const feelings: Feeling[] = [
  feeling('feelings-happy', 'highGood', ['calm', 'restless'], 'وقتی یه چیز خوب پیش اومده.', 'When something good has happened.'),
  feeling('feelings-excited', 'highGood', ['heart', 'restless', 'stomach'], 'وقتی منتظر یه چیز خوبی و نمی‌تونی صبر کنی.', "When something good is coming and it's hard to wait."),
  feeling('feelings-feeling-well-energetic', 'highGood', ['calm', 'restless'], 'وقتی بدنت خوبه و حوصله‌ی هر کاری رو داری.', 'When your body is well and you are up for anything.'),
  feeling('feelings-curious', 'highGood', ['restless'], 'وقتی می‌خوای بیشتر بدونی.', 'When you want to know more.'),
  feeling('feelings-hopeful', 'highGood', ['calm'], 'وقتی فکر می‌کنی چیزهای خوبی پیش میاد.', 'When you think that good things will come.'),
  feeling('feelings-surprised', 'highGood', ['heart'], 'وقتی یه چیزی پیش میاد که منتظرش نبودی.', "When something happens that you didn't expect."),
  feeling('feelings-proud', 'highGood', [], 'وقتی از کاری که کردی خوشت میاد.', 'When you like what you have done.'),
  feeling('feelings-calm', 'lowGood', ['calm'], 'وقتی چیزی اذیتت نمی‌کنه و عجله نداری.', "When nothing bothers you and you're in no hurry."),
  feeling('feelings-comfortable', 'lowGood', ['calm'], 'وقتی جات خوبه و چیزی بهت فشار نمیاره.', 'When your place is good and nothing presses you.'),
  feeling('feelings-content', 'lowGood', ['calm'], 'وقتی همین که داری برات خوبه.', 'When what you have is good for you.'),
  feeling('feelings-sure', 'lowGood', ['calm'], 'وقتی شک نداری.', 'When you have no doubt.'),
  feeling('feelings-relieved', 'lowGood', ['calm'], 'وقتی یه چیز سخت تموم شده.', 'When something hard is over.'),
  feeling('feelings-safe', 'lowGood', ['calm'], 'وقتی می‌دونی کسی یا چیزی اذیتت نمی‌کنه.', 'When you know that nobody and nothing will hurt you.'),
  feeling('feelings-carefree', 'lowGood', ['calm'], 'وقتی به چیزهای سخت فکر نمی‌کنی.', "When you don't think about hard things."),
  feeling('feelings-worried', 'highBad', ['stomach', 'tense'], 'وقتی فکر می‌کنی شاید یه چیز بدی پیش بیاد.', 'When you think that something bad may happen.'),
  feeling('feelings-angry', 'highBad', ['heart', 'tense'], 'وقتی یه چیزی به نظرت درست نیست.', "When something doesn't seem right to you."),
  feeling('feelings-anxious', 'highBad', ['heart', 'stomach', 'restless', 'tense'], 'وقتی نگرانی و بدنت هم آروم نمی‌شه.', "When you are worried and your body doesn't calm down either."),
  feeling('feelings-frustrated-fed-up', 'highBad', ['tense', 'restless'], 'وقتی یه چیزی هی اذیتت می‌کنه و تموم نمی‌شه.', "When something keeps bothering you and doesn't stop."),
  feeling('feelings-im-getting-overwhelmed', 'highBad', ['heart', 'tense', 'restless'], 'وقتی صدا یا نور یا کار خیلی زیاد شده.', 'When there is too much noise, light or work.'),
  feeling('feelings-scared', 'highBad', ['heart', 'stomach', 'tense'], 'وقتی فکر می‌کنی خطری نزدیکه.', 'When you think that danger is near.'),
  feeling('feelings-restless', 'highBad', ['restless', 'heart'], 'وقتی بدنت می‌خواد همه‌ش تکون بخوره.', 'When your body wants to move all the time.'),
  feeling('feelings-confused', 'highBad', [], 'وقتی نمی‌فهمی چه خبره یا باید چیکار کنی.', "When you don't understand what is going on or what to do."),
  feeling('feelings-uncomfortable-awkward', 'highBad', ['tense', 'stomach'], 'وقتی یه جایی هستی یا کاری می‌کنی که باهاش راحت نیستی.', "When you are somewhere or do something that you aren't at ease with."),
  feeling('feelings-embarrassed', 'highBad', ['heart', 'stomach'], 'وقتی فکر می‌کنی بقیه درباره‌ت بد فکر می‌کنن.', 'When you think that others think badly of you.'),
  feeling('feelings-sad-upset', 'lowBad', ['heavy'], 'وقتی یه چیزی پیش اومده که دوستش نداشتی.', "When something has happened that you didn't like."),
  feeling('feelings-tired', 'lowBad', ['heavy'], 'وقتی بدنت یا فکرت استراحت لازم داره.', 'When your body or your mind needs rest.'),
  feeling('feelings-lonely-alone', 'lowBad', ['heavy'], 'وقتی می‌خوای کسی پیشت باشه، ولی نیست.', 'When you want someone with you, but nobody is.'),
  feeling('feelings-im-out-of-energy', 'lowBad', ['heavy'], 'وقتی دیگه هیچ کاری نمی‌تونی بکنی.', "When you can't do anything any more."),
  feeling('feelings-not-in-the-mood-bored', 'lowBad', ['restless', 'heavy'], 'وقتی هیچ کاری برات جالب نیست.', 'When nothing is interesting to you.'),
  feeling('feelings-hurt-by-someone', 'lowBad', ['heavy', 'tense'], 'وقتی یکی کاری کرده که ناراحتت کرده.', 'When someone did something that upset you.'),
  feeling('feelings-missing-someone', 'lowBad', ['heavy', 'stomach'], 'وقتی کسی که دوستش داری پیشت نیست.', "When someone you love isn't with you."),
  feeling('feelings-hopeless-disappointed', 'lowBad', ['heavy'], 'وقتی فکر می‌کنی بهتر نمی‌شه.', "When you think it won't get better."),
  feeling('feelings-numb', 'lowBad', ['heavy'], 'وقتی انگار هیچ حسی نداری.', 'When it is as if you feel nothing.'),
  feeling('feelings-regretful', 'lowBad', ['heavy', 'stomach'], 'وقتی کاش یه کاری رو نکرده بودی.', "When you wish you hadn't done something."),
  feeling('body-hungry', 'lowBad', ['stomach'], 'وقتی چند ساعته چیزی نخوردی.', "When you haven't eaten for hours."),
  feeling('body-sleepy', 'lowBad', ['heavy', 'calm'], 'وقتی بدنت خواب لازم داره.', 'When your body needs sleep.'),
  feeling('body-sick', 'lowBad', ['stomach', 'heavy'], 'وقتی بدنت حالش خوب نیست.', "When your body isn't well."),
]
export const unsure = findItem('feelings-i-dont-know-what-i-feel')!
export const inGroup = (group: GroupId): Item[] =>
  feelings.filter((each) => each.group === group && each.id.startsWith('feelings-')).map(({ id }) => findItem(id)!)

const byId = new Map(feelings.map((each) => [each.id, each]))
export const whenOf = (id: string) => byId.get(id)?.when
const isPleasant = (group: GroupId) => group === 'highGood' || group === 'lowGood'
export const isGood = (id: string) => isPleasant(byId.get(id)?.group ?? 'lowBad')

/** Without any answer: two of the plainest from each side. */
const mixed = ['feelings-happy', 'feelings-calm', 'feelings-tired', 'feelings-sad-upset', 'feelings-worried', 'feelings-angry']

/** The words that fit the answers best, the best first. A question without an answer counts for nothing. */
export function suggest({ group, energy, signs }: Answers, count = 6): Item[] {
  if (!group && (!energy || energy === 'middle') && signs.length === 0) return mixed.slice(0, count).map((id) => findItem(id)!)
  const score = (each: Feeling) =>
    (group ? (each.group === group ? 6 : isPleasant(each.group) === isPleasant(group) ? 1 : -4) : 0) +
    (energy && energy !== 'middle' ? (each.group.startsWith(energy) ? 2 : -1) : 0) +
    signs.reduce((sum, sign) => sum + (each.signs.includes(sign) ? 2 : -0.5), 0)
  return feelings
    .map((each) => ({ each, points: score(each) }))
    .sort((a, b) => b.points - a.points)
    .slice(0, count)
    .map(({ each }) => findItem(each.id)!)
}

const pick = (...ids: string[]) => ids.map((id) => findItem(id)!)
/** Whole sentences that the board has already, for what a person may want next. */
export const wishes = {
  hard: pick('phrase-11', 'phrase-05', 'phrase-60', 'phrase-15', 'phrase-28', 'phrase-14'),
  good: pick('phrase-57', 'phrase-56', 'phrase-60', 'phrase-54', 'phrase-52', 'phrase-42'),
}
