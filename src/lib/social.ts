import { channel } from './guide'
import type { IconName } from '../components/Icon'

/** How to reach the person who makes this app. «درباره» shows both. */
export const contact = { email: 'mahyar.ashk@yahoo.com', telegram: '@mahyarashk' }

/** «دنیای اوتیسم» has the same name everywhere. `name` is its key in the texts. */
export const social = [
  { name: 'youtube', icon: 'video', address: channel.address },
  { name: 'instagram', icon: 'camera', address: 'https://www.instagram.com/donyayeotism/' },
  { name: 'tiktok', icon: 'note', address: 'https://www.tiktok.com/@donyayeotism' },
  { name: 'telegram', icon: 'plane', address: 'https://t.me/donyayeotism' },
] as const satisfies { name: string; icon: IconName; address: string }[]
