// Writes the text of src/data/about.ts into about.html, and its first lines into index.html for
// browsers without JavaScript. Both happen in `npm run build` and in `npm run dev`.
import type { Plugin } from 'vite'
import { about, aboutSentence, farsiIn } from '../src/data/about.ts'
import type { Language } from '../src/lib/texts.ts'

const safe = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
const line = (text: string) => farsiIn(text).map((piece, i) => (i % 2 ? `<bdi lang="fa">${safe(piece)}</bdi>` : safe(piece))).join('')
const list = (items: string[], tag: 'ol' | 'ul') => `<${tag}>\n${items.map((item) => `<li>${item}</li>`).join('\n')}\n</${tag}>`
const sentence = `<p class="said" lang="fa" dir="rtl">${aboutSentence.map((word) => `<span>${word}</span>`).join(' ')}</p>`

/** Everything after the first lines. The English part stands under the Farsi one, so its headings are one level lower. */
const partsOf = (language: Language, heading: 'h2' | 'h3') => about[language].parts.map(({ title, text, steps, then, points }) => [
  `<${heading}>${line(title)}</${heading}>`,
  text && `<p>${line(text)}</p>`,
  steps && list(steps.map(([question, example]) => `<b>${line(question)}</b> ${line(example)}`), 'ol') + `\n${sentence}`,
  then && `<p>${line(then)}</p>`,
  points && list(points.map(line), 'ul'),
].filter(Boolean).join('\n')).join('\n')

/** The marks in the two pages, and what takes their places. */
export const fillAbout = (html: string) => html.replace(/<!-- about: (fa|en) (title|lead|parts) -->/g, (_, language: Language, what: string) =>
  what === 'parts' ? partsOf(language, language === 'fa' ? 'h2' : 'h3') : line(about[language][what as 'title' | 'lead']))

export const aboutPage = (): Plugin => ({ name: 'about-page', transformIndexHtml: { order: 'pre', handler: fillAbout } })
