import { useEffect, useEffectEvent, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore, type MouseEvent as Press } from 'react'
import { flushSync } from 'react-dom'
import { AboutPanel } from './components/AboutPanel'
import { AddDialog, blankButton } from './components/AddDialog'
import { BackupPanel } from './components/BackupPanel'
import { ButtonDialog } from './components/ButtonDialog'
import { backInFeel, Feelings, startOfFeel } from './components/Feelings'
import { GuideBar } from './components/GuideBar'
import { GuideEnd } from './components/GuideEnd'
import { HoldMenu, type Held } from './components/HoldMenu'
import { HistoryPanel } from './components/HistoryPanel'
import { Icon } from './components/Icon'
import { Keyboard } from './components/Keyboard'
import { eraseLast } from './components/Keys'
import { Languages } from './components/Languages'
import { Menu, type MenuChoice } from './components/Menu'
import { MessageBar } from './components/MessageBar'
import { SunMoon } from './components/Moon'
import { NameDialog } from './components/NameDialog'
import { OfflinePanel } from './components/OfflinePanel'
import { MyCards, Panel, VerbForms } from './components/Panels'
import { SettingsPanel } from './components/SettingsPanel'
import { Social } from './components/Social'
import { StepBand, Steps, topOf, type Place } from './components/Steps'
import { Tabs, type Tab } from './components/Tabs'
import { Urgent } from './components/Urgent'
import { Welcome } from './components/Welcome'
import { Wheel } from './components/Wheel'
import { findItem, type Item } from './data/board'
import { staysAfter, type Step } from './data/categories'
import { unsure } from './data/feelings'
import { attention } from './lib/clips'
import { lastVerbIndex, newToken, textToken, typed, type Token, type VerbToken } from './lib/grammar'
import { alwaysOpen, guideSteps, hasKeys, isFirstVisit, setWelcomed, writes, type Guide } from './lib/guide'
import { notHeard, remember, rememberFeeling, saidText, useHistory } from './lib/history'
import { emptyMessage, leaving, messageReducer, typedText, type MessageAction, type MessageState } from './lib/message'
import { nameButton, nameSentence, showItem, spokenText, usePersonal, type PersonalButton } from './lib/personal'
import { chime, prepare } from './lib/player'
import { popWords, wordsIn } from './lib/pop'
import {
  findFarsiVoice, isLongWait, onVoicesChanged, onWait, prepareMessage, prepareToken, speakAttention, speakFeeling, speakMessage, stopSpeaking,
  stopWaiting, type Problem,
} from './lib/speech'
import { unreadable, useMana } from './lib/mana'
import { loadMessage, loadSettings, saveMessage, saveSettings, usableTokens, type Settings } from './lib/storage'
import { moveWithArrows } from './lib/arrows'
import { hasOtherForms } from './lib/otherForms'
import { LanguageContext, showLanguage, texts, type Texts } from './lib/texts'
import { showTheme } from './lib/theme'
import { isLifted } from './lib/useAboveKeyboard'
import { calmTime, hasTouch, holdTimes, useHold } from './lib/useHold'
import { useIsPhone } from './lib/useIsPhone'
import { useFeel, useMotionAccess } from './lib/useMotion'

function noticeFor(problem: Problem, t: Texts): string {
  if (problem.kind === 'no-voice') return t.noVoice
  if (problem.kind === 'offline') return t.offlineVoice
  return problem.kind === 'missing' ? t.missingVoice(problem.word) : t.failedVoice
}

/** What takes the place of the steps for a moment. */
type OpenPanel = 'history' | 'forms' | 'menu' | 'keyboard' | 'cards' | 'offline' | 'backup' | 'settings' | 'about'
const settingsPages: (OpenPanel | undefined)[] = ['menu', 'cards', 'offline', 'backup', 'settings', 'about']
/** The window that is open over everything. */
type OpenWindow = { window: 'name' } | { window: 'add'; section?: string } | { window: 'button'; button: PersonalButton; isNew: boolean; section?: string }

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
  /** The history opens from the board and from the settings, and goes back to where it was opened. */
  /** «حس من» is open, instead of the board. What was answered there stays until it starts again or the app closes. */
  const [feeling, setFeeling] = useState(false)
  const [feel, setFeel] = useState(startOfFeel)
  /** What the app's own keyboard took the place of. */
  const [beforeKeys, setBeforeKeys] = useState<OpenPanel>()
  /** The list of «فوری» is open, over the board or over a panel. */
  const [urgent, setUrgent] = useState(false)
  /** The word that a finger rested on or pressed, while the menu of its forms is open. */
  const [held, setHeld] = useState<Held>()
  const [opened, setOpened] = useState<OpenWindow>()
  const [notice, setNotice] = useState<string>()
  /** The last notice about a word that Mana could say. */
  const [forMana, setForMana] = useState<string>()
  /** «دانلود آفلاین» was opened from that notice, so it starts at her part. */
  const [atMana, setAtMana] = useState(false)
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
  /** The last message was shaken away, so it can come back from the keyboard too. */
  const [shaken, setShaken] = useState(false)
  /** What was there before each of the last tilts, newest last. It counts for as long as the message is what that tilt left. */
  const [tilted, setTilted] = useState<{ before: MessageState; place: Place; after: Token[] }[]>([])
  const personal = usePersonal()
  const history = useHistory()
  const inSettings = settingsPages.includes(panel)
  const inFeel = feeling && !inSettings
  const isPhone = useIsPhone()
  /** The text box of the message. While it has the focus, a phone shows its keyboard. */
  const input = useRef<HTMLInputElement>(null)
  const longWait = useSyncExternalStore(onWait, isLongWait)
  const mana = useMana()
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
    // While someone types on, the word before may still be said. Everything else would come too late.
    const typesOn = !reading && action.type === 'type' && action.text.startsWith(typedText(tokens) ?? '')
    if (!typesOn) stopWaiting()
    change(action)
  }

  // ---------- Speaking ----------

  function showProblem(problem: Problem) {
    if (problem.kind !== 'missing' || mana.here !== false || guide || unreadable(problem.word)) return setNotice(noticeFor(problem, t))
    const text = t.noVoiceYet(problem.word)
    setNotice(text)
    setForMana(text)
  }

  function openMana() {
    setNotice(undefined)
    setAtMana(true)
    setPanel('offline')
  }

  /** Speaks when the person asked to be heard, and says so when it can't. */
  async function sayAloud(words: Token[], speech = speakMessage(words), isNew = true) {
    // Kept at once: the page can be closed before the sentence is over.
    const id = keepsHistory && isNew && remember(words, true)
    const problem = await speech
    if (!problem) return
    showProblem(problem)
    if (id) notHeard(id)
  }

  /** For the buttons that always speak. The guide counts them. */
  async function sayAside(words: Token[], speech?: Promise<Problem | undefined>) {
    await sayAloud(words, speech)
    setAside((before) => before + 1)
  }

  async function read(words: Token[], speech?: Promise<Problem | undefined>) {
    const mine = ++readings.current
    setReading(true)
    await sayAloud(words, speech, !speech)
    if (mine !== readings.current) return
    setReading(false)
    setHeard((before) => before + 1)
  }

  function readMessage() {
    if (keepsHistory) change({ type: 'said' })
    void read(tokens)
  }

  // Mana can get ready while the person thinks about what comes next.
  useEffect(() => {
    if (guide || !mana.here) return
    let over = false
    const timer = setTimeout(() => void prepareMessage(tokens, () => over), 700)
    return () => {
      over = true
      clearTimeout(timer)
    }
  }, [tokens, !!guide, mana.here])

  /** Says words as their button is pressed. With no voice at all, it stays quiet until «بگو». */
  async function sayWords(words: Token[]) {
    if (!settings.sayEachWord) return words.forEach(prepareToken)
    const problem = await speakMessage(words)
    if (problem && problem.kind !== 'no-voice') showProblem(problem)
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
    add(name ? nameSentence(name.text, polite) : [newToken(item, tokens, polite)], aloud)
  }

  function moveOn() {
    const next = nextStep[place.step]
    if (settings.nextStep && next && place.category !== staysAfter) setPlace(topOf(next))
  }

  function pressWord(item: Item) {
    addWord(item)
    // The card speaks like the others. Beside it there is a way to find the word.
    if (item === unsure && !guide) setNotice(t.helpToFind)
    moveOn()
  }

  function pressPersonal(button: PersonalButton) {
    if (button.kind === 'word') return pressWord(findItem(button.item)!)
    if (button.kind === 'own') add([textToken(button.id, spokenText(button))])
    else add(usableTokens(button.tokens))
    // A sentence of the person's own is often everything they want to say, so it stays here.
  }

  function changeWord(at: number, token: Token) {
    dispatch({ type: 'change', at, token })
    void sayWords([token])
  }
  const changeVerb = (token: VerbToken) => changeWord(lastVerbIndex(tokens), token)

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
  function deleteLast(action: MessageAction = { type: 'delete-last' }) {
    const step = stepOf(tokens.at(-1), tokens.length === 1)
    dispatch(action)
    if (settings.nextStep && step) setPlace(topOf(step))
    if (panel === 'forms') setPanel(undefined)
  }

  function clear() {
    stopSpeaking()
    dispatch({ type: 'clear' })
    setShaken(false)
    setPlace(topOf('who'))
    if (panel === 'forms') setPanel(undefined)
  }

  // ---------- Shaking and tilting the phone ----------

  const usesMotion = settings.shake || settings.tilt
  const motionChoice = { shake: settings.shake ? settings.shakeStrength : undefined, tilt: settings.tilt ? settings.tiltSize : undefined }
  const motion = useMotionAccess(usesMotion, () => setSettings((now) => ({ ...now, shake: false, tilt: false })))
  // Only while the message is on the screen with nothing over it, so nobody loses what they don't see.
  const canLose = tokens.length > 0 && !page && !guide && !inSettings && !inFeel && !urgent && !held && !opened
  useFeel(usesMotion && canLose, motionChoice, motion.allowed, (felt) => {
    if (felt.kind === 'shake') return felt.weak ? undefined : shakeAway()
    if (felt.result === 'tilt') tiltAway()
  })

  function shakeAway() {
    // The phone's keyboard closes. What was written with it turns into words, which can pop.
    flushSync(() => input.current?.blur())
    const box = document.querySelector<HTMLElement>('.message')
    if (box) popWords(box)
    clear()
    setShaken(true)
    setNotice(undefined)
  }

  /** Deletes the last word like the button does, and remembers it: a hand can tilt without meaning to. */
  function tiltAway() {
    const box = document.querySelector<HTMLElement>('.message')
    // What is being written with the phone's keyboard isn't a box yet, so it can't pop. The keyboard stays.
    const isWriting = document.activeElement === input.current && !!typedText(tokens)
    const words = box && !isWriting ? wordsIn(box, true) : []
    const after = messageReducer(message, { type: 'delete-last' })
    flushSync(() => {
      setTilted([...(canBringWordBack ? tilted : []), { before: message, place, after: after.tokens }])
      deleteLast({ type: 'replace', message: after })
      setNotice(undefined)
    })
    if (box) popWords(box, words)
  }

  const canBringWordBack = tilted.at(-1)?.after === tokens
  function bringWordBack() {
    const { before, place } = tilted.at(-1)!
    // A message that was gone completely is in the history by now.
    change({ type: 'replace', message: { ...before, cleared: message.cleared, kept: tokens.length === 0 || before.kept } })
    setPlace(place)
    setTilted(tilted.slice(0, -1))
  }

  // ---------- Holding or tapping a word ----------

  /** A press opens the forms, and the next one chooses. With only a mouse, the setting isn't there and does nothing. */
  const taps = settings.opensForms === 'tap' && hasTouch()

  /** What a finger opens here: the forms of a word, on its card or in the message. */
  function formsAt(touched: Element, byTap = false): (() => void) | undefined {
    const spot = touched.closest<HTMLElement>('.word[data-id], .box[data-at]')
    const inMessage = spot?.dataset.at !== undefined
    // The guide has a step for it, about the verb in the message. With taps, the step that adds the verb opens them too.
    const inGuide = guideStep?.forms === 'message' ? inMessage : guideStep?.forms === 'card' && !inMessage && !waits(touched)
    const allowed = guide ? inGuide : taps || settings.hold !== 'off'
    if (!spot || !allowed || held || urgent || page) return undefined
    const at = inMessage ? Number(spot.dataset.at) : undefined
    const item = findItem(spot.dataset.id ?? '')
    const isTrial = !!spot.closest('.try')
    const token = at !== undefined ? tokens[at] : item && newToken(item, isTrial ? [] : tokens, polite)
    if (!token || !hasOtherForms(token, polite)) return undefined
    // «منو لمس نکن» may be needed fast, so a tap says it at once. Its form for «شما» opens on hold.
    if (byTap && !inMessage && token.kind !== 'verb') return undefined
    return () => setHeld({ token, at, spot, isTrial })
  }
  // With taps, a finger that is slow to leave opens the same. Some phones send no press after a long touch.
  const calmDown = useHold(holdTimes[taps || settings.hold === 'off' ? 'normal' : settings.hold], (touched) => formsAt(touched))

  function chooseForm(token: Token) {
    setHeld(undefined)
    if (held?.isTrial) return void sayWords([token])
    if (held?.at !== undefined) return changeWord(held.at, token)
    add([token])
    moveOn()
  }

  // ---------- Presses ----------

  /** Where and when the last press was, and what was on the screen then. */
  const lastPress = useRef({ x: 0, y: 0, time: -Infinity, layout: '' })
  /** Goes up when the first word comes and when the last one goes. «بگو» and the delete buttons come and go with them. */
  const emptied = useRef(0)
  useLayoutEffect(() => void emptied.current++, [tokens.length === 0])
  /**
   * A trembling finger may press twice. When the first press has moved something else to that
   * place, as the keyboard does with the message, the second one was not meant for it.
   */
  function isSecondOfOne({ clientX: x, clientY: y, timeStamp: time, target }: Press) {
    const last = lastPress.current
    const layout = `${panel} ${isLifted()} ${emptied.current} ${inFeel} ${feel.trail.length}`
    // A press with a key has no place. «نه» and the others are never held back.
    const isSame = (x > 0 || y > 0) && layout !== last.layout && time - last.time < calmTime && Math.hypot(x - last.x, y - last.y) < 40
    if (isSame && !(target as Element).closest('.quick')) {
      last.time = time
      return true
    }
    lastPress.current = { x, y, time, layout }
    return false
  }

  // ---------- Panels and windows ----------

  const closePanel = () => setPanel(undefined)
  const openMenu = () => setPanel('menu')
  /** Closing it leads back to where the person was. */
  function toggleKeyboard() {
    if (panel === 'keyboard') return setPanel(beforeKeys)
    // The forms were about a verb that may be gone by then.
    setBeforeKeys(panel === 'forms' ? undefined : panel)
    setPanel('keyboard')
  }
  const writeName = () => setOpened({ window: 'name' })
  const setLanguage = (language: Settings['language']) => setSettings({ ...settings, language })
  const toggleDark = () => setSettings({ ...settings, dark: !settings.dark })
  const newButton = (section?: string) => setOpened({ window: 'button', button: blankButton(section), isNew: true, section })
  /** A new card. In «جمله‌ها» it is a sentence, so its section is known already. */
  const startNewButton = (section?: string) => (tokens.length > 0 ? setOpened({ window: 'add', section }) : newButton(section))

  /** A press on the part that is open leads to where it starts. */
  function openTab(tab: Tab) {
    setUrgent(false)
    // In the guide, each of them can only be pressed in its own step.
    if (guide) return nextInGuide()
    if (tab === 'settings') return openMenu()
    if (tab === 'feel' && inFeel) setFeel(startOfFeel)
    setFeeling(tab === 'feel')
    closePanel()
  }

  function feelingToMessage(tokens: Token[]) {
    dispatch({ type: 'add', tokens })
    setFeeling(false)
  }

  function choose(choice: MenuChoice) {
    if (choice === 'guide') return startGuide()
    setAtMana(false)
    setPanel(choice)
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
    setFeeling(false)
    closePanel()
    setUrgent(false)
    setGuide({ steps, at, start, own })
  }

  function startGuide() {
    const steps = guideSteps(hasKeys(), taps)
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
    if (guideStep && !guideStep.keys?.includes(event.key) && !((panel || urgent || held) && event.key === 'Escape')) return
    if (held && ['Escape', 'Backspace', 'Delete'].includes(event.key)) {
      // The menu is about a word of this message, so nothing changes under it.
      if (!event.repeat) setHeld(undefined)
    } else if (event.key === 'Escape') {
      // Held down, it would close the settings and then clear the message too.
      if (event.repeat) return
      if (urgent) {
        // The focus would be lost together with the list.
        if (document.activeElement?.closest('.urgent-list')) document.querySelector<HTMLElement>('.fixed.urgent')?.focus()
        setUrgent(false)
      } else if (panel === 'keyboard') toggleKeyboard()
      else if (panel) closePanel()
      else if (inFeel) setFeel(backInFeel)
      else if (tokens.length > 0) clear()
      else return
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      // The message isn't on the screen there.
      if (inSettings || inFeel) return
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

  // On a wide screen there is room beside the board. A press there closes what is open over it too.
  useEffect(() => {
    if (!urgent && !held) return
    const close = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || event.target.closest('.app')) return
      setUrgent(false)
      setHeld(undefined)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [urgent, held])

  /** On the board and everything that opens from it, and always speaks. */
  const fixed = (id: string, color: 'no' | 'yes' | 'enough' | 'help') => {
    const item = findItem(id)!
    return <button type="button" className={`fixed ${color}`} lang="fa" onClick={() => addWord(item, true)}>{showItem(item, polite).label}</button>
  }

  /** Always in the same place, right over the steps. */
  const always = (
    <nav className="always" aria-label={t.fixedButtons}>
        <div className="quick">
          {fixed('home-no', 'no')}
          {fixed('home-yes', 'yes')}
          {fixed('home-enough', 'enough')}
          {fixed('home-help', 'help')}
          <Urgent
            open={urgent}
            settings={settings}
            onOpen={setUrgent}
            onWord={(item) => addWord(item, true)}
            onAttention={() => {
              chime()
              void sayAside([textToken(typed, attention.text)], speakAttention())
            }}
          />
        </div>
      {guideStep?.toAlways && !urgent && <span className="always-arrow"><Icon name="down" /></span>}
    </nav>
  )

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
          onLanguage={setLanguage}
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
        data-urgent={urgent ? '' : undefined}
        data-held={held && ''}
        data-settings={inSettings ? '' : undefined}
        data-feel={inFeel ? '' : undefined}
        data-keyboard={panel === 'keyboard' ? '' : undefined}
        onClickCapture={(event) => {
          const target = event.target as Element
          if (isSecondOfOne(event)) {
            event.preventDefault()
            event.stopPropagation()
            return
          }
          const openForms = taps ? formsAt(target, true) : undefined
          if (openForms) {
            // The word itself waits for the next press. A trembling finger's second one does nothing.
            event.preventDefault()
            event.stopPropagation()
            calmDown()
            setNotice(undefined)
            return openForms()
          }
          // A press outside the list of «فوری» closes it. On the board it does no more than that.
          const outside = urgent && !target.closest('.urgent-spot')
          if (outside) setUrgent(false)
          // The same for the forms of a held word. Only the row that is always there still does its own work: it may be needed right now.
          const besideForms = held && !target.closest('.hold-menu')
          if (besideForms) setHeld(undefined)
          if (waits(target) || (outside && target.closest('main, .band')) || (besideForms && !target.closest('.always'))) {
            event.preventDefault()
            event.stopPropagation()
          }
          // Any press closes the last notice, so nothing disappears on a timer. The button in it closes it by itself.
          if (!target.closest('.notice')) setNotice(undefined)
        }}
        // A press outside the message closes the phone's keyboard, which an iPhone doesn't do by itself.
        // It comes after the button's own work, so a word is still added with one press.
        onClick={(event) => {
          const target = event.target as Element
          if (!target.closest('.message')) input.current?.blur()
          // An iPhone asks once in every visit. Never over «کمک» or «بگو», which may be needed right now.
          if (usesMotion && !guide && !target.closest('.always, .speak')) void motion.ask()
        }}
      >
        {guide && <GuideBar guide={guide} onBack={backInGuide} onNext={nextInGuide} onSkip={leaveGuide} />}
        {inSettings && <SunMoon dark={settings.dark} onDark={toggleDark} />}
        {inFeel && (
          <Feelings
            feel={feel}
            words={{ settings, isPhone, personal, onWord: pressWord, onPersonal: pressPersonal, onNew: startNewButton, onName: writeName }}
            reading={reading}
            notice={notice ?? (longWait ? t.manaWaiting : undefined)}
            way={notice && notice === forMana ? { name: t.letMana, go: openMana } : undefined}
            onFeel={setFeel}
            onWord={(tokens) => void sayWords(tokens)}
            onSpeak={(tokens) => void read(tokens)}
            onSayFeeling={(tokens) => void read(tokens, speakFeeling(tokens))}
            onFound={(tokens, kept) => (keepsHistory ? rememberFeeling(tokens, kept) : undefined)}
            onStop={stopSpeaking}
            onUse={feelingToMessage}
          />
        )}
        {!panel && !inFeel && (
          <Steps
            key={backs}
            words={{ settings, isPhone, personal, onWord: pressWord, onPersonal: pressPersonal, onNew: startNewButton, onName: writeName, arrow: guideStep?.arrow }}
            place={place}
            onPlace={setPlace}
          />
        )}
        {panel === 'forms' && verb && (
          <Panel title={t.verbForms}>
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
          <Panel title={t.keyboard} onClose={toggleKeyboard}>
            <Keyboard text={typedText(tokens) ?? ''} letters={settings.letters} isPhone={isPhone} onType={type} />
          </Panel>
        )}
        {panel === 'menu' && (
          <Panel title={t.settings} note={isPhone && !hasKeys() ? t.phoneSilent : t.deviceSilent} beside={<Languages onLanguage={setLanguage} />} tools={<Social />}>
            <Menu onChoose={choose} />
          </Panel>
        )}
        {panel === 'history' && (
          <HistoryPanel
            on={settings.history}
            onSay={(said) => void read(said.tokens)}
            onUse={(said) => {
              dispatch({ type: 'add', tokens: said.tokens, kept: true })
              closePanel()
            }}
            onForgotten={(said) => {
              dispatch({ type: 'forget', text: said && saidText(said.tokens) })
              setTilted([])
            }}
          />
        )}
        {panel === 'cards' && (
          <Panel title={t.myCards} onBack={openMenu}>
            <MyCards polite={polite} onNew={() => startNewButton()} onName={writeName} onChange={(button) => setOpened({ window: 'button', button, isNew: false })} />
          </Panel>
        )}
        {panel === 'offline' && (
          <Panel title={t.offline} onBack={openMenu}>
            <OfflinePanel atMana={atMana} />
          </Panel>
        )}
        {panel === 'backup' && (
          <Panel title={t.backup} onBack={openMenu}>
            <BackupPanel onSettings={(saved) => setSettings((now) => ({ ...now, ...saved }))} />
          </Panel>
        )}
        {panel === 'settings' && (
          <Panel title={t.more} note={notice} onBack={openMenu}>
            <SettingsPanel settings={settings} isPhone={isPhone} onChange={setSettings} onTry={(item) => void sayWords([newToken(item, [], polite)])} onMotionOn={() => void motion.ask()} motion={motion} motionChoice={motionChoice} />
          </Panel>
        )}
        {panel === 'about' && (
          <Panel title={t.about} onBack={openMenu}>
            <AboutPanel voiceName={voiceName} />
          </Panel>
        )}
        {!inSettings && !inFeel && (
          <MessageBar
            tokens={tokens}
            verb={verb}
            polite={polite}
            atHome={!panel && !guide}
            canRestore={message.cleared.length > 0 && !guide && (!panel || (panel === 'keyboard' && shaken))}
            canRestoreWord={canBringWordBack}
            hasHistory={history.length > 0}
            reading={reading}
            ownKeyboard={panel === 'keyboard'}
            choosingForm={panel === 'forms'}
            inHistory={panel === 'history'}
            notice={notice ?? (longWait ? t.manaWaiting : undefined)}
            way={notice && notice === forMana ? { name: t.letMana, go: openMana } : notice === t.helpToFind ? { name: t.findIt, go: () => { setNotice(undefined); setFeel(startOfFeel); setFeeling(true); closePanel() } } : undefined}
            locked={!!guideStep && guideStep.target !== writes}
            input={input}
            onWrite={() => {
              // One keyboard at a time.
              if (panel === 'keyboard') closePanel()
              // Phones only let a tap start sound, and typed words are said without one.
              prepare([])
            }}
            onKeyboard={toggleKeyboard}
            onType={type}
            onSpeak={readMessage}
            onStop={stopSpeaking}
            onChangeVerb={changeVerb}
            onForms={() => setPanel(panel === 'forms' ? undefined : 'forms')}
            onDelete={() => deleteLast()}
            onClear={clear}
            onRestore={() => dispatch({ type: 'restore' })}
            onRestoreWord={bringWordBack}
            onHistory={() => setPanel(panel === 'history' ? undefined : 'history')}
          />
        )}
        {!inSettings && !inFeel && always}
        {!inSettings && !inFeel && panel !== 'keyboard' && (
          <StepBand
            place={place}
            showEnglish={settings.showEnglish}
            onPlace={(next) => {
              setPlace(next)
              closePanel()
            }}
          />
        )}
        {panel !== 'keyboard' && <Tabs now={inSettings ? 'settings' : inFeel ? 'feel' : 'talk'} onTab={openTab} />}
        {held && <HoldMenu held={held} polite={polite} onChoose={chooseForm} onClose={() => setHeld(undefined)} />}
        <Wheel verb={verb} polite={polite} off={urgent || !!held || inSettings || inFeel || panel === 'keyboard' || (!!guideStep && !guideStep.keys?.includes(' '))} onChange={changeVerb} />
        {opened?.window === 'name' && <NameDialog letters={settings.letters} onClose={() => setOpened(undefined)} />}
        {opened?.window === 'add' && <AddDialog tokens={tokens} section={opened.section} onNew={() => newButton(opened.section)} onClose={() => setOpened(undefined)} />}
        {opened?.window === 'button' && (
          <ButtonDialog
            key={opened.button.id}
            button={opened.button}
            isNew={opened.isNew}
            section={opened.section}
            letters={settings.letters}
            onClose={() => setOpened(undefined)}
          />
        )}
      </div>
    </LanguageContext>
  )
}
