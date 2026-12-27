// Makes every recording equally loud and cuts the silence off its ends. The voice
// maker uses this for Gemini's clips, and the app for a person's own recordings.

/** Mono sound, with samples from -1 to 1. */
export interface Sound {
  samples: Float32Array<ArrayBuffer>
  rate: number
}

/** Loudness of each hundredth of a second, in dB. */
export function loudness({ samples, rate }: Sound): number[] {
  const size = Math.round(rate / 100)
  const levels: number[] = []
  for (let at = 0; at < samples.length; at += size) {
    let sum = 0
    const end = Math.min(at + size, samples.length)
    for (let i = at; i < end; i++) sum += samples[i]! ** 2
    levels.push(10 * Math.log10(sum / (end - at) + 1e-10))
  }
  return levels
}

const at = (sorted: number[], share: number) => sorted[Math.floor((sorted.length - 1) * share)] ?? -100

/** Anything louder than this is speech. */
export function speechLevel(levels: number[]): number {
  const sorted = levels.toSorted((a, b) => a - b)
  const loud = at(sorted, 0.95)
  const quiet = at(sorted, 0.05)
  return Math.max(loud - 35, Math.min(quiet + 8, loud - 15), -70)
}

/** Every clip gets the same loudness, so no word jumps out of a sentence. */
const targetLevel = -20
const highestPeak = 0.89

/**
 * Cuts the silence off both ends, evens out the loudness and softens the edges.
 * The same steps run on Gemini's clips and on a person's own recordings.
 */
export function finish(sound: Sound): Sound {
  const levels = loudness(sound)
  const limit = speechLevel(levels)
  const first = levels.findIndex((level) => level > limit)
  const last = levels.findLastIndex((level) => level > limit)
  if (first < 0) throw new Error('This clip is silent.')

  // Keep a little on each side: soft sounds like «ه» and «ف» start and end quietly.
  const hundredth = Math.round(sound.rate / 100)
  const start = Math.max(0, first - 3) * hundredth
  const samples = sound.samples.slice(start, (last + 7) * hundredth)

  const voiced = levels.slice(first, last + 1).filter((level) => level > limit)
  const power = voiced.reduce((sum, level) => sum + 10 ** (level / 10), 0) / voiced.length
  const peak = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0)
  const gain = Math.min(10 ** ((targetLevel - 10 * Math.log10(power)) / 20), highestPeak / peak)

  const fade = Math.min(hundredth, samples.length / 2)
  for (let i = 0; i < samples.length; i++) {
    const edge = Math.min(1, i / fade, (samples.length - 1 - i) / fade)
    samples[i]! *= gain * edge
  }
  return { samples, rate: sound.rate }
}
