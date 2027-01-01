// Words that Mana's reader gets wrong, because Farsi doesn't write short vowels. Written in the
// reader's own letters: A = ā, S = sh, C = ch, x = kh, q = gh, ? = a stop, and -e joins to the next word.
// A - at the end keeps a word from joining to the next one, as a verb never does.
// A vowel mark that someone types wins over this list.
const words = `
نه na|منو mano|برا barA|برام barAm|و va|رو ro|چایی CAyi|گلو galu|مبارک mobArak|بکنم bokonam|بغل baqal
مثل mesl-e|نمی‌دونم nemidunam|می‌دونم midunam|می‌دوئم mido?am|دستت dastet|نظرت nazaret|عیدت ?eydet|دوستت duset
علی ?ali|مهدی mehdi|مصطفی mostafA|کسری kasrA|مرتضی mortezA|رقیه roqayye|سمیه somayye|ثریا sorayyA|طیبه tayyebe
کبری kobrA|کوثر kosar|حلما helmA|هلیا heliyA|الینا ?elinA|النا ?elenA|ملیکا melikA|نجمه najme|آمنه ?Amene|مائده mA?ede
ستایش setAyeS|یاسمین yAsamin|بردیا bardiyA|آرین ?AriyAn|امیرمهدی ?amirmehdi|امیرمحمد ?amirmohammad|امیرحسین ?amirhoseyn
محمدمهدی mohammadmehdi|امیرعلی ?amir?ali|علی‌اصغر ?ali?asqar|علی‌اکبر ?ali?akbar|داریوش dAriyuS|حنانه hannAne|گلی goli|صدیقه seddiqe
برم beram-|بری beri-|بریم berim-|برین berin-|برن beran-|نرن naran-|سرت saret-|می‌برین mibarin-|می‌برن mibaran-
رفتم raftam-|رفتی rafti-|رفتیم raftim-|رفتین raftin-|نرفتم naraftam-|نرفتی narafti-|نرفتیم naraftim-|نرفتین naraftin-
می‌رفتم miraftam-|می‌رفتی mirafti-|می‌رفتیم miraftim-|می‌رفتین miraftin-|می‌رفتن miraftan-
نمی‌رفتم nemiraftam-|نمی‌رفتی nemirafti-|نمی‌رفتیم nemiraftim-|نمی‌رفتین nemiraftin-|نمی‌رفتن nemiraftan-
`

// Things that the reader gets wrong with "my", "your" and "their" at the end, like «تبلتم». Only the thing is
// here. One that turns into another word stays out, like «گوش»: «گوشت» is meat too.
const things = `
تبلت tablet|آیپد ?Aypad|لپ‌تاپ laptAp|کامپیوتر kAmpiyuter|شارژر SArZer|ایکس‌باکس ?iksbAks|کلاس kelAs|پاک‌کن pAkkon|ورزش varzeS|گردش gardeS
لباس lebAs|کاپشن kApSan|تیشرت tiSert|دستکش dastkeS|سیب sib|موز moz|چیپس Cips|سس sos|همبرگر hamberger|آدامس ?AdAms|سرویس servis|اتوبوس ?otobus|اسکوتر ?eskuter
ویلچر vilCer|تاب tAb|تب tab|آدرس ?Adres|پلیس polis|پرستار parastAr|روان‌شناس ravAnSenAs|گفتاردرمان goftArdarmAn|داداش dAdAS|عروس ?arus
`

// «ـو» makes it the object, as in «تبلتمو بده», and «ـه» is "is".
const endings = Object.entries({ م: 'am', ت: 'et', ش: 'eS' }).flatMap(([letter, sound]) => [
  [letter, sound], [`${letter}و`, `${sound}o`], [`${letter}ه`, `${sound}e`], [`${letter}ون`, `e${sound.at(-1)}un`],
])

const pairs = (list: string) => list.trim().split(/[|\n]/).map((pair) => pair.split(' ') as [string, string])

export const fixes: Record<string, string> = Object.fromEntries([
  ...pairs(words),
  // Many people type «میرفتم», without the half-space.
  ...pairs(words).map(([word, read]) => [word.replace(/^(ن?می)\u200c/, '$1'), read]),
  ...pairs(things).flatMap(([thing, read]) => endings.map(([letters, sound]) => [thing + letters, `${read}${sound}-`])),
])
