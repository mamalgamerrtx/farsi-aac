import { afterEach, expect, it, vi } from 'vitest'
import { startRecording } from './recorder'

afterEach(() => vi.unstubAllGlobals())

it('turns the microphone off again when the recording does not start', async () => {
  const stop = vi.fn()
  const session = { type: 'playback' }
  vi.stubGlobal('navigator', { audioSession: session, mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop }] }) } })
  vi.stubGlobal('MediaRecorder', class { start() { throw new Error('No room') } })
  await expect(startRecording()).rejects.toThrow('No room')
  expect(stop).toHaveBeenCalled()
  expect(session.type).toBe('playback')
})
