import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { AddDialog, blankButton } from './components/AddDialog'
import { ButtonDialog } from './components/ButtonDialog'
import { Header } from './components/Header'
import { HistoryPanel } from './components/HistoryPanel'
import { Keyboard } from './components/Keyboard'
import { NameDialog } from './components/NameDialog'
import { Menu, MyButtons, Panel, Urgent, VerbForms, type MenuChoice } from './components/Panels'
import { SettingsPanel } from './components/SettingsPanel'
import { Steps, topOf, type Place } from './components/Steps'
import { findItem, type Item } from './data/board'
import { staysAfter, type Step } from './data/categories'
import { attention } from './lib/clips'
import { lastVerbIndex, newToken, textToken, typed, type Token, type VerbToken } from './lib/grammar'
import { notHeard, remember, saidText, useHistory } from './lib/history'
import { leaving, messageReducer, typedText, type MessageAction } from './lib/message'
import { nameButton, showItem, spokenText, usePersonal, type PersonalButton } from './lib/personal'
import { chime } from './lib/player'
import {
  findFarsiVoice, onVoicesChanged, prepareToken, speakAttention, speakMessage, stopSpeaking, type Problem,
} from './lib/speech'
import { loadMessage, loadSettings, saveMessage, saveSettings, usableTokens } from './lib/storage'
import { moveWithArrows } from './lib/arrows'
import { showTheme } from './lib/theme'
import { useIsPhone } from './lib/useIsPhone'

function noticeFor(problem: Problem): string {
  if (problem.kind === 'no-voice') return 'این دستگاه صدای فارسی نداره. پیام رو نشون بده.'
  if (problem.kind === 'missing') return `«${problem.word}» هنوز صدا نداره. پیام رو نشون بده.`
  return 'صدا پخش نشد. پیام رو نشون بده.'
}

/** What takes the place of the steps for a moment. */
type OpenPanel = 'urgent' | 'history' | 'forms' | 'menu' | 'keyboard' | 'buttons' | 'settings'
/** The window that is open over everything. */
type OpenWindow = { window: 'name' } | { window: 'add' } | { window: 'button'; button: PersonalButton; isNew: boolean }

/** After a word: its question is answered, so the next one comes. The last step stays open. */
const nextStep: Partial<Record<Step, Step>> = { who: 'what', what: 'do' }

/** The step to go back to when a word is deleted. */
function stepOf(token: Token | undefined, isFirst: boolean): Step | undefined {
  if (token?.kind === 'verb') return 'do'
  if (token?.kind !== 'word') return undefined
  const item = findItem(token.id)
  if (item?.folder === 'phrases' || item?.type === 'social') return undefined
  return item?.type === 'person' && isFirst ? 'who' : 'what'
}

export function App() {
  const [message, change] = useReducer(messageReducer, undefined, loadMessage)
  const [settings, setSettings] = useState(loadSettings)
  const [place, setPlace] = useState<Place>(topOf('who'))
  const [panel, setPanel] = useState<OpenPanel>()
  const [opened, setOpened] = useState<OpenWindow>()
  const [notice, setNotice] = useState<string>()
  /** True while «بگو» is reading the message, which turns it into a stop button. */
  const [reading, setReading] = useState(false)
  /** Goes up with every reading, so that an older one doesn't take away the stop button. */
  const readings = useRef(0)
  const personal = usePersonal()
  const history = useHistory()
  const isPhone = useIsPhone()
  const voiceName = useSyncExternalStore(onVoicesChanged, () => findFarsiVoice()?.name)

  useEffect(() => saveMessage(message), [message])
  useEffect(() => saveSettings(settings), [settings])
  useEffect(() => showTheme(settings.dark), [settings.dark])
  useEffect(() => {
    document.addEventListener('keydown', moveWithArrows)
    return () => document.removeEventListener('keydown', moveWithArrows)
  }, [])

  const { tokens } = message
  const { polite } = settings
  const verb = tokens[lastVerbIndex(tokens)] as VerbToken | undefined

  /** Changes the message. One that leaves the screen goes into the history first. */
  function dispatch(action: MessageAction) {
    const left = settings.history && leaving(message, action)
    if (left) remember(left, false)
    change(action)
  }

  // ---------- Speaking ----------

  /** Speaks when the person asked to be heard, and says so when it can't. */
  async function sayAloud(words: Token[], speech = speakMessage(words)) {
    // Kept at once: the page can be closed before the sentence is over.
    const id = settings.history && remember(words, true)
    const problem = await speech
    if (!problem) return
    setNotice(noticeFor(problem))
    if (id) notHeard(id)
  }

  async function read(words: Token[]) {
    const mine = ++readings.current
    setReading(true)
    await sayAloud(words)
    if (mine === readings.current) setReading(false)
  }

  function readMessage() {
    if (settings.history) change({ type: 'said' })
    void read(tokens)
  }

  /** Says words as their button is pressed. With no voice at all, it stays quiet until «بگو». */
  async function sayWords(words: Token[]) {
    if (!settings.sayEachWord) return words.forEach(prepareToken)
    const problem = await speakMessage(words)
    if (problem && problem.kind !== 'no-voice') setNotice(noticeFor(problem))
  }

  // ---------- Adding and changing words ----------

  function add(added: Token[], aloud = false) {
    dispatch({ type: 'add', tokens: added, kept: aloud && settings.history })
    if (aloud) void sayAloud(added)
    else void sayWords(added)
  }

  function addWord(item: Item, aloud = false) {
    if (item.id !== nameButton) return add([newToken(item, tokens, polite)], aloud)
    const { name } = personal
    if (!name) setNotice('اسمت رو می‌تونی توی «تنظیمات» بنویسی.')
    // «من مکس هستم»: with a name it is three words, so the verb can change too.
    const parts = name && [
      newToken(findItem('home-i')!, [], polite),
      textToken('name', name.text),
      newToken(findItem('home-verb-be')!, [], polite),
    ]
    add(parts ?? [newToken(item, tokens, polite)], aloud)
  }

  function moveOn() {
    const next = nextStep[place.step]
    if (settings.nextStep && next && place.category !== staysAfter) setPlace(topOf(next))
  }

  function pressWord(item: Item) {
    addWord(item)
    moveOn()
  }

  function pressPersonal(button: PersonalButton) {
    if (button.kind === 'word') return pressWord(findItem(button.item)!)
    if (button.kind === 'own') add([textToken(button.id, spokenText(button))])
    else add(usableTokens(button.tokens))
    // A sentence of the person's own is often everything they want to say, so it stays here.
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

  /** Also takes back the move to the next step. */
  function deleteLast() {
    const step = stepOf(tokens.at(-1), tokens.length === 1)
    dispatch({ type: 'delete-last' })
    if (settings.nextStep && step) setPlace(topOf(step))
    if (panel === 'forms') setPanel(undefined)
  }

  function clear() {
    stopSpeaking()
    dispatch({ type: 'clear' })
    setPlace(topOf('who'))
    if (panel === 'forms') setPanel(undefined)
  }

  // ---------- Panels and windows ----------

  const closePanel = () => setPanel(undefined)
  const togglePanel = (next: OpenPanel) => setPanel(panel === next ? undefined : next)
  const newButton = () => setOpened({ window: 'button', button: blankButton(), isNew: true })
  const startNewButton = () => (tokens.length > 0 ? setOpened({ window: 'add' }) : newButton())

  function choose(choice: MenuChoice) {
    if (choice === 'name') setOpened({ window: 'name' })
    else setPanel(choice)
  }

  /** On every page, and always speaks. */
  const fixed = (id: string, color: 'no' | 'yes' | 'help') => {
    const item = findItem(id)!
    return <button type="button" className={`fixed ${color}`} onClick={() => addWord(item, true)}>{showItem(item, polite).label}</button>
  }

  return (
    // Any press closes the last notice, so nothing disappears on a timer.
    <div className="app" data-size={settings.size} data-colors={settings.manyColors ? 'many' : 'one'} onClickCapture={() => setNotice(undefined)}>
      <Header
        tokens={tokens}
        verb={verb}
        polite={polite}
        canRestore={message.cleared.length > 0}
        reading={reading}
        typing={panel === 'keyboard'}
        choosingForm={panel === 'forms'}
        notice={notice}
        dark={settings.dark}
        onDark={() => setSettings({ ...settings, dark: !settings.dark })}
        onSpeak={readMessage}
        onStop={stopSpeaking}
        onChangeVerb={changeVerb}
        onForms={() => setPanel('forms')}
        onDelete={deleteLast}
        onClear={clear}
        onRestore={() => dispatch({ type: 'restore' })}
        history={history.length > 0 ? (panel === 'history' ? 'open' : 'closed') : undefined}
        onHistory={() => togglePanel('history')}
      />
      {!panel && (
        <Steps
          words={{ settings, isPhone, personal, onWord: pressWord, onPersonal: pressPersonal, onNew: startNewButton }}
          place={place}
          onPlace={setPlace}
        />
      )}
      {panel === 'urgent' && (
        <Panel title="فوری" onClose={closePanel}>
          <Urgent
            settings={settings}
            isPhone={isPhone}
            onWord={(item) => addWord(item, true)}
            onAttention={() => {
              chime()
              void sayAloud([textToken(typed, attention.text)], speakAttention())
            }}
          />
        </Panel>
      )}
      {panel === 'forms' && verb && (
        <Panel title="شکل فعل" onClose={closePanel}>
          <VerbForms
            verb={verb}
            polite={polite}
            onChange={(next) => {
              changeVerb(next)
              closePanel()
            }}
          />
        </Panel>
      )}
      {panel === 'keyboard' && (
        <Panel title="کیبورد" onClose={closePanel}>
          <Keyboard text={typedText(tokens) ?? ''} letters={settings.letters} isPhone={isPhone} onType={type} />
        </Panel>
      )}
      {panel === 'menu' && <Panel title="تنظیمات" onClose={closePanel}><Menu onChoose={choose} /></Panel>}
      {panel === 'history' && (
        <HistoryPanel
          on={settings.history}
          onClose={closePanel}
          onSay={(said) => void read(said.tokens)}
          onUse={(said) => {
            dispatch({ type: 'add', tokens: said.tokens, kept: true })
            closePanel()
          }}
          onForgotten={(said) => dispatch({ type: 'forget', text: said && saidText(said.tokens) })}
        />
      )}
      {panel === 'buttons' && (
        <Panel title="دکمه‌های من" onClose={closePanel}>
          <MyButtons polite={polite} onNew={startNewButton} onChange={(button) => setOpened({ window: 'button', button, isNew: false })} />
        </Panel>
      )}
      {panel === 'settings' && (
        <Panel title="بیشتر" onClose={closePanel}>
          <SettingsPanel settings={settings} voiceName={voiceName} onChange={setSettings} />
        </Panel>
      )}
      <nav className="bottom" aria-label="دکمه‌های ثابت">
        {fixed('home-no', 'no')}
        {fixed('home-yes', 'yes')}
        {fixed('home-enough', 'help')}
        {fixed('home-help', 'help')}
        <button type="button" className="fixed urgent" aria-expanded={panel === 'urgent'} onClick={() => togglePanel('urgent')}>فوری</button>
        <button type="button" className="fixed more" aria-expanded={panel === 'menu'} onClick={() => togglePanel('menu')}>تنظیمات</button>
      </nav>
      {opened?.window === 'name' && <NameDialog letters={settings.letters} onClose={() => setOpened(undefined)} />}
      {opened?.window === 'add' && <AddDialog tokens={tokens} onNew={newButton} onClose={() => setOpened(undefined)} />}
      {opened?.window === 'button' && (
        <ButtonDialog
          key={opened.button.id}
          button={opened.button}
          isNew={opened.isNew}
          letters={settings.letters}
          onClose={() => setOpened(undefined)}
        />
      )}
    </div>
  )
}
