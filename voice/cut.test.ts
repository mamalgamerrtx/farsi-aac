import { expect, it } from 'vitest'
import { cut, CutError } from './cut'
import { finish, loudness, readWav, seconds, toWav, type Sound } from './sound'

const rate = 24000
const words = ['نه', 'سلام', 'می‌خوام', 'نه، ممنون', 'کتاب', 'دستشویی', 'من', 'خوشحال', 'آب', 'مدرسه']

/** Each stand-in word is a tone with its own pitch, so a wrong cut shows. */
function recording(options: { pause?: (i: number) => number; skip?: number; twice?: number } = {}) {
  const { pause = () => 0.6, skip, twice } = options
  const samples: number[] = []
  const silence = (length: number) => samples.push(...new Array<number>(Math.round(length * rate)).fill(0))
  const tone = (length: number, pitch: number, level: number) => {
    for (let i = 0; i < length * rate; i++) samples.push(level * Math.sin((2 * Math.PI * pitch * i) / rate))
  }
  silence(0.2)
  words.forEach((word, i) => {
    if (i === skip) return
    for (let time = 0; time < (i === twice ? 2 : 1); time++) {
      const length = word.replace(/[^\p{L}]/gu, '').length * 0.08 + 0.15
      const level = i % 2 ? 0.1 : 0.4
      tone(length / 2, 200 + i * 50, level)
      // A stop inside the word, and a longer one at a comma.
      silence(word.includes('،') ? 0.3 : 0.07)
      tone(length / 2, 200 + i * 50, level)
      silence(pause(i))
    }
  })
  return { samples: Float32Array.from(samples), rate }
}

const pitch = ({ samples }: Sound) => {
  let crossings = 0
  for (let i = 1; i < samples.length; i++) if (samples[i - 1]! < 0 && samples[i]! >= 0) crossings++
  const voiced = samples.filter((sample) => sample !== 0).length
  return crossings / (voiced / rate)
}

it.each([
  ['even pauses', () => 0.6],
  ['uneven pauses', (i: number) => 0.35 + (i % 3) * 0.4],
])('cuts every word out, with %s', (_, pause) => {
  const pieces = cut(recording({ pause }), words)
  expect(pieces).toHaveLength(words.length)
  pieces.forEach(({ sound }, i) => {
    const heard = pitch(finish(sound))
    expect(Math.abs(heard - (200 + i * 50)), words[i]).toBeLessThan(20)
  })
})

it('refuses a recording with a word too few or too many', () => {
  expect(() => cut(recording({ skip: 5 }), words)).toThrow(CutError)
  expect(() => cut(recording({ twice: 5 }), words)).toThrow(CutError)
})

it('gives every clip the same loudness and short edges', () => {
  const clips = cut(recording(), words).map(({ sound }) => finish(sound))
  const loud = clips.map((clip) => Math.max(...loudness(clip)))
  expect(Math.max(...loud) - Math.min(...loud)).toBeLessThan(1)
  expect(seconds(clips[0]!)).toBeLessThan(0.6)
})

it('reads back the WAV files it writes', () => {
  const sound = recording()
  const again = readWav(toWav(sound))
  expect(again.rate).toBe(rate)
  expect(again.samples).toHaveLength(sound.samples.length)
  expect(Math.abs(again.samples[6000]! - sound.samples[6000]!)).toBeLessThan(0.001)
})
