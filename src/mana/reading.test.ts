import { expect, it } from 'vitest'
import { cleanText, correct, makeScript, numberWords } from './reading'

it('writes numbers as words, because the reader leaves digits out', () => {
  expect([0, 7, 15, 20, 45, 100, 123, 999].map(numberWords)).toEqual([
    'صفر', 'هفت', 'پونزده', 'بیست', 'چهل و پنج', 'صد', 'صد و بیست و سه', 'نهصد و نود و نه',
  ])
  expect(cleanText('من ۵ سالمه')).toBe('من پنج سالمه.')
})

it('keeps vowel marks and half-spaces, and leaves out what is not Farsi', () => {
  expect(cleanText('رُقَیه')).toBe('رُقَیه.')
  expect(cleanText('می‌خوام؟')).toBe('می‌خوام?')
  expect(cleanText('علي و كتاب')).toBe('علی و کتاب.')
  expect(cleanText('من Max هستم 🙂')).toBe('من هستم.')
  for (const nothing of ['', '  ', 'hello', '؟!', '🙂', '12345']) expect(cleanText(nothing), nothing).toBeUndefined()
})

it('puts right the consonants from the spelling, and the words it is known to misread', () => {
  expect(correct('من آب می‌خوام', 'man ?Ab mikhAm')).toBe('man ?Ab mixAm')
  expect(correct('چی', 'ZZi')).toBe('Ci')
  expect(correct('من علی هستم', 'man ?Ali hastam')).toBe('man ?ali hastam')
  // The link to the next word is the reader's own.
  expect(correct('علی کوچولو', '?Ali-ye kuCulu')).toBe('?ali-ye kuCulu')
  // A typed vowel mark wins.
  expect(correct('مُهری', 'mohri')).toBe('mohri')
})

it('makes a script with a stop between words, and none for nothing', async () => {
  const script = await makeScript('نه، بابا', async (clause) => ({ نه: 'ne', بابا: 'bAbA' })[clause]!)
  expect(script!.sounds).toHaveLength(script!.stress.length)
  // <bos> n a , b ɑ b ɑ . <eos>
  expect(script!.sounds).toEqual([1, 33, 79, 5, 18, 83, 18, 83, 6, 2])
  expect(script!.stress).toEqual([0, 0, 1, 0, 0, 0, 0, 1, 0, 0])
  expect(await makeScript('hello', async () => 'x')).toBeUndefined()
})
