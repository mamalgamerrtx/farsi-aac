import { describe, expect, it } from 'vitest'
import { findItem } from '../data/board'
import { applySlot, messageText, newToken, tokenLabel, toNormal, withPerson, type Token, type VerbToken } from './grammar'

/** Presses buttons in order and returns the message. */
function press(...ids: string[]): Token[] {
  return ids.reduce<Token[]>((message, id) => {
    const item = findItem(id)
    if (!item) throw new Error(`No word called ${id}`)
    return [...message, newToken(item, message, false)]
  }, [])
}
const text = (tokens: Token[]) => messageText(tokens, tokenLabel)
const say = (...ids: string[]) => text(press(...ids))

const want = 'home-verb-want'
const go = 'home-verb-go'

describe('who the verb is about', () => {
  it.each([
    ['home-i', 'من می‌رم'],
    ['home-you-informal', 'تو می‌ری'],
    ['home-he-she', 'اون می‌ره'],
    ['home-we', 'ما می‌ریم'],
    ['home-you-polite', 'شما می‌رین'],
    ['home-they', 'اونا می‌رن'],
  ])('%s gives «%s»', (pronoun, sentence) => expect(say(pronoun, go)).toBe(sentence))

  it('uses the I form when no person was pressed', () => expect(say(go)).toBe('می‌رم'))
  it('skips words in between', () => expect(say('home-you-informal', 'home-what', want)).toBe('تو چی می‌خوای'))
  it('ignores a pronoun after a preposition', () =>
    expect(say('home-i', 'home-with', 'home-you-informal', go)).toBe('من با تو می‌رم'))
  it('ignores a pronoun before «رو»', () =>
    expect(say('home-i', 'home-you-informal', 'home-ra', 'home-verb-like')).toBe('من تو رو دوست دارم'))
  it('starts again after a verb', () =>
    expect(say('home-you-informal', go, 'home-verb-eat')).toBe('تو می‌ری می‌خورم'))
})

describe('the form after «want»', () => {
  it.each([
    [[want, go], 'می‌خوام برم'],
    [['home-verb-can', go], 'می‌تونم برم'],
    [['home-verb-must', go], 'باید برم'],
    [['home-verb-like', go], 'دوست دارم برم'],
    [['home-may', go], 'می‌شه برم؟'],
    [['home-maybe', go], 'شاید برم'],
    [['words-if', go], 'اگه برم'],
    [[want, 'food-water', 'home-verb-eat'], 'می‌خوام آب بخورم'],
  ])('%j', (ids, sentence) => expect(say(...ids)).toBe(sentence))

  it('keeps the person of the first verb', () =>
    expect(say('home-you-informal', want, go)).toBe('تو می‌خوای بری'))
  it('keeps the person after «باید»', () =>
    expect(say('home-they', 'home-verb-must', go)).toBe('اونا باید برن'))
  it('lets a new pronoun take over', () =>
    expect(say(want, 'home-you-informal', go)).toBe('می‌خوام تو بری'))
  it('stops at «چون» and «ولی»', () => {
    expect(say(want, 'words-because', 'home-verb-have')).toBe('می‌خوام چون دارم')
    expect(say(want, 'words-but', go)).toBe('می‌خوام ولی می‌رم')
  })
  it('only changes the next verb', () => expect(say(want, go, 'home-verb-eat')).toBe('می‌خوام برم می‌خورم'))
})

describe('a new sentence after «want»', () => {
  const [I, you, quiet, out, water] = ['home-i', 'home-you-informal', 'places-a-quiet-place', 'places-outside', 'food-water']

  it('keeps the verb normal when the same person is pressed again', () => {
    expect(say(I, out, want, I, quiet, want)).toBe('من بیرون می‌خوام من جای ساکت می‌خوام')
    expect(say(I, out, want, I, quiet, want, I, water, want)).toBe('من بیرون می‌خوام من جای ساکت می‌خوام من آب می‌خوام')
  })
  it.each([
    [[I, water, want, I, go], 'من آب می‌خوام من می‌رم'],
    [[I, 'home-verb-can', go, I, 'home-verb-eat'], 'من می‌تونم برم من می‌خورم'],
    [[I, water, 'home-verb-like', I, 'home-verb-have'], 'من آب دوست دارم من دارم'],
    [[you, water, want, you, go], 'تو آب می‌خوای تو می‌ری'],
    // Nobody pressed «من» the first time, but «می‌خوام» says it.
    [[water, want, I, go], 'آب می‌خوام من می‌رم'],
    [[I, 'home-verb-must', I, go], 'من باید من می‌رم'],
  ])('works for other verbs and people: %j', (ids, sentence) => expect(say(...ids)).toBe(sentence))

  it.each(['home-verb-want', 'home-verb-can', 'home-verb-like'])('keeps %s normal, however often it is pressed', (id) => {
    const normal = tokenLabel(press(id)[0]!)
    expect(say(id, id, id)).toBe([normal, normal, normal].join(' '))
    expect(say(you, id, water, id)).toBe(`${say(you, id)} آب ${tokenLabel(press(you, id)[1]!)}`)
  })
  it('still joins two verbs in the new sentence', () =>
    expect(say(I, out, want, I, want, go)).toBe('من بیرون می‌خوام من می‌خوام برم'))
  it('still lets someone else be part of it', () => {
    expect(say(I, want, you, go)).toBe('من می‌خوام تو بری')
    expect(say(you, want, I, go)).toBe('تو می‌خوای من برم')
    expect(say(I, out, want, you, quiet, want)).toBe('من بیرون می‌خوام تو جای ساکت می‌خوای')
  })
  it('knows a pronoun that is not doing the action', () => {
    expect(say(I, want, 'home-with', I, go)).toBe('من می‌خوام با من برم')
    expect(say(I, want, I, 'home-ra', go)).toBe('من می‌خوام من رو برم')
  })
  it('keeps words that wait for their verb: «باید من برم»', () => {
    expect(say('home-verb-must', I, go)).toBe('باید من برم')
    expect(say('home-maybe', I, go)).toBe('شاید من برم')
    expect(say('home-may', I, go)).toBe('می‌شه من برم؟')
    expect(say('words-if', I, want)).toBe('اگه من بخوام')
    expect(say(I, want, 'home-maybe', I, go)).toBe('من می‌خوام شاید من برم')
    // Each only changes one verb.
    expect(say('home-maybe', I, go, I, want)).toBe('شاید من برم من می‌خوام')
  })
})

describe('changing the verb', () => {
  const verb = (...ids: string[]) => press(...ids).at(-1) as VerbToken
  const label = (token: VerbToken | undefined) => token && tokenLabel(token)
  const iGo = verb(go)

  it('changes the form', () => {
    expect(label(applySlot(iGo, 'negative', false))).toBe('نمی‌رم')
    expect(label(applySlot(iGo, 'past', false))).toBe('رفتم')
    expect(label(applySlot(iGo, 'that_form', false))).toBe('برم')
    expect(label(applySlot(iGo, 'command', false))).toBe('برو')
    expect(label(applySlot(iGo, 'command', true))).toBe('برین')
  })
  it('combines not and past, in either order', () => {
    expect(label(applySlot(applySlot(iGo, 'past', false)!, 'negative', false))).toBe('نرفتم')
    expect(label(applySlot(applySlot(iGo, 'negative', false)!, 'past', false))).toBe('نرفتم')
  })
  it('switches off again', () => {
    expect(label(applySlot(applySlot(iGo, 'past', false)!, 'past', false))).toBe('می‌رم')
    const afterWant = verb(want, go)
    expect(label(applySlot(applySlot(afterWant, 'past', false)!, 'past', false))).toBe('برم')
    expect(label(applySlot(afterWant, 'that_form', false))).toBe('می‌رم')
  })
  it('goes back to the same person after a command', () => {
    const command = applySlot(iGo, 'command', false)!
    expect(label(applySlot(command, 'command', false))).toBe('می‌رم')
  })
  it('changes the person', () => {
    expect(label(withPerson(applySlot(iGo, 'past', false)!, 'they'))).toBe('رفتن')
    expect(label(withPerson(applySlot(iGo, 'command', false)!, 'we'))).toBe('می‌ریم')
  })
  it('goes back to the normal form from every other one', () => {
    expect(toNormal(iGo)).toBeUndefined()
    const youGo = verb('home-you-informal', want, go)
    expect(label(youGo)).toBe('بری')
    for (const slot of ['negative', 'past', 'command'] as const) expect(label(toNormal(applySlot(youGo, slot, false)!))).toBe('می‌ری')
    const normal = toNormal(youGo)!
    expect(label(normal)).toBe('می‌ری')
    // It stays the form to go back to.
    expect(label(applySlot(applySlot(normal, 'past', false)!, 'past', false))).toBe('می‌ری')
    expect(label(toNormal(applySlot(verb('home-verb-must'), 'negative', false)!))).toBe('باید')
    expect(toNormal(applySlot(verb('home-verb-finished'), 'negative', false)!)).toBeUndefined()
  })
  it('has no button for a form that does not exist', () => {
    const must = verb('home-verb-must')
    expect(label(applySlot(must, 'negative', false))).toBe('نباید')
    expect(applySlot(must, 'past', false)).toBeUndefined()
    const finished = verb('home-verb-finished')
    expect(label(finished)).toBe('تموم شد')
    expect(label(applySlot(finished, 'negative', false))).toBe('تموم نشد')
    expect(applySlot(finished, 'past', false)).toBeUndefined()
    expect(withPerson(finished, 'I')).toBeUndefined()
  })
})
