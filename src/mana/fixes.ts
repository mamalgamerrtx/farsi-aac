// Words that Mana's reader gets wrong, because Farsi doesn't write short vowels. Written in the
// reader's own letters: A = ā, S = sh, C = ch, x = kh, q = gh, ? = a stop, and -e joins to the next word.
// A vowel mark that someone types wins over this list.
export const fixes: Record<string, string> = Object.fromEntries(
  `
نه na|منو mano|برا barA|برام barAm|و va|رو ro|چایی CAyi|گلو galu|مبارک mobArak|بکنم bokonam|بغل baqal
مثل mesl-e|نمی‌دونم nemidunam|می‌دونم midunam|می‌دوئم mido?am|دستت dastet|نظرت nazaret|عیدت ?eydet|دوستت duset
علی ?ali|مهدی mehdi|مصطفی mostafA|کسری kasrA|مرتضی mortezA|رقیه roqayye|سمیه somayye|ثریا sorayyA|طیبه tayyebe
کبری kobrA|کوثر kosar|حلما helmA|هلیا heliyA|الینا ?elinA|النا ?elenA|ملیکا melikA|نجمه najme|آمنه ?Amene|مائده mA?ede
ستایش setAyeS|یاسمین yAsamin|بردیا bardiyA|آرین ?AriyAn|امیرمهدی ?amirmehdi|امیرمحمد ?amirmohammad|امیرحسین ?amirhoseyn
محمدمهدی mohammadmehdi|امیرعلی ?amir?ali|علی‌اصغر ?ali?asqar|علی‌اکبر ?ali?akbar|داریوش dAriyuS|حنانه hannAne|گلی goli|صدیقه seddiqe
`
    .trim()
    .split(/[|\n]/)
    .map((pair) => pair.split(' ') as [string, string]),
)
