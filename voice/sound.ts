// Reading, measuring and saving sound. Everything is mono, with samples from -1 to 1.
import { Mp3Encoder } from '@breezystack/lamejs'

export interface Sound {
  samples: Float32Array
  rate: number
}

export function readWav(file: Buffer): Sound {
  if (file.toString('latin1', 0, 4) !== 'RIFF') throw new Error('This is not a WAV file.')
  let rate = 0
  let channels = 0
  let bits = 0
  for (let at = 12; at + 8 <= file.length; ) {
    const name = file.toString('latin1', at, at + 4)
    // Streamed WAV files can give a size that is too big, so stop at the real end.
    const size = Math.min(file.readUInt32LE(at + 4), file.length - at - 8)
    const body = file.subarray(at + 8, at + 8 + size)
    if (name === 'fmt ') {
      channels = body.readUInt16LE(2)
      rate = body.readUInt32LE(4)
      bits = body.readUInt16LE(14)
    } else if (name === 'data') {
      if (bits !== 16 || !channels) throw new Error(`Expected 16-bit sound, got ${bits}-bit.`)
      const samples = new Float32Array(Math.floor(size / 2 / channels))
      for (let i = 0; i < samples.length; i++) samples[i] = body.readInt16LE(i * 2 * channels) / 32768
      return { samples, rate }
    }
    at += 8 + size + (size % 2)
  }
  throw new Error('This WAV file has no sound in it.')
}

const toInt16 = (samples: Float32Array) =>
  Int16Array.from(samples, (sample) => Math.round(Math.max(-1, Math.min(1, sample)) * 32767))

export function toWav({ samples, rate }: Sound): Buffer {
  const sound = Buffer.from(toInt16(samples).buffer)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + sound.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // plain samples
  header.writeUInt16LE(1, 22) // mono
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(sound.length, 40)
  return Buffer.concat([header, sound])
}

/** 48 kbps mono: clear for speech, and about 6 KB a second. */
export function toMp3({ samples, rate }: Sound): Buffer {
  const encoder = new Mp3Encoder(1, rate, 48)
  const parts = [encoder.encodeBuffer(toInt16(samples)), encoder.flush()]
  return Buffer.concat(parts.map((part) => Buffer.from(part)))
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

export const seconds = ({ samples, rate }: Sound) => samples.length / rate
