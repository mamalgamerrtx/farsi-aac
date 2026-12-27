// Reading, measuring and saving sound. Everything is mono, with samples from -1 to 1.
import { Mp3Encoder } from '@breezystack/lamejs'
import type { Sound } from '../src/lib/finish.ts'

export { finish, loudness, speechLevel, type Sound } from '../src/lib/finish.ts'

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

export const seconds = ({ samples, rate }: Sound) => samples.length / rate
