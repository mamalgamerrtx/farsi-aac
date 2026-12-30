/// <reference lib="webworker" />
// Runs Mana's two models beside the app, so the board never freezes while they work.
// Nothing that is typed leaves the device: everything happens in here.
import { makeScript, type Script } from './reading.ts'

/** What this file uses of ONNX Runtime Web. The library itself is in public/mana/. */
interface Tensor {
  data: Float32Array
  dims: number[]
}
interface Session {
  run(input: Record<string, Tensor>): Promise<Record<string, Tensor>>
}
declare const ort: {
  env: { wasm: { wasmPaths: string; wasmBinary: ArrayBuffer; numThreads: number } }
  InferenceSession: { create(model: Uint8Array, options: object): Promise<Session> }
  Tensor: new (type: string, data: BigInt64Array | Float32Array, dims: number[]) => Tensor
}
declare const self: DedicatedWorkerGlobalScope

/** First the files, once. Then any number of texts. */
export type Ask = { base: string; files: Record<'engine' | 'reader1' | 'reader2' | 'voice', ArrayBuffer> } | { id: number; text: string }
export type Answer = { id: number; samples?: Float32Array<ArrayBuffer>; nothing?: true; error?: string }

const mana = 2
/** A little slower than the model's own pace, so that short words stay clear. */
const pace = 0.9
/** Longer than any card. It only ends a reading that goes round in circles. */
const longestReading = 400

const integers = (values: number[], dims = [1, values.length]) => new ort.Tensor('int64', BigInt64Array.from(values, BigInt), dims)
const decimal = (value: number) => new ort.Tensor('float32', Float32Array.of(value), [1])

async function load({ base, files }: Extract<Ask, { files: unknown }>) {
  self.importScripts(`${base}ort.wasm.min.js`)
  ort.env.wasm.wasmPaths = base
  ort.env.wasm.wasmBinary = files.engine
  // More would need headers that let the page share memory.
  ort.env.wasm.numThreads = 1
  const open = (model: ArrayBuffer) => ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] })
  return { first: await open(files.reader1), second: await open(files.reader2), voice: await open(files.voice) }
}
type Models = Awaited<ReturnType<typeof load>>

/** The reader works on the bytes of the text, and gives its answer one byte at a time. */
async function read({ first, second }: Models, clause: string): Promise<string> {
  const bytes = [...new TextEncoder().encode(clause)].map((byte) => byte + 3)
  bytes.push(1)
  const mask = integers(bytes.map(() => 1))
  const { encoder_hidden_states } = await first.run({ input_ids: integers(bytes), attention_mask: mask })
  const answer = [0]
  while (answer.length < longestReading) {
    const { logits } = await second.run({
      decoder_input_ids: integers(answer),
      encoder_hidden_states: encoder_hidden_states!,
      encoder_attention_mask: mask,
    })
    const size = logits!.dims[2]!
    const scores = logits!.data.subarray((answer.length - 1) * size, answer.length * size)
    const best = scores.reduce((top, score, i) => (score > scores[top]! ? i : top), 0)
    if (best === 1) break
    answer.push(best)
  }
  return new TextDecoder().decode(new Uint8Array(answer.filter((byte) => byte > 2 && byte < 259).map((byte) => byte - 3))).trim()
}

async function speak({ voice }: Models, { sounds, stress }: Script) {
  const { audio } = await voice.run({
    tokens: integers(sounds),
    stress: integers(stress),
    voice: integers([mana], [1]),
    speed: decimal(pace),
    pitch_shift: decimal(0),
    pitch_range: decimal(1.05),
  })
  return Float32Array.from(audio!.data)
}

let models: Promise<Models> | undefined
let last: Promise<unknown> = Promise.resolve()

self.onmessage = ({ data }: MessageEvent<Ask>) => {
  if ('files' in data) {
    models = load(data)
    // Whoever asks for a text hears about it.
    models.catch(() => undefined)
    return
  }
  last = last.then(async () => {
    const { id, text } = data
    try {
      const ready = await models!
      const script = await makeScript(text, (clause) => read(ready, clause))
      if (!script) return self.postMessage({ id, nothing: true } satisfies Answer)
      const samples = await speak(ready, script)
      self.postMessage({ id, samples } satisfies Answer, [samples.buffer])
    } catch (error) {
      self.postMessage({ id, error: String(error) } satisfies Answer)
    }
  })
}
