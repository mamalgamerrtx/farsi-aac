// What the person said and wrote, so that it can be found and said again. A message
// goes in when «بگو» says it, when a button that always speaks says it, or when it
// leaves the screen. It is private speech: it stays on this device, and it can be
// turned off and deleted.
import { useSyncExternalStore } from 'react'
import { messageText, tokenLabel, type Token } from './grammar'
import { read, usableTokens, write } from './storage'
import { texts, type Language } from './texts'

export interface Said {
  id: string
  /** When, in milliseconds since 1970. */
  at: number
  /** The words themselves rather than only their text, so the verb can still be changed. */
  tokens: Token[]
  /** Said as a whole. Otherwise it was only written, or said word by word. */
  aloud: boolean
}

/**
 * localStorage holds about 5 MB for everything, the person's own buttons included.
 * This many messages take well under half of it.
 */
export const mostToKeep = 2000
/** Saying the same thing again right away is one message, not five. */
const sameMoment = 2 * 60 * 1000

export interface Past {
  /** Newest first. */
  get: () => Said[]
  use: () => Said[]
  /** Reads what is saved again. Another tab may have changed it. */
  reload: () => void
  /** Keeps a message, and returns its id. */
  remember: (tokens: Token[], aloud: boolean, at?: number) => string
  /** Changes one of them. */
  correct: (id: string, changed: Partial<Said>) => boolean
  forget: (id: string) => boolean
  forgetAll: () => boolean
  /** Adds some from a backup. All of them, or false and none. */
  addAll: (more: Said[]) => boolean
  /** Exactly these, for going back to what was there. */
  put: (said: Said[]) => boolean
}

/** Those of the messages that aren't here yet, as many as there is room for. Nothing that is here has to go. */
export function newToHistory(own: Said[], more: Said[]): Said[] {
  const known = new Set(own.map(({ id }) => id))
  const added = more.filter(({ id }) => !known.has(id) && known.add(id))
  return added.toSorted((a, b) => b.at - a.at).slice(0, Math.max(0, mostToKeep - own.length))
}

export const saidText = (tokens: Token[]) => messageText(tokens, tokenLabel)

function makePast(key: string): Past {
  function load(): Said[] {
    const saved = read(key)
    if (!Array.isArray(saved)) return []
    return saved
      .filter((each: Partial<Said> | null): each is Said => typeof each?.id === 'string' && Number.isFinite(each.at))
      .map((each) => ({ ...each, tokens: usableTokens(each.tokens) }))
      .filter((each) => each.tokens.length > 0)
  }

  let current: Said[] | undefined
  const listeners = new Set<() => void>()
  const get = () => (current ??= load())
  function show(next: Said[] | undefined) {
    current = next
    for (const listener of listeners) listener()
  }
  const reload = () => show(undefined)

  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) reload()
  }
  function subscribe(listener: () => void) {
    if (listeners.size === 0) window.addEventListener('storage', onStorage)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) window.removeEventListener('storage', onStorage)
    }
  }

  function put(next: Said[]): boolean {
    if (!write(key, next)) return false
    show(next)
    return true
  }
  /** Always starts from what is saved, so two open tabs can't undo each other. False if it can't be saved. */
  function change(edit: (history: Said[]) => Said[]): boolean {
    let next = edit(load())
    // With no room left, the oldest make place for the newest.
    while (!put(next)) {
      if (next.length < 2) return false
      next = next.slice(0, Math.floor(next.length / 2))
    }
    return true
  }

  return {
    get,
    use: () => useSyncExternalStore(subscribe, get),
    reload,
    put,
    remember(tokens, aloud, at = Date.now()) {
      let id = `${at.toString(36)}${Math.random().toString(36).slice(2, 7)}`
      change((history) => {
        const [newest, ...older] = history
        if (newest && at - newest.at < sameMoment && saidText(newest.tokens) === saidText(tokens)) {
          id = newest.id
          return [{ ...newest, at, aloud: newest.aloud || aloud }, ...older]
        }
        return [{ id, at, tokens, aloud }, ...history].slice(0, mostToKeep)
      })
      return id
    },
    correct: (id, changed) => change((history) => history.map((each) => (each.id === id ? { ...each, ...changed } : each))),
    forget: (id) => change((history) => history.filter((each) => each.id !== id)),
    forgetAll: () => change(() => []),
    addAll(more) {
      const own = load()
      return put([...own, ...newToHistory(own, more)].toSorted((a, b) => b.at - a.at))
    },
  }
}

/** The messages. */
export const messages = makePast('farsi-aac:history')
export const { get: getHistory, use: useHistory, reload: reloadHistory, remember, forget, forgetAll, addAll: addToHistory } = messages
/** For a message that turned out to have no voice. */
export const notHeard = (id: string) => messages.correct(id, { aloud: false })

/** What was found in «حس من». It is more private than a message, so it has a list of its own and never gets into the other one by itself. */
export const pastFeelings = makePast('farsi-aac:feelings')

/** Someone who goes back right away and changes an answer has found one feeling, not two. */
const sameRound = 10 * 60 * 1000
/** Keeps a feeling at the end of the questions. `kept` is what this round was kept as before. */
export function rememberFeeling(tokens: Token[], kept?: string, at = Date.now()): string {
  const old = pastFeelings.get().find(({ id }) => id === kept)
  if (!old || at - old.at > sameRound) return pastFeelings.remember(tokens, false, at)
  pastFeelings.correct(old.id, { tokens })
  return old.id
}

// ---------- Days ----------

export interface Day {
  name: string
  said: Said[]
}

const dayOf = (time: number) => new Date(time).toDateString()
const dayFormat = { weekday: 'long', day: 'numeric', month: 'long' } as const
const dayName = { fa: new Intl.DateTimeFormat('fa-IR', dayFormat), en: new Intl.DateTimeFormat('en-US', dayFormat) }
const clock = {
  fa: new Intl.DateTimeFormat('fa-IR', { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }),
  en: new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }),
}
export const timeOf = ({ at }: Said, language: Language = 'fa') => clock[language].format(at)

export function byDay(history: Said[], language: Language = 'fa', now = Date.now()): Day[] {
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const names = new Map([[dayOf(now), texts[language].today], [yesterday.toDateString(), texts[language].yesterday]])
  const days: Day[] = []
  let last: string | undefined
  for (const said of history) {
    const day = dayOf(said.at)
    if (day !== last) days.push({ name: names.get(day) ?? dayName[language].format(said.at), said: [] })
    last = day
    days.at(-1)!.said.push(said)
  }
  return days
}
