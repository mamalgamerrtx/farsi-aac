import { expect, it } from 'vitest'
import { agrees, cleanText, correct, makeScript, mends, NotSure, numberWords, oddEnding, pieces } from './reading'

it('writes numbers as words, because the reader leaves digits out', () => {
  expect([0, 7, 15, 20, 45, 100, 123, 999].map(numberWords)).toEqual([
    'صفر', 'هفت', 'پونزده', 'بیست', 'چهل و پنج', 'صد', 'صد و بیست و سه', 'نهصد و نود و نُه',
  ])
  expect(cleanText('من ۵ سالمه')).toBe('من پنج سالمه.')
  expect([1000, 1405, 12000, 2500000].map(numberWords)).toEqual([
    'هزار', 'هزار و چهارصد و پنج', 'دوازده هزار', 'دو میلیون و پونصد هزار',
  ])
  expect(cleanText('۵۰٬۰۰۰ تومن')).toBe('پنجاه هزار تومن.')
  expect(cleanText('50%')).toBe('پنجاه درصد.')
  // «نه» would be read as "no".
  // A phone number goes digit by digit.
  expect(cleanText('۰۹۱۲۳۴۵۶۷۸۹')).toBe('صفر نُه یک دو سه چهار پنج شش هفت هشت نُه.')
})

it('keeps vowel marks and half-spaces, and leaves out what is not Farsi', () => {
  expect(cleanText('رُقَیه')).toBe('رُقَیه.')
  expect(cleanText('می‌خوام؟')).toBe('می‌خوام?')
  expect(cleanText('علي و كتاب')).toBe('علی و کتاب.')
  expect(cleanText('من Max هستم 🙂')).toBe('من هستم.')
  for (const nothing of ['', '  ', 'hello', '؟!', '🙂']) expect(cleanText(nothing), nothing).toBeUndefined()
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
  const [script, ...more] = (await makeScript('نه، بابا', async (clause) => ({ نه: 'ne', بابا: 'bAbA' })[clause]!))!
  expect(more).toEqual([])
  expect(script!.sounds).toHaveLength(script!.stress.length)
  // <bos> n a , b ɑ b ɑ . <eos>
  expect(script!.sounds).toEqual([1, 33, 79, 5, 18, 83, 18, 83, 6, 2])
  expect(script!.stress).toEqual([0, 0, 1, 0, 0, 0, 0, 1, 0, 0])
  expect(await makeScript('hello', async () => 'x')).toBeUndefined()
})

it('notices when the reader lost a word or turned it into its opposite', () => {
  expect(agrees('نمی‌خوام', 'nemixAm')).toBe(true)
  expect(agrees('نمی‌خوام', 'mixAm')).toBe(false)
  expect(agrees('می‌خوام', 'nemixAm')).toBe(false)
  expect(agrees('درنمیاری', 'darmiyAri')).toBe(false)
  expect(agrees('گفتن', 'oftan')).toBe(false)
  // Written in one way and said in another.
  for (const [written, read] of [['شنبه', 'Sambe'], ['خواهر', 'xAhar'], ['صبح', 'sobh'], ['مدتت', 'moddatet'], ['محمّد', 'mohammad'], ['عصبانی', '?asabAni']] as const) expect(agrees(written, read), written).toBe(true)
  expect(correct('بیمارستان نمیرم', 'bimArestAn namiram')).toBe('bimArestAn nemiram')
})

it('reads a few words at a time, and goes on before «و» and «ولی»', () => {
  expect(pieces('من آب می‌خوام')).toEqual(['من آب می‌خوام'])
  expect(pieces('دیروز با داداشم رفتیم پارک و بستنی خوردیم ولی بارون گرفت')).toEqual(['دیروز با داداشم رفتیم پارک', 'و بستنی خوردیم ولی بارون گرفت'])
  const long = Array.from({ length: 50 }, (_, i) => `ک${i}`)
  expect(pieces(long.join(' ')).join(' ')).toBe(long.join(' '))
  expect(Math.max(...pieces(long.join(' ')).map((piece) => piece.split(' ').length))).toBe(8)
})

it('reads a word again on its own when it went wrong, and gives up rather than say the opposite', async () => {
  const asked: string[] = []
  const reader = (alone: string) => async (text: string) => {
    asked.push(text)
    return ({ 'من نمی‌خوام': 'man mixAm', نمی‌خوام: alone })[text]!
  }
  const right = await makeScript('من نمی‌خوام', async () => 'man nemixAm')
  expect(await makeScript('من نمی‌خوام', reader('nemixAm'))).toEqual(right)
  expect(asked).toEqual(['من نمی‌خوام', 'نمی‌خوام'])
  await expect(makeScript('من نمی‌خوام', reader('mixAm'))).rejects.toThrow(NotSure)
  // The reader went round in circles, or left something out.
  const words: Record<string, string> = { 'نه نه': 'ne ne ne', نه: 'ne' }
  expect(await makeScript('نه نه', async (text) => words[text]!)).toEqual(await makeScript('نه نه', async () => 'na na'))
})

it('makes a long text in parts, because the voice needs much more memory for a long one', async () => {
  const read = async (piece: string) => piece.split(' ').map(() => 'bAbA').join(' ')
  const count = async (text: string) => {
    const scripts = (await makeScript(text, read))!
    const said = scripts.flatMap(({ sounds }) => sounds)
    // Every word is there: four sounds each, and half of them are «b».
    expect(said.filter((sound) => sound === 18)).toHaveLength(2 * text.split(' ').length)
    expect(Math.max(...scripts.map(({ sounds }) => sounds.length))).toBeLessThan(220)
    return scripts.length
  }
  expect(await count('بابا بابا بابا')).toBe(1)
  expect(await count(Array(20).fill('بابا بابا بابا.').join(' '))).toBe(4)
  // Without a full stop too.
  expect(await count(Array(100).fill('بابا').join(' '))).toBe(3)
})

it('reads the short forms of «رفتن» as people say them, and leaves «می‌بریم» as it is', () => {
  // What the reader really gave.
  expect(correct('بیا بریم خونه', 'biyA barim xune')).toBe('biyA berim xune')
  expect(correct('باید برن خونه', 'bAyad bern-e xune')).toBe('bAyad beran xune')
  expect(correct('راه برم', 'rAh baram')).toBe('rAh beram')
  expect(correct('من بری', 'man bari')).toBe('man beri')
  expect(correct('من نرفتم مدرسه', 'man naroftam madrese')).toBe('man naraftam madrese')
  for (const written of ['می‌رفتم', 'میرفتم']) expect(correct(written, 'miroftam')).toBe('miraftam')
  // To carry, and not to go.
  expect(correct('ما کتاب می‌بریم', 'mA ketAb mibarim')).toBe('mA ketAb mibarim')
  expect(correct('ببریم خونه', 'bebarim xune')).toBe('bebarim xune')
  expect(correct('می‌برین', 'miborin')).toBe('mibarin')
  // Soft, and "that I don't go". The sentence shows which.
  expect(correct('پتوی نرم', 'patuye narm')).toBe('patuye narm')
  expect(correct('می‌خوام نرم', 'mikhAm naram')).toBe('mixAm naram')
})

it('reads "my", "your" and "their" at the end of a thing', () => {
  expect(correct('تبلتم کجاست', 'tabletom kojAst')).toBe('tabletam kojAst')
  expect(correct('تبلتم خرابه', 'tabletom-e xarAbe')).toBe('tabletam xarAbe')
  expect(correct('تبلتمو بده', 'tabletomo bede')).toBe('tabletamo bede')
  expect(correct('کلاست', 'kelAst')).toBe('kelAset')
  expect(correct('این تبلتشونه', 'in tabletaSune')).toBe('in tabletaSune')
  expect(correct('تبلت من', 'tablet-e man')).toBe('tablet-e man')
  // Meat, and not "your ear".
  expect(correct('گوشت', 'guSt')).toBe('guSt')
})

it('asks again for one word when its ending is odd, and keeps words that really end so', async () => {
  const letters = async (text: string, words: Record<string, string>) => {
    const asked: string[] = []
    const script = await makeScript(text, async (piece) => (asked.push(piece), words[piece]!))
    return { asked, same: async (right: string) => expect(script).toEqual(await makeScript(text, async () => right)) }
  }
  const song = await letters('آهنگم کجاست', { 'آهنگم کجاست': '?Ahangom kojAst', آهنگم: '?Ahangam' })
  expect(song.asked).toEqual(['آهنگم کجاست', 'آهنگم'])
  await song.same('?Ahangam kojAst')
  const people = await letters('مردم کجان', { 'مردم کجان': 'mardom kojAn', مردم: 'mardom' })
  await people.same('mardom kojAn')
  // An IV drip, and not "my head".
  const drip = await letters('باید سرم بزنم', { 'باید سرم بزنم': 'bAyad serom bezanam', سرم: 'saram' })
  await drip.same('bAyad serom bezanam')
  // Nothing odd, so nothing is asked twice.
  expect((await letters('کتابم کجاست', { 'کتابم کجاست': 'ketAbam kojAst' })).asked).toHaveLength(1)
  for (const [written, read] of [['بیستم', 'bistom'], ['معلم', 'mo?allem'], ['تبلتَم', 'tabletom'], ['خودم', 'xodam'], ['کجاست', 'kojAst'], ['رفت', 'raft']] as const) expect(oddEnding(written, read), written).toBe(false)
  expect(mends('?anArom', '?anAram')).toBe(true)
  expect(mends('mozem', 'muzam')).toBe(false)
})
