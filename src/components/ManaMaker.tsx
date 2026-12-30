import { useEffect, useId, useRef, useState } from 'react'
import { NothingToSay, sayWithMana, useMana } from '../lib/mana'
import { playSound, prepare } from '../lib/player'
import { stopSpeaking } from '../lib/speech'
import { useTexts } from '../lib/texts'
import { ManaDownload } from './ManaDownload'

interface Props {
  text: string
  /** She has made the sound that is there now. */
  made: boolean
  disabled: boolean
  onMade: (sound: Blob) => void
  /** True while she is making it. Saving would lose it before that. */
  onBusy: (busy: boolean) => void
}

const vowels = { a: '\u064e', e: '\u0650', o: '\u064f' }

/** Makes the sound with Mana, and helps her when she reads a word wrong. */
export function ManaMaker({ text, made, disabled, onMade, onBusy }: Props) {
  const t = useTexts()
  const id = useId()
  const { here } = useMana()
  const [asking, setAsking] = useState(false)
  const [making, setMaking] = useState(false)
  const [problem, setProblem] = useState<string>()
  /** The text with vowel marks, only for her to read. The card keeps its own text. */
  const [reading, setReading] = useState<string>()
  const box = useRef<HTMLInputElement>(null)
  const open = useRef(true)
  useEffect(() => {
    open.current = true
    return () => void (open.current = false)
  }, [])
  // Marks for one text mean nothing on another.
  const [readingOf, setReadingOf] = useState(text)
  if (readingOf !== text) {
    setReadingOf(text)
    setReading(undefined)
  }

  async function make() {
    setAsking(false)
    setProblem(undefined)
    setMaking(true)
    onBusy(true)
    try {
      const sound = await sayWithMana(reading ?? text)
      if (!open.current) return
      onMade(sound)
      // A phone that won't start it by itself still has «گوش بده».
      void playSound(sound).catch(() => undefined)
    } catch (error) {
      if (open.current) setProblem(error instanceof NothingToSay ? t.manaNoWords : t.manaFailed)
    } finally {
      onBusy(false)
      if (open.current) setMaking(false)
    }
  }

  function press() {
    stopSpeaking()
    // Phones only allow sound that a tap has started, so the sound system wakes up here.
    prepare([])
    if (here) void make()
    else setAsking(true)
  }

  function addVowel(mark: string) {
    const input = box.current!
    const at = input.selectionEnd ?? input.value.length
    setReading(input.value.slice(0, at).replace(/[\u064e-\u0650]$/, '') + mark + input.value.slice(at))
    // The cursor goes on after the mark, once React has drawn it.
    requestAnimationFrame(() => {
      input.focus()
      const next = input.value.slice(0, at).replace(/[\u064e-\u0650]$/, '').length + 1
      input.setSelectionRange(next, next)
    })
  }

  return (
    <div className="mana">
      {asking ? (
        <ManaDownload onReady={() => open.current && void make()} onCancel={() => setAsking(false)} />
      ) : (
        <div className="choices">
          <button type="button" className="choice" disabled={disabled || making || here === undefined} onClick={press}>
            {made ? t.manaAgain : t.makeWithMana}
          </button>
          {made && !making && reading === undefined && (
            <button type="button" className="choice" onClick={() => setReading(text)}>{t.readWrong}</button>
          )}
        </div>
      )}
      {reading !== undefined && !asking && (
        <div className="reading">
          <label htmlFor={id}>{t.howToRead}</label>
          <input id={id} ref={box} type="text" lang="fa" dir="rtl" autoComplete="off" maxLength={400} value={reading} onChange={(event) => setReading(event.target.value)} />
          <div className="choices">
            {(Object.keys(vowels) as (keyof typeof vowels)[]).map((vowel) => (
              <button key={vowel} type="button" className="choice" onClick={() => addVowel(vowels[vowel])}>
                {t.vowels[vowel]}
              </button>
            ))}
          </div>
          <p className="detail">{t.howToReadDetail}</p>
        </div>
      )}
      <p className="detail" role="status">{making ? t.manaMaking : problem}</p>
    </div>
  )
}
