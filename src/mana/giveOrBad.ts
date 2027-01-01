// «بده» is two words: bede, "give", and bade, "it's bad". So are «بدم», «بدی», «بدین» and «بدن». They are
// written alike, and Mana's reader often took the wrong one. Here the words around it decide.

const list = (words: string) => new Set(words.trim().split(/\s+/))

/** In the reader's letters. */
const forms: Record<string, { give: string; bad: string }> = {
  بده: { give: 'bede', bad: 'bade' },
  بدم: { give: 'bedam', bad: 'badam' },
  بدی: { give: 'bedi', bad: 'badi' },
  بدیم: { give: 'bedim', bad: 'badim' },
  بدین: { give: 'bedin', bad: 'badin' },
  // "Body" too, which sounds like "they are bad".
  بدن: { give: 'bedan', bad: 'badan' },
}

/** «بدم میاد»: I don't like it. */
const dislike: Record<string, string> = { بدم: 'badam', بدت: 'badat', بدش: 'badeS', بدمون: 'bademun', بدتون: 'badetun', بدشون: 'badeSun' }
const comes = /^(?:ن?می\u200c?[اآ]?(?:د|ومد|مد|ید)|[اآ]?ومده?|[اآ]مده?|نیومده?|نیامده?|بیاد|نیاد)$/

/** These have one meaning, and the reader gets them wrong. */
const onlyGive: Record<string, string> = { نده: 'nade', بدش: 'bedeS', بدمش: 'bedameS', بدینش: 'bedineS' }

/** Who gets it. */
const receivers = list('به بهم بهت بهش بهمون بهتون بهشون')
/** «گوش بده» and the like: these make one verb with "give". */
const givenThings = list(`گوش اجازه ادامه جواب نشون نشونم نشونت نشونش قول هل تاب ماساژ انجام پس یاد یادم یادت یادش فشار تکون
  توضیح خبر فرصت تحویل رای نجات شفا امتحان لفت قلقلک دست`)
/** Before "that I give", "that you give" ... */
const wishes = /^(?:باید|نباید|شاید|بذار|بذارین|نذار|نذارین|بگو|بگین|اگه|اگر|کاش|کاشکی|لطفا|بیا|ن?می\u200c?(?:خوا.*|ش[هد]|تون.*|ذار.*))$/
/** The words of a sentence before this one don't count. */
const ends = /^(?:ن?می\u200c?(?!خوا|ش[هد]$|تون|ذار).+|نیست|هست|است|دارم|داری|داره|ندارم|نداری|نداره|شد|نشد|بود|نبود|کن|نکن|کنم|کردم|کردی|کرد|بده|بدم|بدی|بدیم|بدین|چون|ولی|اما|که)$/
/** «روز بدی بود»: what comes after "a bad day". */
const was = /^(?:بود.*|نبود.*|شد.*|نشد.*|بشه|دار.*|ندار.*|داشت.*|نداشت.*|دید.*|ندید.*|کرد.*|نکرد.*|کنی|نکنی|هست.*|نیست.*|است|گفت.*|زد.*|خورد.*|شنید.*|افتاد.*|ن?می\u200c?(?!خوا|ش[هد]$).+)$/

const very = list('خیلی چقدر چقد انقدر اینقدر انقد اینقد اونقدر واقعا')
const thisOrThat = list('این اون اینا اونا همین همون')
/** What can be bad, but isn't given. With «ـم», «ـش» ... it is "my ...": «حالم بده». */
const state = 'حال|حس|احساس|وضع|وضعیت|بو|مزه|طعم|اخلاق|رفتار|هوا|روز|شب|خواب|دل|روحیه|کیفیت|اوضاع'
const isState = new RegExp(`^(?:${state}|صدا|قیافه|فکر|کار|آدم|پسر|دختر|بچه|چیز|اتفاق|خبر|عادت|جای|سرفه|درد)$`)
/** «صداش بده», but not «صدا بده», which is "make a sound". */
const stateOf = new RegExp(`^(?:${state}|صدا|قیافه)(?:\\u200c?ا?[متش]|مون|تون|شون|\\u200c?ی)$`)
/** Nobody gives these, so «هوا بده» can only be "it's bad". */
const neverGiven = list('هوا وضع وضعیت اوضاع دروغ دعوا جنگ کتک تنهایی شلوغی مریضی سروصدا استرس گرما سرما')
/** «زدن بده»: hitting is bad. */
const doing = /.[دت]ن$/
/** Words that end in «و» by themselves. In others it makes the object: «آبو بده». */
const ownO = list('تو دو بو مو نو جلو آلو عمو پتو دارو هلو لیمو کاهو جارو زانو بازو ابرو مانتو رادیو ویدیو')
const isObject = (word: string) => word === 'رو' || word === 'را' || receivers.has(word) || (/[^او]و$/.test(word) && !ownO.has(word))

const last = (words: string[]) => words.at(-1) ?? ''

/** "It's bad", from the words before «بده» in its sentence. */
function isBad(before: string[]): boolean {
  const beside = last(before)
  return (
    // «این غذا بده» can't be "give this food": that needs «رو».
    before.some((word) => thisOrThat.has(word)) ||
    // «حال مامان بده», «بوی غذا بده», «روز من بده»
    before.some((word) => word === 'حال' || stateOf.test(word)) || (beside === 'من' && isState.test(before.at(-2) ?? '')) ||
    // «برام بده», «برای دندونات بده»
    /^(?:برام|برات|براش|برامون|براتون|براشون|چرا|کجاش)$/.test(beside) || before.at(-2) === 'برای' ||
    // «خوبه یا بده», «زدن بده»
    (/^(?:یا|هم|نه)$/.test(beside) && before.some((word) => /^خوبه?$/.test(word))) || doing.test(beside)
  )
}

/** How to read word `i`, or undefined when it isn't one of these, or the reader's own guess is as good. */
export function giveOrBad(words: string[], i: number): string | undefined {
  const word = words[i]!
  const next = words[i + 1]
  const after = next === 'خیلی' ? words[i + 2] : next
  if (Object.hasOwn(dislike, word) && after && comes.test(after)) return dislike[word]
  if (Object.hasOwn(onlyGive, word)) return onlyGive[word]
  if (!Object.hasOwn(forms, word)) return undefined
  const { give, bad } = forms[word]!

  const start = words.slice(0, i).findLastIndex((other) => ends.test(other)) + 1
  const before = words.slice(start, i)
  const beside = last(before)
  const toSomeone = !!next && (receivers.has(next) || next === 'من')
  // «به نظرم بده»
  const toMyMind = /^نظر[متش]$/.test(beside)
  const hasObject = !toMyMind && before.some(isObject)
  const wished = before.some((other) => wishes.test(other))

  if (word === 'بدن') {
    // Mostly "body". "They give" comes last: «باید بدن», «بهم آب بدن».
    const body = (next && !receivers.has(next)) || /^(?:به|از|با|روی|توی|تو|کل|این)$/.test(beside)
    return !body && (wished || hasObject || givenThings.has(beside)) ? give : undefined
  }
  // «حالم بده بهم دارو بده»: the second part has its own verb.
  if (word === 'بده' && (stateOf.test(beside) || neverGiven.has(beside))) return bad
  // «خبر بدی شنیدم»
  if (word === 'بدی' && next && was.test(next) && !wished && !hasObject) return bad
  if (toSomeone || givenThings.has(beside)) return give
  if (very.has(beside) && !hasObject) return bad

  if (word === 'بدی') {
    // «روز بدی بود», «چه آدم بدی»
    if (isState.test(beside) || stateOf.test(beside) || before[0] === 'چه') return bad
    if (wished || hasObject) return give
    if (next) return undefined
    // «تو بدی» can be both.
    return beside === 'تو' ? undefined : give
  }
  if (word !== 'بده') return give

  if (toMyMind) return bad
  // «فکر کنم بده», «خوب نیست بده»
  if (!beside && (/^ن?می\u200c?دون/.test(words[i - 1] ?? '') || (words[i - 2] === 'فکر' && start === i) || (words[i - 1] === 'نیست' && /^خوب/.test(words[i - 2] ?? '')))) return bad
  return !hasObject && !wished && isBad(before) ? bad : give
}
