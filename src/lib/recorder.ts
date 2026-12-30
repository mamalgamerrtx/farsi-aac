// Records a person's own voice for one button.
import { finish } from './finish'
import { setSession } from './player'

/** Long enough for a few sentences. */
export const longestRecording = 20
export const rate = 24000

export interface Recording {
  /** Ends it and gives back a finished sound file. Throws if nothing was heard. */
  stop: () => Promise<Blob>
  cancel: () => void
}

export const canRecord = () => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'

/** Call it from a tap. The browser asks for permission the first time. */
export async function startRecording(): Promise<Recording> {
  // An iPhone ends the microphone at once if the page is only allowed to play.
  setSession('play-and-record')
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (error) {
    setSession('playback')
    throw error
  }
  const parts: Blob[] = []
  let recorder: MediaRecorder
  let ended: Promise<void>
  try {
    recorder = new MediaRecorder(stream)
    recorder.ondataavailable = (event) => parts.push(event.data)
    ended = new Promise<void>((done) => {
      recorder.onstop = () => done()
    })
    recorder.start()
  } catch (error) {
    // Or the microphone would stay on, and an iPhone would go on playing everything as in a phone call.
    for (const track of stream.getTracks()) track.stop()
    setSession('playback')
    throw error
  }

  const close = async () => {
    if (recorder.state !== 'inactive') recorder.stop()
    await ended
    for (const track of stream.getTracks()) track.stop()
    setSession('playback')
  }
  return {
    cancel: () => void close(),
    stop: async () => {
      await close()
      return toSoundFile(new Blob(parts, { type: recorder.mimeType }))
    },
  }
}

/**
 * Browsers record in formats that other browsers can't always play. A plain WAV
 * works everywhere, so a recording can later move to another device.
 */
async function toSoundFile(recorded: Blob): Promise<Blob> {
  const bytes = await recorded.arrayBuffer()
  const decoder = new OfflineAudioContext(1, 1, rate)
  const decoded = await decoder.decodeAudioData(bytes)
  const mixer = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate)
  const source = mixer.createBufferSource()
  source.buffer = decoded
  source.connect(mixer.destination)
  source.start()
  const samples = (await mixer.startRendering()).getChannelData(0)
  return toWav(finish({ samples: Float32Array.from(samples), rate }).samples)
}

export function toWav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const text = (at: number, letters: string) => {
    for (let i = 0; i < letters.length; i++) view.setUint8(at + i, letters.charCodeAt(i))
  }
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  text(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // plain samples
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  samples.forEach((sample, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true))
  return new Blob([view], { type: 'audio/wav' })
}
