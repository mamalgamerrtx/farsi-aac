import { useEffect, useEffectEvent, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { AddDialog, blankButton } from './components/AddDialog'
import { ButtonDialog } from './components/ButtonDialog'
import { GuideBar } from './components/GuideBar'
import { GuideEnd } from './components/GuideEnd'
import { Header } from './components/Header'
import { HistoryPanel } from './components/HistoryPanel'
import { Keyboard } from './components/Keyboard'
import { eraseLast } from './components/Keys'
import { Menu, type MenuChoice } from './components/Menu'
import { NameDialog } from './components/NameDialog'
import { MyButtons, Panel, Urgent, VerbForms } from './components/Panels'
import { SettingsPanel } from './components/SettingsPanel'
import { Steps, topOf, type Place } from './components/Steps'
import { Welcome } from './components/Welcome'
import { Wheel } from './components/Wheel'
import { findItem, type Item } from './data/board'
import { staysAfter, type Step } from './data/categories'
import { attention } from './lib/clips'
import { lastVerbIndex, newToken, textToken, typed, type Token, type VerbToken } from './lib/grammar'
import { alwaysOpen, guideSteps, hasKeys, isFirstVisit, setWelcomed, writes, type Guide } from './lib/guide'
import { notHeard, remember, saidText, useHistory } from './lib/history'
import { emptyMessage, leaving, messageReducer, typedText, type MessageAction } from './lib/message'
import { nameButton, showItem, spokenText, usePersonal, type PersonalButton } from './lib/personal'
import { chime, prepare } from './lib/player'
import {
  findFarsiVoice, onVoicesChanged, prepareToken, speakAttention, speakMessage, stopSpeaking, type Problem,
} from './lib/speech'
import { loadMessage, loadSettings, saveMessage, saveSettings, usableTokens } from './lib/storage'
import { moveWithArrows } from './lib/arrows'
import { LanguageContext, showLanguage, texts, type Texts } from './lib/texts'
import { showTheme } from './lib/theme'
import { useIsPhone } from './lib/useIsPhone'

function noticeFor(problem: Problem, t: Texts): string {
  if (problem.kind === 'no-voice') return t.noVoice
  return problem.kind === 'missing' ? t.missingVoice(problem.word) : t.failedVoice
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
  /** A page instead of the board: the first one, until the person has chosen a way in, or the end of the guide. */
  const [page, setPage] = useState<'welcome' | 'end' | undefined>(() => (isFirstVisit() ? 'welcome' : undefined))
  const [guide, setGuide] = useState<Guide>()
  /** How many times «بگو» has finished, for the guide. */
  const [heard, setHeard] = useState(0)
  /** The same for the buttons that always speak. */
  const [aside, setAside] = useState(0)
  /** Goes up with every step back, to draw the words anew. */
  const [backs, setBacks] = useState(0)
  const personal = usePersonal()
  const history = useHistory()
  const isPhone = useIsPhone()
  /** The text box of the message. While it has the focus, a phone shows its keyboard. */
  const input = useRef<HTMLInputElement>(null)
  const voiceName = useSyncExternalStore(onVoicesChanged, () => findFarsiVoice()?.name)

  // What is on the screen during the guide is only practice.
  const ownMessage = guide?.own ?? message
  useEffect(() => saveMessage(ownMessage), [ownMessage])
  useEffect(() => saveSettings(settings), [settings])
  useEffect(() => showTheme(settings.dark), [settings.dark])
  useEffect(() => showLanguage(settings.language), [settings.language])
  useEffect(() => {
    document.addEventListener('keydown', moveWithArrows)
    return () => document.removeEventListener('keydown', moveWithArrows)
  }, [])

  const { tokens } = message
  const { polite } = settings
  const t = texts[settings.language]
  const verb = tokens[lastVerbIndex(tokens)] as VerbToken | undefined
  const guideStep = guide?.steps[guide.at]
  const keepsHistory = settings.history && !guide

  /** Changes the message. One that leaves the screen goes into the history first. */
  function dispatch(action: MessageAction) {
    const left = keepsHistory && leaving(message, action)
    if (left) remember(left, false)
    change(action)
  }

  // ---------- Speaking ----------

  /** Speaks when the person asked to be heard, and says so when it can't. */
  async function sayAloud(words: Token[], speech = speakMessage(words)) {
    // Kept at once: the page can be closed before the sentence is over.
    const id = keepsHistory && remember(words, true)
    const problem = await speech
    if (!problem) return
    setNotice(noticeFor(problem, t))
    if (id) notHeard(id)
  }

  /** For the buttons that always speak. The guide counts them. */
  async function sayAside(words: Token[], speech?: Promise<Problem | undefined>) {
    await sayAloud(words, speech)
    setAside((before) => before + 1)
  }

  async function read(words: Token[]) {
    const mine = ++readings.current
    setReading(true)
    await sayAloud(words)
    if (mine !== readings.current) return
    setReading(false)
    setHeard((before) => before + 1)
  }

  function readMessage() {
    if (keepsHistory) change({ type: 'said' })
    void read(tokens)
  }

  /** Says words as their button is pressed. With no voice at all, it stays quiet until «بگو». */
  async function sayWords(words: Token[]) {
    if (!settings.sayEachWord) return words.forEach(prepareToken)
    const problem = await speakMessage(words)
    if (problem && problem.kind !== 'no-voice') setNotice(noticeFor(problem, t))
  }

  // ---------- Adding and changing words ----------

  function add(added: Token[], aloud = false) {
    // «کمک» is heard during the guide too, but it doesn't get into the practice sentence.
    if (guide && aloud) return void sayAside(added)
    dispatch({ type: 'add', tokens: added, kept: aloud && keepsHistory })
    if (aloud) void sayAloud(added)
    else void sayWords(added)
  }

  function addWord(item: Item, aloud = false) {
    if (item.id !== nameButton) return add([newToken(item, tokens, polite)], aloud)
    const { name } = personal
    if (!name) setNotice(t.nameHint)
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

  function openMenu() {
    // The last step of the guide: only there it can be pressed.
    if (guide) return nextInGuide()
    togglePanel('menu')
  }

  function choose(choice: MenuChoice) {
    if (choice === 'name') setOpened({ window: 'name' })
    else setPanel(choice)
  }

  // ---------- The first visit and the guide ----------

  /** Shows a step of the guide, or its last page after the last step. */
  function goToStep(steps: Guide['steps'], at: number, own: Guide['own']) {
    const step = steps[at]
    if (!step) {
      leaveGuide()
      return setPage('end')
    }
    // The phone's keyboard would cover what comes next.
    input.current?.blur()
    // After «بعدی» the board may not be where this step starts. A sentence that fits stays as the person made it.
    // So does the page of a category that the person has scrolled to.
    const samePlace = place.step === step.place.step && place.category === step.place.category
    const start = {
      tokens: tokens.length === step.tokens.length ? tokens : step.tokens,
      place: samePlace ? place : step.place,
      heard,
      aside,
    }
    change({ type: 'replace', message: { ...emptyMessage, tokens: start.tokens } })
    setPlace(start.place)
    closePanel()
    setGuide({ steps, at, start, own })
  }

  function startGuide() {
    const steps = guideSteps(hasKeys())
    setPage(undefined)
    goToStep(steps, 0, message)
  }

  function leaveGuide() {
    setWelcomed()
    if (guide) change({ type: 'replace', message: guide.own })
    setGuide(undefined)
    setPlace(topOf('who'))
    closePanel()
  }

  const nextInGuide = () => guide && goToStep(guide.steps, guide.at + 1, guide.own)
  function backInGuide() {
    if (!guide) return
    goToStep(guide.steps, guide.at - 1, guide.own)
    // Back to how that step started, also a category that was scrolled down.
    setPlace(guide.steps[guide.at - 1]!.place)
    setBacks(backs + 1)
  }
  const afterChange = useEffectEvent(() => {
    if (!guide || !guideStep?.done({ tokens, place, heard, aside }, guide.start)) return
    if (!guideStep.pause) return void nextInGuide()
    const timer = setTimeout(goOn, guideStep.pause)
    return () => clearTimeout(timer)
  })
  const goOn = useEffectEvent(() => void nextInGuide())
  useEffect(() => afterChange(), [tokens, place, heard, aside, guide?.at])

  // Marks what this step is about, wherever it is on the board. The rest is dim: see styles.css.
  useLayoutEffect(() => {
    if (!guideStep) return
    const marked: HTMLElement[] = []
    const mark = (selector: string | undefined, as: string) => {
      for (const element of selector ? document.querySelectorAll<HTMLElement>(selector) : []) {
        element.dataset.now = as
        marked.push(element)
      }
    }
    mark(guideStep.also, 'any')
    mark(guideStep.target, 'this')
    return () => {
      for (const element of marked) delete element.dataset.now
    }
  })

  /** During the guide, only what the step is about does something, and everything that is always there. */
  const waits = (target: Element) =>
    !!guideStep && ![alwaysOpen, guideStep.target, guideStep.also].some((selector) => selector && target.closest(selector))

  // ---------- Keys of a computer ----------

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
    // A window closes itself with Escape, and has text boxes of its own.
    if (page || document.querySelector('dialog[open]')) return
    if (guideStep && !guideStep.keys?.includes(event.key) && !(panel && event.key === 'Escape')) return
    if (event.key === 'Escape') {
      // Held down, it would close the settings and then clear the message too.
      if (event.repeat) return
      if (panel) closePanel()
      else if (tokens.length > 0) clear()
      else return
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      const box = event.target === input.current ? input.current : undefined
      const text = typedText(tokens)
      if (text && box) {
        // Letters go one by one, by the text box itself. Behind the last one, Delete has nothing to do there.
        if (event.key === 'Backspace' || box.selectionStart !== text.length) return
        type(eraseLast(text))
      } else if (text && panel === 'keyboard') return
      else if (tokens.length === 0) return
      // Held down, it takes one word, or stops where the typed letters end.
      else if (!event.repeat) deleteLast()
    } else return
    event.preventDefault()
    setNotice(undefined)
  })
  useEffect(() => {
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  /** On every page, and always speaks. */
  const fixed = (id: string, color: 'no' | 'yes' | 'help') => {
    const item = findItem(id)!
    return <button type="button" className={`fixed ${color}`} lang="fa" onClick={() => addWord(item, true)}>{showItem(item, polite).label}</button>
  }

  if (page === 'end') {
    return (
      <LanguageContext value={settings.language}>
        <GuideEnd manyColors={settings.manyColors} onBegin={() => setPage(undefined)} />
      </LanguageContext>
    )
  }
  if (page === 'welcome') {
    return (
      <LanguageContext value={settings.language}>
        <Welcome
          manyColors={settings.manyColors}
          onLanguage={(language) => setSettings({ ...settings, language })}
          onNew={startGuide}
          onReturning={() => {
            setWelcomed()
            setPage(undefined)
          }}
        />
      </LanguageContext>
    )
  }
  return (
    <LanguageContext value={settings.language}>
      <div
        className="app"
        data-size={settings.size}
        data-colors={settings.manyColors ? 'many' : 'one'}
        data-guide={guide && ''}
        onClickCapture={(event) => {
          if (waits(event.target as Element)) {
            event.preventDefault()
            event.stopPropagation()
          }
          // Any press closes the last notice, so nothing disappears on a timer.
          setNotice(undefined)
        }}
        // A press outside the message closes the phone's keyboard, which an iPhone doesn't do by itself.
        // It comes after the button's own work, so a word is still added with one press.
        onClick={(event) => {
          if (!(event.target as Element).closest('.message')) input.current?.blur()
        }}
      >
        {guide && <GuideBar guide={guide} onBack={backInGuide} onNext={nextInGuide} onSkip={leaveGuide} />}
        <Header
          tokens={tokens}
          verb={verb}
          polite={polite}
          atHome={!panel && !guide}
          canRestore={message.cleared.length > 0}
          hasHistory={history.length > 0}
          reading={reading}
          ownKeyboard={panel === 'keyboard'}
          choosingForm={panel === 'forms'}
          notice={notice}
          dark={settings.dark}
          locked={!!guideStep && guideStep.target !== writes}
          input={input}
          onWrite={() => {
            // One keyboard at a time.
            if (panel === 'keyboard') closePanel()
            // Phones only let a tap start sound, and typed words are said without one.
            prepare([])
          }}
          onType={type}
          onDark={() => setSettings({ ...settings, dark: !settings.dark })}
          onSpeak={readMessage}
          onStop={stopSpeaking}
          onChangeVerb={changeVerb}
          onForms={() => setPanel('forms')}
          onDelete={deleteLast}
          onClear={clear}
          onRestore={() => dispatch({ type: 'restore' })}
          onHistory={() => setPanel('history')}
        />
        {!panel && (
          <Steps
            key={backs}
            words={{ settings, isPhone, personal, onWord: pressWord, onPersonal: pressPersonal, onNew: startNewButton, arrow: guideStep?.arrow }}
            place={place}
            onPlace={setPlace}
          />
        )}
        {panel === 'urgent' && (
          <Panel title={t.urgent} onClose={closePanel}>
            <Urgent
              settings={settings}
              isPhone={isPhone}
              onWord={(item) => addWord(item, true)}
              onAttention={() => {
                chime()
                void sayAside([textToken(typed, attention.text)], speakAttention())
              }}
            />
          </Panel>
        )}
        {panel === 'forms' && verb && (
          <Panel title={t.verbForms} onClose={closePanel}>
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
          <Panel title={t.keyboard} onClose={closePanel}>
            <Keyboard text={typedText(tokens) ?? ''} letters={settings.letters} isPhone={isPhone} onType={type} />
          </Panel>
        )}
        {panel === 'menu' && (
          <Panel title={t.settings}>
            <Menu onLanguage={(language) => setSettings({ ...settings, language })} onChoose={choose} onClose={closePanel} />
          </Panel>
        )}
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
          <Panel title={t.myButtons} onClose={closePanel}>
            <MyButtons polite={polite} onNew={startNewButton} onChange={(button) => setOpened({ window: 'button', button, isNew: false })} />
          </Panel>
        )}
        {panel === 'settings' && (
          <Panel title={t.more} onClose={closePanel}>
            <SettingsPanel settings={settings} voiceName={voiceName} onChange={setSettings} onGuide={startGuide} />
          </Panel>
        )}
        <nav className="bottom" aria-label={t.fixedButtons}>
          {fixed('home-no', 'no')}
          {fixed('home-yes', 'yes')}
          {fixed('home-enough', 'help')}
          {fixed('home-help', 'help')}
          <button type="button" className="fixed urgent" aria-expanded={panel === 'urgent'} onClick={() => togglePanel('urgent')}>{t.urgent}</button>
          <button type="button" className="fixed more" aria-expanded={panel === 'menu'} onClick={openMenu}>{t.settings}</button>
        </nav>
        <Wheel verb={verb} polite={polite} off={panel === 'keyboard' || (!!guideStep && !guideStep.keys?.includes(' '))} onChange={changeVerb} />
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
    </LanguageContext>
  )
}
