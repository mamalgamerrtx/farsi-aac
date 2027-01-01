// The guide for new people. It runs on the real board: one short sentence says what to
// press, that button has a ring, and the others wait. Everything in it is practice, so
// nothing is saved, and the person's own message is back when it ends.
import type { Place } from '../components/Steps'
import { findItem } from '../data/board'
import { newToken, verbText, type Token, type VerbToken } from './grammar'
import type { MessageState } from './message'
import { read, write } from './storage'
import type { Texts } from './texts'

/** What the practice sentence looks like at a moment. */
interface Moment {
  tokens: Token[]
  place: Place
  /** How many times «بگو» has finished. */
  heard: number
  /** How many times a button that always speaks, like «آره», has finished. */
  aside: number
}

export interface GuideStep {
  text: keyof Texts['guideSteps']
  /** The message and the place that the step starts with. */
  tokens: Token[]
  place: Place
  /** What the step is about, as a CSS selector. It has a ring. */
  target?: string
  /** What can be pressed too, without a ring. */
  also?: string
  /** An arrow over the words, until the person has scrolled that way. */
  arrow?: 'down' | 'up'
  /** An arrow that points at the row that is always there, because a ring there is easy to miss. */
  toAlways?: boolean
  /** Where the forms of a word can open: from the card that the step is about, or from the message. In other steps nowhere. */
  forms?: 'card' | 'message'
  /** The keys that do the same on a computer. They are drawn beside the text. */
  caps?: string[]
  /** What those keys are called in keyboard events. In other steps they do nothing. */
  keys?: string[]
  /** The person did it, so the next step comes by itself. */
  done: (now: Moment, start: Moment) => boolean
  /** Waits this long first, so that the person sees what they did. Doing more starts it over. */
  pause?: number
}

export interface Guide {
  steps: GuideStep[]
  at: number
  start: Moment
  /** The person's own message, which comes back after the guide. */
  own: MessageState
}

const at = (step: Place['step'], category?: string): Place => ({ step, category, page: 1 })
const sentence = ['home-i', 'food-water', 'home-verb-want'].reduce<Token[]>(
  (tokens, id) => [...tokens, newToken(findItem(id)!, tokens, false)], [])
const length = (wanted: number) => ({ tokens }: Moment) => tokens.length === wanted
const verbOf = ({ tokens }: Moment) => verbText(tokens.at(-1) as VerbToken)

/**
 * «من آب می‌خوام», one press at a time, then what is always there. A computer has a few more steps, for its keys.
 * `taps` when a press on a verb opens its forms. Then the guide shows that, because the board does it too.
 */
export function guideSteps(hasKeys: boolean, taps = false): GuideStep[] {
  const [none, one, two] = [0, 1, 2].map((words) => sentence.slice(0, words)) as [Token[], Token[], Token[]]
  return [
    { text: 'who', tokens: none, place: at('who'), target: '[data-id="home-i"]', done: length(1) },
    { text: 'open', tokens: one, place: at('what'), target: '[data-id="food"]', done: ({ place }) => place.category === 'food' },
    {
      text: hasKeys ? 'scrollWithMouse' : 'scroll',
      tokens: one,
      place: at('what', 'food'),
      also: '.numbers button',
      arrow: 'down',
      done: (now, start) => now.place.page > start.place.page,
    },
    { text: 'what', tokens: one, place: at('what', 'food'), target: '[data-id="food-water"]', also: '.numbers button', arrow: 'up', done: length(2) },
    { text: taps ? 'doWithTap' : 'do', tokens: two, place: at('do'), target: '[data-id="home-verb-want"]', done: length(3), ...(taps && { forms: 'card' }) },
    { text: 'speak', tokens: sentence, place: at('do'), target: '.speak', done: (now, start) => now.heard > start.heard },
    {
      text: hasKeys ? 'changeWithKeys' : taps ? 'changeWithTap' : 'change',
      tokens: sentence,
      place: at('do'),
      target: '.changes',
      done: (now, start) => now.tokens.length === 3 && verbOf(now) !== verbOf(start),
      ...(hasKeys ? { caps: ['Space'], keys: [' '] } : { forms: 'message' }),
    },
    {
      text: hasKeys ? 'deleteWithKeys' : 'delete',
      tokens: sentence,
      place: at('do'),
      target: '.delete-last',
      done: length(2),
      ...(hasKeys && { caps: ['Backspace', 'Delete'], keys: ['Backspace', 'Delete'] }),
    },
    ...(hasKeys
      ? [
          { text: 'clearWithKeys', tokens: two, place: at('do'), target: '.clear', caps: ['Esc'], keys: ['Escape'], done: length(0) },
          { text: 'arrows', tokens: none, place: at('who'), also: '.first .word', caps: ['← ↑ ↓ →', 'Enter'], done: length(1) },
        ] satisfies GuideStep[]
      : []),
    { text: 'always', tokens: none, place: at('who'), target: speaksAlways, toAlways: true, done: (now, start) => now.aside > start.aside },
    { text: hasKeys ? 'writeWithKeys' : 'write', tokens: none, place: at('who'), target: writes, keys: ['Backspace', 'Delete', 'Escape'], done: ({ tokens }) => tokens.length > 0, pause: 1000 },
    // Pressing «حس من» only goes on, and pressing «تنظیمات» ends the guide. See App.tsx.
    { text: 'feel', tokens: none, place: at('who'), target: '.open-feel', done: () => false },
    { text: 'settings', tokens: none, place: at('who'), target: '.open-settings', done: () => false },
  ]
}
const speaksAlways = '.quick .fixed'
export const writes = '.message'

/**
 * What can be pressed in every step: the guide itself, and everything that a person may need to say right now.
 */
export const alwaysOpen = `.guide, .panel, .urgent-list, .hold-menu, ${speaksAlways}`

/** A computer with a mouse or trackpad has keys. A phone or a tablet doesn't, also when it is wide. */
export const hasKeys = () => window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false

const welcomedKey = 'farsi-aac:welcomed'
/** Until the person has chosen once on this device, or finished or left the guide. */
export const isFirstVisit = () => read(welcomedKey) !== true
export const setWelcomed = () => void write(welcomedKey, true)

/** «دنیای اوتیسم», the YouTube channel of the person who makes this app. The guide ends with it. */
export const channel = { name: '@DonyayeOtism', address: 'https://www.youtube.com/@donyayeotism' }
