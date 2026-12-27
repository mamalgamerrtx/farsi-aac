import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import clipNumbers from '../data/voice.json'
import wordsJson from '../data/words.json'
import { allClips, type VoiceData } from './clips'
import { findItem, items, verbForms } from '../data/board'
import { newToken, people, tokenSpoken, type Token, type VerbToken } from './grammar'
import { clipSteps } from './speech'

const clips = new Map(allClips(wordsJson as unknown as VoiceData).map((clip) => [clip.id, clip]))
const said = (token: Token) => clipSteps([token]).map((step) => clips.get(step.clip)?.text)
const without = (text: string) => text.replace(/ ?… ?/, '|').split('|')

it('has a clip that says exactly the same words for every button', () => {
  for (const item of items) {
    for (const polite of [false, true]) {
      const token = newToken(item, [], polite)
      expect(said(token), item.id).toEqual(without(tokenSpoken(token)))
    }
  }
})

it('has a clip that says exactly the same words for every verb form', () => {
  for (const item of items.filter((item) => item.verb)) {
    for (const key of Object.keys(verbForms(item.verb!))) {
      const negative = key.endsWith('_negative')
      const form = key.replace('_negative', '') as VerbToken['form']
      for (const { person } of people) {
        const token = { ...(newToken(item, [], false) as VerbToken), form, negative, person }
        if (tokenSpoken(token)) expect(said(token), `${item.id} ${key} ${person}`).toEqual([tokenSpoken(token)])
      }
    }
  }
})

it('keeps words that only look alike in different clips', () => {
  const clipOf = (id: string) => clipSteps([newToken(findItem(id)!, [], false)])[0]!.clip
  expect(clipOf('home-he-she')).not.toBe(clipOf('home-that'))
  expect(clipOf('home-who')).not.toBe(clipOf('home-when'))
  expect(clipOf('home-no')).not.toBe(clipOf('time-nine'))
})

it('lists only real sound files, for words that have not changed since', () => {
  const listed = Object.keys(clipNumbers)
  const files = existsSync('public/voice') ? new Set(readdirSync('public/voice')) : new Set()
  const takes = existsSync('voice/takes.json') ? JSON.parse(readFileSync('voice/takes.json', 'utf8')) : {}
  for (const id of listed) {
    expect(files.has(`${id}.mp3`), `${id}.mp3`).toBe(true)
    // If this fails, a word was corrected after its clip was made: run npm run voice make.
    expect(takes[id]?.text, id).toBe(clips.get(id)?.text)
  }
})
