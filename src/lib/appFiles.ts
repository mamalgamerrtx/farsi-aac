// Keeps the app itself on the device, through the service worker in sw.ts, and decides
// when a new version takes over: at the start, or when the person asks for it. Never
// in between, because a page that reloads by itself could cut off a sentence.
import { useSyncExternalStore } from 'react'

interface AppFiles {
  /** no: this browser can't do it. saving: the first time, or after the browser cleared its data. */
  offline: 'no' | 'saving' | 'ready'
  /** Where the update button is. ready: a newer version is on the device and waits for the next start. */
  update?: 'checking' | 'downloading' | 'ready' | 'opening' | 'newest' | 'no-internet' | 'failed' | 'always-newest'
}

let files: AppFiles = { offline: 'saving' }
const listeners = new Set<() => void>()
function set(change: Partial<AppFiles>) {
  files = { ...files, ...change }
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useAppFiles = () => useSyncExternalStore(subscribe, () => files)

const worker = () => (typeof navigator === 'undefined' ? undefined : navigator.serviceWorker)
const wait = (milliseconds: number) => new Promise<void>((done) => setTimeout(done, milliseconds))

/** When the screen in index.html appears, in milliseconds after the start. Its style has the same number. */
const screenAppears = 600

/** After the reload the screen is there from the first moment, so it doesn't go away and come back. */
function carryOver() {
  try {
    sessionStorage.setItem('farsi-aac:updating', 'true')
  } catch {
    // Then it waits a moment again.
  }
}

/** Lets the waiting version take over, and opens it. Comes back only if that takes too long. */
const open = (waiting: ServiceWorker, atMost: number) =>
  new Promise<void>((tooLong) => {
    const timer = setTimeout(() => {
      worker()!.removeEventListener('controllerchange', reload)
      tooLong()
    }, atMost)
    function reload() {
      // From here on nothing may be drawn, or the old board would show for a moment and go away under a finger.
      clearTimeout(timer)
      if (performance.now() >= screenAppears) carryOver()
      location.reload()
    }
    worker()!.addEventListener('controllerchange', reload, { once: true })
    waiting.postMessage('take over')
  })

/** What it finds is for this moment only. A version that is waiting still is, the next time someone looks. */
export function forgetAnswer() {
  if (files.update === 'newest' || files.update === 'no-internet' || files.update === 'failed') set({ update: undefined })
}

/** Resolves when the version is on the device, and throws when it doesn't get there. */
const downloaded = (next: ServiceWorker) =>
  new Promise<void>((done, fail) => {
    const look = () => {
      if (next.state === 'installed') done()
      else if (next.state === 'redundant') fail(new Error('The download broke off.'))
    }
    next.addEventListener('statechange', look)
    look()
  })

/** Asks the server for a newer version and gets it. True when there is one to open. */
export async function findNewVersion(): Promise<boolean> {
  if (files.update === 'checking' || files.update === 'downloading' || files.update === 'opening') return false
  const registration = await worker()?.getRegistration().catch(() => undefined)
  // Without a service worker, or before it has saved anything, the page comes from the server.
  if (!registration?.active) {
    set({ update: 'always-newest' })
    return false
  }
  set({ update: 'checking' })
  // It may fail, and there can still be one from before.
  const reached = await Promise.race([registration.update().then(() => true, () => false), wait(20_000).then(() => false)])
  if (registration.installing) {
    set({ update: 'downloading' })
    // An older one that waits is as good as this one if the download breaks off.
    const arrived = await downloaded(registration.installing).then(() => true, () => false)
    if (!arrived && !registration.waiting) {
      set({ update: 'failed' })
      return false
    }
  }
  if (registration.waiting) {
    set({ update: 'ready' })
    return true
  }
  set({ update: reached ? 'newest' : 'no-internet' })
  return false
}

export async function openNewVersion() {
  set({ update: 'opening' })
  const waiting = (await worker()?.getRegistration().catch(() => undefined))?.waiting
  if (waiting) await open(waiting, 10_000)
  // Still here, so it didn't open.
  set({ update: 'failed' })
}

/** Before anything is drawn. If it takes too long, the version from last time opens. */
export async function newestFirst() {
  try {
    const waiting = (await Promise.race([worker()?.getRegistration(), wait(500)]))?.waiting
    if (waiting && worker()!.controller) {
      // The screen in index.html says that it is an update, if this takes long enough to see it.
      document.documentElement.setAttribute('data-updating', '')
      await open(waiting, 2000)
    }
  } catch {
    // Then it stays as it is.
  }
}

const hour = 60 * 60 * 1000

/** Call it once, after the first drawing. `onNewVersion` runs when one has arrived. */
export async function keepAppFiles(onNewVersion: () => void) {
  if (!import.meta.env.PROD || !worker()) return set({ offline: 'no' })
  try {
    const registration = await worker()!.register('./sw.js')
    void worker()!.ready.then(() => set({ offline: 'ready' }))
    const arrived = () => {
      // Without a controller this is the first version, not a newer one.
      if (!registration.waiting || !worker()!.controller) return
      // The button may be on its way with it already.
      if (files.update !== 'opening') set({ update: 'ready' })
      onNewVersion()
    }
    const follow = (installing: ServiceWorker | null) => installing?.addEventListener('statechange', arrived)
    arrived()
    follow(registration.installing)
    registration.addEventListener('updatefound', () => follow(registration.installing))
    // An app on the Home Screen can stay open for weeks, and then the browser never looks by itself.
    let looked = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - looked < hour) return
      looked = Date.now()
      void registration.update().catch(() => undefined)
    })
  } catch {
    set({ offline: 'no' })
  }
}
