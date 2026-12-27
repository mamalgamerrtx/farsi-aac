import { useEffect, useReducer, useState, useSyncExternalStore } from 'react'
import { AddDialog, blankButton } from './components/AddDialog'
import { Board, home } from './components/Board'
import { ButtonDialog, notSaved } from './components/ButtonDialog'
import { EditBar } from './components/EditBar'
import { Keyboard } from './components/Keyboard'
import { MessageBar } from './components/MessageBar'
import { NameDialog } from './components/NameDialog'
import { SettingsDialog } from './components/SettingsDialog'
import { VerbStrip } from './components/VerbStrip'
import { findItem, type Item, type Position } from './data/board'
import { attention } from './lib/clips'
import {
  lastVerbIndex, newToken, textToken, typed, type Token, type VerbToken,
} from './lib/grammar'
import { messageReducer, typedText } from './lib/message'
import {
  favorites, freePlaces, nameButton, saveButton, spokenText, usePersonal, type PersonalButton,
} from './lib/personal'
import { chime } from './lib/player'
import { columnsAtOnce, screenCount, screenOf } from './lib/screens'
import {
  findFarsiVoice,
  onVoicesChanged,
  prepareToken,
  speakAttention,
  speakMessage,
  stopSpeaking,
  type Problem,
} from './lib/speech'
import { loadMessage, loadSettings, saveMessage, saveSettings, usableTokens, type Settings } from './lib/storage'
import { useIsPhone } from './lib/useIsPhone'

function noticeFor(problem: Problem): string {
  if (problem.kind === 'no-voice') return 'این دستگاه صدای فارسی نداره. پیام رو نشون بده.'
  if (problem.kind === 'missing') return `«${problem.word}» هنوز صدا نداره. پیام رو نشون بده.`
  return 'صدا پخش نشد. پیام رو نشون بده.'
}

/** The window that is open over the board. */
type Open =
  | { window: 'settings' }
  | { window: 'name' }
  | { window: 'add'; place: Position }
  | { window: 'button'; button: PersonalButton; isNew: boolean }

const number = (value: number) => value.toLocaleString('fa')

export function App() {
  const [message, dispatch] = useReducer(messageReducer, undefined, loadMessage)
  const [settings, setSettings] = useState(loadSettings)
  const [page, setPage] = useState(home)
  const [screen, setScreen] = useState(1)
  const [notice, setNotice] = useState<string>()
  const [opened, setOpened] = useState<Open>()
  const [typing, setTyping] = useState(false)
  const [editing, setEditing] = useState(false)
  /** The button that is waiting for its new place. */
  const [moving, setMoving] = useState<PersonalButton>()
  /** True while «بگو» is reading the message, which turns it into a stop button. */
  const [reading, setReading] = useState(false)
  const personal = usePersonal()
  const isPhone = useIsPhone()
  const columns = columnsAtOnce(settings.size, isPhone)
  const screens = screenCount(columns)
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

  /** Says words as their button is pressed. With no voice at all, it stays quiet until «بگو». */
  async function sayWords(words: Token[]) {
    if (!settings.sayEachWord) return words.forEach(prepareToken)
    const problem = await speakMessage(words)
    if (problem && problem.kind !== 'no-voice') setNotice(noticeFor(problem))
  }

  function add(added: Token[], aloud = false) {
    dispatch({ type: 'add', tokens: added })
    if (aloud) void sayAloud(speakMessage(added))
    else void sayWords(added)
  }

  function addWord(item: Item, aloud = false) {
    if (item.id !== nameButton) return add([newToken(item, tokens, settings.polite)], aloud)
    const { name } = personal
    if (!name) setNotice('اسمت رو می‌تونی توی تنظیمات بنویسی.')
    // «من مکس هستم»: with a name it is three words, so the strip can change «هستم» too.
    const parts = name && [
      newToken(findItem('home-i')!, [], settings.polite),
      textToken('name', name.text),
      newToken(findItem('home-verb-be')!, [], settings.polite),
    ]
    add(parts ?? [newToken(item, tokens, settings.polite)], aloud)
  }

  function addPersonal(button: PersonalButton) {
    if (button.kind === 'word') addWord(findItem(button.item)!)
    else if (button.kind === 'own') add([textToken(button.id, spokenText(button))])
    else add(usableTokens(button.tokens))
  }

  function changeVerb(token: VerbToken) {
    dispatch({ type: 'change-verb', token })
    void sayWords([token])
  }

  function type(text: string) {
    const before = typedText(tokens) ?? ''
    dispatch({ type: 'type', text })
    // A finished word is said like a pressed one. If nothing can say it, that waits for «بگو».
    if (!settings.sayEachWord || text.length <= before.length || !/\S\s$/.test(text)) return
    let same = 0
    while (same < before.length && before[same] === text[same]) same++
    const from = text.slice(0, same).search(/\S*$/)
    void speakMessage([textToken(typed, text.slice(from))])
  }

  function open(nextPage: string, nextScreen = 1) {
    setPage(nextPage)
    setScreen(nextScreen)
    setTyping(false)
  }

  function changeSettings(next: Settings) {
    // The same screen number would show other columns.
    if (next.size !== settings.size) setScreen(1)
    setSettings(next)
  }

  // ---------- Changing the board ----------

  function startEditing() {
    setOpened(undefined)
    setTyping(false)
    setEditing(true)
  }

  function stopEditing() {
    setEditing(false)
    setMoving(undefined)
  }

  function pressPlace(place: Position) {
    if (moving) {
      if (!saveButton({ ...moving, page, place })) setNotice(notSaved)
      setMoving(undefined)
    } else if (tokens.length > 0) {
      setOpened({ window: 'add', place })
    } else {
      setOpened({ window: 'button', button: blankButton(page, place), isNew: true })
    }
  }

  function editHint(): string {
    const free = freePlaces(page, personal.buttons)
    if (free.length === 0) return 'اینجا جای خالی نداره. یه پوشه رو باز کن.'
    const here = free.some((place) => screenOf(place.column_from_right, columns) === shownScreen)
    if (!here) return `جای خالی توی صفحه ${number(screenOf(free[0]!.column_from_right, columns))} هست.`
    if (moving) return 'جای تازه‌ش رو بزن.'
    return 'یه جای خالی رو بزن، یا دکمه‌ی خودتو تا عوضش کنی.'
  }

  // Turning a phone sideways can leave fewer screens than before.
  const shownScreen = Math.min(screen, screens)
  const nextScreen = (shownScreen % screens) + 1

  return (
    // Any press closes the last notice, so nothing disappears on a timer.
    <div className="app" onClickCapture={() => setNotice(undefined)}>
      <MessageBar
        tokens={tokens}
        activeIndex={verbAt}
        canRestore={message.cleared.length > 0}
        reading={reading}
        typing={typing}
        onSpeak={() => void readMessage()}
        onStop={stopSpeaking}
        onDelete={() => dispatch({ type: 'delete-last' })}
        onClear={() => dispatch({ type: 'clear' })}
        onRestore={() => dispatch({ type: 'restore' })}
      />
      {editing ? (
        <EditBar
          text={editHint()}
          done={moving ? 'همون‌جا بمونه' : 'تموم شد'}
          onDone={() => (moving ? setMoving(undefined) : stopEditing())}
        />
      ) : (
        <VerbStrip
          verb={verb}
          polite={settings.polite}
          showEnglish={settings.showEnglish}
          onChange={changeVerb}
        />
      )}
      {typing ? (
        <Keyboard
          text={typedText(tokens) ?? ''}
          letters={settings.letters}
          isPhone={isPhone}
          onType={type}
        />
      ) : (
        <Board
          page={page}
          screen={shownScreen}
          columns={columns}
          size={settings.size}
          polite={settings.polite}
          showEnglish={settings.showEnglish}
          personal={personal}
          editing={editing}
          onWord={(item) => addWord(item)}
          onPersonal={(button) =>
            editing ? setOpened({ window: 'button', button, isNew: false }) : addPersonal(button)
          }
          onFolder={(folder) => open(folder.id)}
          onPlace={pressPlace}
          onName={() => setOpened({ window: 'name' })}
          onStartEditing={startEditing}
        />
      )}
      <nav className="bottom-bar" aria-label="دکمه‌های ثابت">
        {/* «نه» is one press away on every page, and always speaks. */}
        <button type="button" className="control no" onClick={() => addWord(findItem('home-no')!, true)}>
          نه
        </button>
        <button type="button" className="control" onClick={() => open(home)}>
          {isPhone ? 'اصلی' : 'صفحه اصلی'}
        </button>
        {screens > 1 && (
          <button type="button" className="control" onClick={() => open(page, typing ? shownScreen : nextScreen)}>
            صفحه {number(typing ? shownScreen : nextScreen)}
          </button>
        )}
        <button
          type="button"
          className="control"
          aria-label="محبوب‌ها"
          aria-current={page === favorites && !typing ? 'page' : undefined}
          onClick={() => open(favorites)}
        >
          {isPhone ? (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.05 5.9L12 16.9l-5.25 2.8 1.05-5.9-4.3-4.1l5.9-.8z" />
            </svg>
          ) : (
            'محبوب‌ها'
          )}
        </button>
        <button
          type="button"
          className="control"
          aria-pressed={typing}
          onClick={() => {
            stopEditing()
            setTyping(!typing)
          }}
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
          onClick={() => setOpened({ window: 'settings' })}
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
      {opened?.window === 'settings' && (
        <SettingsDialog
          settings={settings}
          voiceName={voiceName}
          onChange={changeSettings}
          onEditBoard={startEditing}
          onName={() => setOpened({ window: 'name' })}
          onClose={() => setOpened(undefined)}
        />
      )}
      {opened?.window === 'name' && (
        <NameDialog letters={settings.letters} onClose={() => setOpened(undefined)} />
      )}
      {opened?.window === 'add' && (
        <AddDialog
          page={page}
          place={opened.place}
          tokens={tokens}
          onNew={() =>
            setOpened({ window: 'button', button: blankButton(page, opened.place), isNew: true })
          }
          onClose={() => setOpened(undefined)}
        />
      )}
      {opened?.window === 'button' && (
        <ButtonDialog
          key={opened.button.id}
          button={opened.button}
          isNew={opened.isNew}
          letters={settings.letters}
          onMove={() => {
            setMoving(opened.button)
            setOpened(undefined)
          }}
          onClose={() => setOpened(undefined)}
        />
      )}
    </div>
  )
}
