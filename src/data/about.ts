// What «گویا» is, in both languages. «درباره» shows it in the app, and scripts/about-page.ts
// puts the same text in about.html, so the two never differ.
import type { Language } from '../lib/texts'

interface Part {
  title: string
  text: string
  /** Each question of the board, with an example. */
  steps?: [question: string, example: string][]
  /** Comes after the steps and the sentence they make. */
  then?: string
  points?: string[]
}
interface About {
  title: string
  lead: string
  parts: Part[]
}

/** The sentence that the examples of the steps make. */
export const aboutSentence = ['من', 'آب', 'می‌خوام']

/** Around a Farsi word in an English text. `farsiIn` finds it. */
const farsi = (text: string) => `\u2068${text}\u2069`
/** Cuts a text in pieces, where every second one is Farsi inside English. */
export const farsiIn = (text: string) => text.split(/\u2068(.*?)\u2069/)

const [i, water, want] = aboutSentence.map(farsi)

export const about: Record<Language, About> = {
  fa: {
    title: '«گویا»، برنامه‌ی AAC فارسی',
    lead: '«گویا» به کسی که حرف نمی‌زنه یا حرف زدن براش سخته کمک می‌کنه حرفش رو به فارسی بزنه. روی کلمه‌ها می‌زنی، جمله ساخته می‌شه و برنامه اون رو با صدا می‌گه.',
    parts: [
      {
        title: 'AAC یعنی چی؟',
        text: 'به هر راهی که کنار حرف زدن یا به جای اون به آدم کمک می‌کنه منظورش رو برسونه، AAC یا «ارتباط مکمل و جایگزین» می‌گن. مثلاً عکس، نوشتن، یا برنامه‌ای که کلمه‌ها رو با صدا می‌گه.',
      },
      {
        title: '«گویا» برای کیه؟',
        text: 'برای فارسی‌زبان‌هایی که حرف نمی‌زنن، کم حرف می‌زنن، یا بعضی وقت‌ها نمی‌تونن حرف بزنن. بیشتر با فکر به اوتیسم ساخته شده، چون حرف زدن برای بعضی از آدم‌های اوتیستیک سخته یا ممکن نیست. ولی هر کسی که به دردش می‌خوره می‌تونه ازش استفاده کنه.',
      },
      {
        title: 'چطور کار می‌کنه؟',
        text: 'برنامه هر بار فقط یه سؤال می‌پرسه تا صفحه شلوغ نشه:',
        steps: [['کی؟', 'مثلاً «من»'], ['چی؟ / کجا؟', 'مثلاً «آب»'], ['چیکار؟', 'مثلاً «می‌خوام»']],
        then: 'بعد «بگو» رو می‌زنی و برنامه جمله رو با صدا می‌گه.',
      },
      {
        title: 'چی داره؟',
        text: '',
        points: [
          '«نه»، «آره»، «بسه» و «کمک» همیشه روی تخته هستن و با یه بار زدن گفته می‌شن.',
          '«حس من»، که با چند تا سؤال ساده و تصویری کمک می‌کنه اسم حست رو پیدا کنی و بگیش.',
          'جمله‌های آماده با فیلتر، و «فوری» برای چیزهایی مثل درد و دستشویی.',
          'کارت‌ها و جمله‌های خودت، با عکس و صدای ضبط‌شده‌ی خودت.',
          'کیبورد فارسی که کلمه پیشنهاد می‌ده.',
          'صدای «مانا»، که جمله‌هایی رو می‌گه که یه کلمه‌شون صدای آماده نداره. فقط باید یه بار دانلودش کنی.',
          'دکمه‌های بزرگ‌تر، حالت تاریک، و منوهای انگلیسی برای کسی که فارسی نمی‌خونه.',
          'بعد از بار اول، بدون اینترنت هم باز می‌شه. صداها رو هم می‌تونی یه بار دانلود کنی.',
        ],
      },
      {
        title: 'خوبه بدونی',
        text: '',
        points: [
          '«گویا» توی مرورگر گوشی، تبلت و کامپیوتر باز می‌شه و ثبت‌نام نمی‌خواد.',
          'کارت‌ها، عکس‌ها، صداها، حس‌ها و تاریخچه‌ات فقط توی مرورگر خودت می‌مونن. از «پشتیبان» توی تنظیمات می‌تونی توی یه فایل نگهشون داری.',
          'هنوز هیچ درمانگری «گویا» رو بررسی نکرده، و «گویا» جای گفتاردرمانی یا روان‌درمانی رو نمی‌گیره.',
        ],
      },
    ],
  },
  en: {
    title: 'Gooya, a Farsi AAC app',
    lead: 'Gooya helps people who don’t speak, or find speaking hard, to say what they want in Farsi (Persian). Press words to build a sentence, and Gooya says it out loud.',
    parts: [
      {
        title: 'What is AAC?',
        text: 'AAC, or augmentative and alternative communication, is any way to get your meaning across beside speech or instead of it. Pictures, writing, or an app that says words out loud, for example.',
      },
      {
        title: 'Who is Gooya for?',
        text: 'For Farsi speakers who don’t speak, speak little, or sometimes can’t speak. It is made mostly with autism in mind, because speaking is hard or not possible for some autistic people. But anyone who finds it useful can use it.',
      },
      {
        title: 'How does it work?',
        text: 'The app asks only one question at a time, so the screen stays calm:',
        steps: [['Who?', `For example ${i} (I)`], ['What? / Where?', `For example ${water} (water)`], ['Doing what?', `For example ${want} (want)`]],
        then: 'Then press “Speak”, and the app says the sentence out loud.',
      },
      {
        title: 'What does it have?',
        text: '',
        points: [
          `${farsi('نه')} (no), ${farsi('آره')} (yes), ${farsi('بسه')} (enough) and ${farsi('کمک')} (help) are always on the board, and one press says them.`,
          '“My feeling”, which helps you find the name of a feeling with a few simple picture questions, and say it.',
          'Ready-made sentences with a filter, and “Urgent” for things like pain and the bathroom.',
          'Your own cards and sentences, with your own photo and recorded voice.',
          'A Farsi keyboard that suggests words.',
          'The Mana voice, for sentences with a word that has no recorded sound. You download her once.',
          'Bigger buttons, a dark mode, and English menus for people who don’t read Farsi.',
          'After the first time, it opens without internet too. You can also download the voices once.',
        ],
      },
      {
        title: 'Good to know',
        text: '',
        points: [
          'Gooya opens in the browser of a phone, a tablet or a computer, and needs no account.',
          'Your cards, pictures, sounds, feelings and history stay in your own browser only. “Backup” in Settings keeps them in a file.',
          'No therapist has reviewed Gooya yet, and it doesn’t replace speech therapy or psychotherapy.',
        ],
      },
    ],
  },
}
