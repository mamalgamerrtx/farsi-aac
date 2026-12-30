import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { about } from '../src/data/about.ts'
import { fillAbout } from './about-page.ts'

const site = 'https://farsi-aac.vercel.app/'
const pages = ['index.html', 'about.html'].map((file) => ({
  file,
  address: site + (file === 'index.html' ? '' : file),
  page: new DOMParser().parseFromString(readFileSync(file, 'utf8'), 'text/html'),
}))
const meta = (page: Document, name: string) =>
  page.querySelector(`meta[name='${name}'], meta[property='${name}']`)?.getAttribute('content') ?? ''

test('each page says what it is in Farsi, and its own address', () => {
  for (const { page, address } of pages) {
    for (const text of [page.title, meta(page, 'description'), meta(page, 'og:title'), meta(page, 'og:description')]) {
      expect(text).toMatch(/[آ-ی]/)
    }
    expect(page.querySelector('link[rel=canonical]')?.getAttribute('href')).toBe(address)
    expect(meta(page, 'og:url')).toBe(address)
  }
})

test('about.html gets the whole text of the app, in both languages', () => {
  const page = new DOMParser().parseFromString(fillAbout(readFileSync('about.html', 'utf8')), 'text/html')
  const shown = page.body.textContent!.replace(/\s+/g, ' ')
  for (const { title, lead, parts } of Object.values(about)) {
    for (const text of [title, lead, ...parts.flatMap((part) => [part.title, part.text, part.then ?? '', ...(part.steps ?? []).flat(), ...(part.points ?? [])])]) {
      expect(shown).toContain(text.replace(/[\u2068\u2069]/g, ''))
    }
  }
  for (const file of ['index.html', 'about.html']) expect(fillAbout(readFileSync(file, 'utf8'))).not.toContain('<!-- about:')
})

test('the picture under a shared link is there, and as big as the pages say', () => {
  const picture = readFileSync('public/preview.png')
  for (const { page } of pages) {
    expect(meta(page, 'og:image')).toBe(`${site}preview.png`)
    expect(meta(page, 'og:image:width')).toBe(String(picture.readUInt32BE(16)))
    expect(meta(page, 'og:image:height')).toBe(String(picture.readUInt32BE(20)))
  }
  // WhatsApp leaves out a picture that is too heavy.
  expect(picture.length).toBeLessThan(300_000)
})

test('the site map has every page, and robots.txt leads to it', () => {
  const map = readFileSync('public/sitemap.xml', 'utf8')
  expect([...map.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address)).toEqual(pages.map(({ address }) => address))
  expect(readFileSync('public/robots.txt', 'utf8')).toContain(`Sitemap: ${site}sitemap.xml`)
})

test('the file that proves to Google who owns the site is still there, exactly as Google gave it', () => {
  const file = 'googlea7a2d4c2dad32b2d.html'
  expect(readFileSync(`public/${file}`, 'utf8').trim()).toBe(`google-site-verification: ${file}`)
})

test('what search engines read about the site is valid JSON', () => {
  const [{ page }] = pages as [(typeof pages)[0]]
  expect(JSON.parse(page.querySelector('script[type="application/ld+json"]')!.textContent!)).toMatchObject({ name: 'گویا', url: site })
})
