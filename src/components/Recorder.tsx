import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { readMedia } from '../lib/media'
import { canRecord, longestRecording, startRecording, type Recording } from '../lib/recorder'
import { stopSpeaking, voiceFor } from '../lib/speech'
import { useTexts } from '../lib/texts'
import { Icon } from './Icon'
import { ManaMaker } from './ManaMaker'

/** A new recording, or the key of a saved one. */
export type Sound = Blob | string | undefined

interface Props {
  /** What it should say, to tell the person if it already has a voice. */
  text: string
  sound: Sound
  /** The text that Mana made the sound for. Undefined for a person's own recording. */
  made: string | undefined
  onChange: (sound: Sound, made?: string) => void
  /** True from the press on «ضبط» until the sound is there. Saving would lose it before that. */
  onBusy: (busy: boolean) => void
}

/** Mana's sound says one text only. Once the text is changed, it would say something else than the card. */
export const stillFits = (sound: Sound, made: string | undefined, text: string): Sound =>
  made === undefined || made === text.trim() ? sound : undefined

export function Recorder({ text, sound: kept, made, onChange, onBusy }: Props) {
  const t = useTexts()
  const said = text.trim()
  const sound = stillFits(kept, made, said)
  const [making, setMaking] = useState(false)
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

  const reportBusy = useEffectEvent(onBusy)
  useEffect(() => {
    if (state === 'ready' && !making) return
    reportBusy(true)
    return () => reportBusy(false)
  }, [state, making])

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

  return (
    <fieldset className="field">
      <legend>{t.sound}</legend>
      {state === 'recording' ? (
        <div className="recording">
          <p role="status">{t.recording}</p>
          <Icon name="down" />
          {/* It takes the place of the button that was pressed, so the keys go on here. */}
          <button type="button" autoFocus onClick={() => void stop()}><i />{t.stopRecording}</button>
        </div>
      ) : (
        <div className="choices">
          {sound && (
            <button type="button" className="choice" onClick={() => void play()}>
              {t.listen}
            </button>
          )}
          {canRecord() && (
            <button type="button" className="choice" disabled={state !== 'ready' || making} onClick={() => void start()}>
              {sound && made === undefined ? t.recordAgain : t.record}
            </button>
          )}
          {sound && (
            <button type="button" className="choice" onClick={() => onChange(undefined)}>
              {t.deleteSound}
            </button>
          )}
        </div>
      )}
      {/* She is for what the app's own voice can't say. */}
      {said && state !== 'recording' && (made !== undefined || voiceFor(said) !== 'recorded') && (
        <ManaMaker
          text={said}
          made={!!sound && made !== undefined}
          disabled={state !== 'ready'}
          onMade={(blob) => {
            player.current?.pause()
            setProblem(undefined)
            onChange(blob, said)
          }}
          onBusy={setMaking}
        />
      )}
      {sound instanceof Blob && state === 'ready' && !making && !problem && (
        <p className="recorded" role="status">{made === undefined ? t.recorded : t.manaMade}</p>
      )}
      <p className="detail" role="status">
        {problem ?? (!sound && said && state === 'ready' && !making ? (canRecord() ? t.withoutRecording[voiceFor(said)] : t.cannotRecord) : undefined)}
      </p>
    </fieldset>
  )
}
