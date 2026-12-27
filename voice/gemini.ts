// The only file that talks to Google. It runs on your computer, never in the app.
import { readWav, type Sound } from './sound.ts'

const server = process.env.VOICE_TEST_SERVER ?? 'https://generativelanguage.googleapis.com'

/** The free plan has nothing left for today. */
export class DailyLimit extends Error {}
/** Too many requests in one minute. */
export class SlowDown extends Error {
  waitSeconds: number
  constructor(waitSeconds: number) {
    super('Too many requests in one minute.')
    this.waitSeconds = waitSeconds
  }
}

export function readKey(): string {
  try {
    process.loadEnvFile('.env')
  } catch {
    // No .env file: the key may already be in the environment.
  }
  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key) {
    throw new Error(
      'No Gemini key found. Make a file called .env next to package.json with this one line:\n\n' +
        '  GEMINI_API_KEY=your key\n\nGit ignores that file. Never put the key anywhere else.',
    )
  }
  return key
}

async function ask(path: string, key: string, body?: unknown): Promise<any> {
  const response = await fetch(`${server}/v1beta/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(5 * 60_000),
  }).catch(() => {
    throw new Error("I couldn't reach Google. Check the internet connection and run the same command again.")
  })
  const text = await response.text()
  if (response.ok) return JSON.parse(text)

  if (response.status === 429) {
    if (/per[ _]?day|daily/i.test(text)) throw new DailyLimit()
    const wait = Number(/"retryDelay":\s*"([\d.]+)s"/.exec(text)?.[1] ?? /retry in ([\d.]+)s/i.exec(text)?.[1])
    throw new SlowDown(wait || 60)
  }
  let reason = text.slice(0, 500)
  try {
    reason = JSON.parse(text).error?.message ?? reason
  } catch {
    // Not JSON, so show it as it is.
  }
  const hint = response.status === 401 || response.status === 403 ? ' Check the key in your .env file.' : ''
  throw new Error(`Google answered ${response.status}: ${reason.replaceAll(key, '…')}${hint}`)
}

/** Every line is its own sentence, with a long pause after it to cut at. */
export const transcript = (lines: string[]) =>
  lines.map((line) => (/[؟!.]$/.test(line) ? line : `${line}.`)).join(' <long pause>\n')

/** Says all the lines in one recording. */
export async function sayLines(
  lines: string[],
  options: { key: string; voice: string; model: string; style: string },
): Promise<Sound> {
  const answer = await ask('interactions', options.key, {
    model: options.model,
    input: [
      {
        type: 'user_input',
        content: [
          {
            type: 'text',
            text: transcript(lines),
            annotations: [{ type: 'speech_metadata', style: options.style }],
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: options.voice }] },
  })
  const parts: any[] = (answer.steps ?? [])
    .filter((step: any) => step.type === 'model_output')
    .flatMap((step: any) => step.content ?? [])
  const sound = parts.findLast((part) => part.type === 'audio')?.data ?? answer.output_audio?.data
  if (!sound) throw new Error('Google answered without any sound. Try again in a minute.')
  return readWav(Buffer.from(sound, 'base64'))
}

export interface VoiceInfo {
  id: string
  display_name?: string
  gender?: string
  pitch?: string
  accent?: string
  description?: string
}

/** Voices that Google lists as made for Farsi. */
export async function farsiVoices(key: string): Promise<VoiceInfo[]> {
  const query = new URLSearchParams([
    ['language_code', 'fa-IR'],
    ['language_code', 'fa'],
    ['page_size', '200'],
  ])
  return (await ask(`voices?${query}`, key)).voices ?? []
}
