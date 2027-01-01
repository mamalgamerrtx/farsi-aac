import { expect, it } from 'vitest'
import { giveOrBad } from './giveOrBad'
import { makeScript } from './reading'

/** The reading of the last one of these words in the sentence. */
const read = (text: string, word: string) => {
  const words = text.split(' ')
  return giveOrBad(words, words.lastIndexOf(word))
}
const all = (word: string, right: string | undefined, texts: string) => {
  for (const text of texts.trim().split(/\s*\|\s*/)) expect(read(text, word), text).toBe(right)
}

it('reads «بده» as "give"', () => {
  all('بده', 'bede', `بده | بده من | بده به من | بده ببینم | آب بده | آب رو بده | آبو بده | دارو بده | به من آب بده | گوش بده | باید بده | یکی بده
    | این رو بده | اون کتاب قرمز رو بهم بده | برام آب بده | الان بده | صدا بده | حالم خوب نیست آب بده | حالم بده بهم دارو بده | ولی آب بده`)
})

it('reads «بده» as "it’s bad"', () => {
  all('بده', 'bade', `حالم بده | حالم خیلی بده | حال مامان بده | این بده | این غذا بده | مزه‌ی این دارو بده | خیلی بده | هوا بده | صداش بده | بوی غذا بده
    | روز من بده | چقدر این فیلم بده | برای دندونات بده | خوبه یا بده | زدن بده | به نظرم بده | فکر کنم بده | خوب نیست بده | چون حالم بده`)
  // The first of two.
  expect(giveOrBad('حالم بده بهم دارو بده'.split(' '), 1)).toBe('bade')
})

it('tells "I give" from "I don’t like it", and "you give" from "a bad day"', () => {
  all('بدم', 'bedam', 'بدم | باید به گربه غذا بدم | می‌خوام جواب بدم')
  all('بدم', 'badam', 'بدم میاد | از این بدم میاد | ازش بدم اومد | بدم نمیاد | از این غذا بدم می‌آد | من خیلی بدم')
  all('بدش', 'bedeS', 'بدش | بدش به من')
  all('بدش', 'badeS', 'ازش بدش میاد')
  all('بدی', 'bedi', 'بدی | می‌شه آب بدی | باید خبر بدی | گوش بدی | اگه آب بدی می‌خورم')
  all('بدی', 'badi', 'روز بدی بود | حس بدی دارم | خبر بدی شنیدم | چه فیلم بدی | تو خیلی بدی')
  all('بدن', 'bedan', 'باید بدن | بهم آب بدن | جواب بدن')
  // "Body": the reader knows it.
  all('بدن', undefined, 'بدن | بدن من درد می‌کنه | باید بدن من رو بشوری | درد بدن')
  all('بدین', 'bedin', 'آب بدین | اجازه بدین برم')
  all('نده', 'nade', 'نده | به من نده')
  all('بد', undefined, 'حالم بد نیست')
})

it('uses these readings, and nothing joins to "give"', async () => {
  const same = async (text: string, wrong: string, right: string) =>
    expect(await makeScript(text, async () => wrong), text).toEqual(await makeScript('بابا', async () => right))
  await same('حالش بده', 'hAleS bede', 'hAleS bade')
  await same('ماساژ بدی', 'mAsAZ-e badi', 'mAsAZ bedi')
})
