import { useEffect, useRef, useState } from 'react'
import { readMedia } from '../lib/media'
import { canRecord, longestRecording, startRecording, type Recording } from '../lib/recorder'
import { stopSpeaking, voiceFor } from '../lib/speech'
import { useTexts } from '../lib/texts'

/** A new recording, or the key of a saved one. */
export type Sound = Blob | string | undefined

interface Props {
  /** What it should say, to tell the person if it already has a voice. */
  text: string
  sound: Sound
  onChange: (sound: Sound) => void
}

export function Recorder({ text, sound, onChange }: Props) {
  const t = useTexts()
  const [state, setState] = useState<'ready' | 'starting' | 'recording' | 'finishing'>('ready')
  const [problem, setProblem] = useState<string>()
  const recording = useRef<Recording>(undefined)
  const player = useRef<HTMLAudioElement>(undefined)
  const open = useRef(true)

  // Closing the window lets go of the microphone.
  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
      recording.current?.cancel()
      player.current?.pause()
    }
  }, [])

  async function start() {
    setProblem(undefined)
    stopSpeaking()
    player.current?.pause()
    setState('starting')
    try {
      const started = await startRecording()
      if (!open.current) return started.cancel()
      recording.current = started
      setState('recording')
    } catch {
      setState('ready')
      setProblem(t.noMicrophone)
    }
  }

  async function stop() {
    const ending = recording.current
    if (!ending) return
    recording.current = undefined
    setState('finishing')
    try {
      const made = await ending.stop()
      if (open.current) onChange(made)
    } catch {
      setProblem(t.heardNothing)
    }
    setState('ready')
  }

  useEffect(() => {
    if (state !== 'recording') return
    const timer = setTimeout(() => void stop(), longestRecording * 1000)
    return () => clearTimeout(timer)
  }, [state])

  async function play() {
    setProblem(undefined)
    stopSpeaking()
    player.current?.pause()
    // Made before anything is awaited, because an iPhone only lets a tap start sound.
    const audio = (player.current = new Audio())
    try {
      const blob = typeof sound === 'string' ? await readMedia(sound) : sound!
      const address = URL.createObjectURL(blob)
      audio.onended = audio.onpause = () => URL.revokeObjectURL(address)
      audio.src = address
      await audio.play()
    } catch {
      setProblem(t.notPlayed)
    }
  }

  const said = text.trim()
  return (
    <fieldset className="field">
      <legend>{t.sound}</legend>
      {state === 'recording' ? (
        <button type="button" className="choice recording" onClick={() => void stop()}>
          {t.recording}
        </button>
      ) : (
        <div className="choices">
          {sound && (
            <button type="button" className="choice" onClick={() => void play()}>
              {t.listen}
            </button>
          )}
          {canRecord() && (
            <button type="button" className="choice" disabled={state !== 'ready'} onClick={() => void start()}>
              {sound ? t.recordAgain : t.record}
            </button>
          )}
          {sound && (
            <button type="button" className="choice" onClick={() => onChange(undefined)}>
              {t.deleteSound}
            </button>
          )}
        </div>
      )}
      <p className="detail" role="status">
        {problem ?? (!sound && said && state === 'ready' ? (canRecord() ? t.withoutRecording[voiceFor(said)] : t.cannotRecord) : undefined)}
      </p>
    </fieldset>
  )
}
