import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { Recorder, stillFits, type Sound } from './components/Recorder'
import { useState } from 'react'

const { state, sayWithMana, downloadMana, played } = vi.hoisted(() => ({
  state: { here: true, loading: false, got: 0 } as { here: boolean; loading: boolean; got: number; problem?: string },
  sayWithMana: vi.fn(async (text: string) => new Blob([text])),
  downloadMana: vi.fn(async () => true),
  played: vi.fn(async () => undefined),
}))
vi.mock('./lib/mana', async (real) => ({ ...(await real<object>()), useMana: () => state, sayWithMana, downloadMana }))
vi.mock('./lib/player', async (real) => ({ ...(await real<object>()), playSound: played, prepare: () => undefined }))

/** A word that isn't on the board or in the list of names, because Mana only helps where the board has no clip. */
function Form({ start = 'زنبورک' }) {
  const [text, setText] = useState(start)
  const [[sound, made], setSound] = useState<[Sound, string | undefined]>([undefined, undefined])
  const [busy, setBusy] = useState(false)
  return (
    <>
      <input aria-label="text" value={text} onChange={(event) => setText(event.target.value)} />
      <Recorder text={text} sound={sound} made={made} onChange={(next, madeFor) => setSound([next, madeFor])} onBusy={setBusy} />
      <output>{`${stillFits(sound, made, text) ? 'sound' : 'none'} ${busy ? 'busy' : 'free'}`}</output>
    </>
  )
}
const status = () => document.querySelector('output')!.textContent
const button = (name: string | RegExp) => screen.queryByRole('button', { name })

beforeEach(() => {
  state.here = true
  sayWithMana.mockClear()
  downloadMana.mockClear()
  played.mockClear()
})

it('makes a sound, plays it once, and drops it when the text changes', async () => {
  const user = userEvent.setup()
  render(<Form />)
  await user.click(button('با صدای مانا بساز')!)
  await waitFor(() => expect(status()).toBe('sound free'))
  expect(sayWithMana).toHaveBeenCalledWith('زنبورک')
  expect(played).toHaveBeenCalledTimes(1)
  // Another name with the old sound would say the wrong name.
  await user.type(screen.getByLabelText('text'), 'ا')
  expect(status()).toBe('none free')
  expect(button('گوش بده')).toBeNull()
})

it('can’t be saved while the sound is being made', async () => {
  let finish = (_: Blob) => {}
  sayWithMana.mockImplementationOnce(() => new Promise<Blob>((done) => (finish = done)))
  const user = userEvent.setup()
  render(<Form />)
  await user.click(button('با صدای مانا بساز')!)
  expect(status()).toBe('none busy')
  await act(async () => finish(new Blob(['x'])))
  expect(status()).toBe('sound free')
})

it('takes vowel marks for the reading only', async () => {
  const user = userEvent.setup()
  render(<Form start="گل" />)
  // «گل» may have a clip in the app. Then she isn't needed.
  if (!button('با صدای مانا بساز')) return
  await user.click(button('با صدای مانا بساز')!)
  await user.click(button('درست نخوند؟')!)
  const box = screen.getByLabelText<HTMLInputElement>('چطور خونده بشه؟')
  box.setSelectionRange(1, 1)
  await user.click(button(/اِ/)!)
  expect(box.value).toBe('گِل')
  await user.click(button('دوباره با مانا بساز')!)
  expect(sayWithMana).toHaveBeenLastCalledWith('گِل')
  await waitFor(() => expect(status()).toBe('sound free'))
})

it('asks before the big download, and doesn’t show up when the app’s own voice can say it', async () => {
  state.here = false
  const user = userEvent.setup()
  const { unmount } = render(<Form />)
  await user.click(button('با صدای مانا بساز')!)
  expect(downloadMana).not.toHaveBeenCalled()
  await user.click(button('الان نه')!)
  await user.click(button('با صدای مانا بساز')!)
  await user.click(button(/دانلود، حدود/)!)
  await waitFor(() => expect(status()).toBe('sound free'))
  unmount()
  render(<Form start="سلام" />)
  expect(button(/مانا/)).toBeNull()
})
