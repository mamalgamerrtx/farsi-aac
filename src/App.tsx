import { useEffect, useReducer, useState, useSyncExternalStore } from 'react'
import { Board, home } from './components/Board'
import { MessageBar } from './components/MessageBar'
import { SettingsDialog } from './components/SettingsDialog'
import { VerbStrip } from './components/VerbStrip'
import { findItem, type Item } from './data/board'
import { attention } from './lib/clips'
import { lastVerbIndex, newToken, type Token, type VerbToken } from './lib/grammar'
import { messageReducer } from './lib/message'
import { chime } from './lib/player'
import {
  findFarsiVoice,
  onVoicesChanged,
  prepareToken,
  speakAttention,
  speakMessage,
  stopSpeaking,
  type Problem,
} from './lib/speech'
import { loadMessage, loadSettings, saveMessage, saveSettings } from './lib/storage'
import { useIsPhone } from './lib/useIsPhone'

const noKeyboard = 'صفحه‌کلید هنوز ساخته نشده.'

function noticeFor(problem: Problem): string {
  if (problem.kind === 'no-voice') return 'این دستگاه صدای فارسی نداره. پیام رو نشون بده.'
  if (problem.kind === 'missing') return `«${problem.word}» هنوز صدا نداره. پیام رو نشون بده.`
  return 'صدا پخش نشد. پیام رو نشون بده.'
}

export function App() {
  const [message, dispatch] = useReducer(messageReducer, undefined, loadMessage)
  const [settings, setSettings] = useState(loadSettings)
  const [page, setPage] = useState(home)
  const [screen, setScreen] = useState(1)
  const [notice, setNotice] = useState<string>()
  const [settingsOpen, setSettingsOpen] = useState(false)
  /** True while «بگو» is reading the message, which turns it into a stop button. */
  const [reading, setReading] = useState(false)
  const isPhone = useIsPhone()
  const voiceName = useSyncExternalStore(onVoicesChanged, () => findFarsiVoice()?.name)

  useEffect(() => saveMessage(message), [message])
  useEffect(() => saveSettings(settings), [settings])

  const { tokens } = message
  const verbAt = lastVerbIndex(tokens)
  const verb = tokens[verbAt] as VerbToken | undefined

  /** Speaks when the person asked to be heard, and says so when it can't. */
  async function sayAloud(speech: Promise<Problem | undefined>) {
    const problem = await speech
    if (problem) setNotice(noticeFor(problem))
  }

  async function readMessage() {
    setReading(true)
    await sayAloud(speakMessage(tokens))
    setReading(false)
  }

  /** Says a word as its button is pressed. With no voice at all, it stays quiet until «بگو». */
  async function sayWord(token: Token) {
    if (!settings.sayEachWord) return prepareToken(token)
    const problem = await speakMessage([token])
    if (problem && problem.kind !== 'no-voice') setNotice(noticeFor(problem))
  }

  function addWord(item: Item, aloud = false) {
    const token = newToken(item, tokens, settings.polite)
    dispatch({ type: 'add', token })
    void (aloud ? sayAloud(speakMessage([token])) : sayWord(token))
  }

  function changeVerb(token: VerbToken) {
    dispatch({ type: 'change-verb', token })
    void sayWord(token)
  }

  function open(nextPage: string, nextScreen = 1) {
    setPage(nextPage)
    setScreen(nextScreen)
  }

  return (
    // Any press closes the last notice, so nothing disappears on a timer.
    <div className="app" onClickCapture={() => setNotice(undefined)}>
      <MessageBar
        tokens={tokens}
        activeIndex={verbAt}
        canRestore={message.cleared.length > 0}
        reading={reading}
        onSpeak={() => void readMessage()}
        onStop={stopSpeaking}
        onDelete={() => dispatch({ type: 'delete-last' })}
        onClear={() => dispatch({ type: 'clear' })}
        onRestore={() => dispatch({ type: 'restore' })}
      />
      <VerbStrip
        verb={verb}
        polite={settings.polite}
        showEnglish={settings.showEnglish}
        onChange={changeVerb}
      />
      <Board
        page={page}
        screen={screen}
        isPhone={isPhone}
        polite={settings.polite}
        showEnglish={settings.showEnglish}
        onWord={(item) => addWord(item)}
        onFolder={(folder) => open(folder.id)}
      />
      <nav className="bottom-bar" aria-label="دکمه‌های ثابت">
        {/* «نه» is one press away on every page, and always speaks. */}
        <button type="button" className="control no" onClick={() => addWord(findItem('home-no')!, true)}>
          نه
        </button>
        <button type="button" className="control" onClick={() => open(home)}>
          {isPhone ? 'اصلی' : 'صفحه اصلی'}
        </button>
        {isPhone && (
          <button type="button" className="control" onClick={() => open(page, screen === 1 ? 2 : 1)}>
            {screen === 1 ? 'صفحه ۲' : 'صفحه ۱'}
          </button>
        )}
        <button
          type="button"
          className="control later"
          aria-disabled="true"
          onClick={() => setNotice(noKeyboard)}
        >
          {isPhone ? 'کیبورد' : 'صفحه‌کلید'}
        </button>
        <button
          type="button"
          className="control"
          onClick={() => {
            chime()
            void sayAloud(speakAttention())
          }}
        >
          {isPhone ? 'توجه' : attention.text}
        </button>
        <button
          type="button"
          className="control gear"
          aria-label="تنظیمات"
          onClick={() => setSettingsOpen(true)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2.5" />
            <circle cx="8" cy="17" r="2.5" />
          </svg>
        </button>
      </nav>
      <div className="notice-area" role="status">
        {notice && <p className="notice">{notice}</p>}
      </div>
      {settingsOpen && (
        <SettingsDialog
          settings={settings}
          voiceName={voiceName}
          onChange={setSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}
