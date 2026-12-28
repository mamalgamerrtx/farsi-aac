// Cuts one long recording into its clips. One request to Gemini holds many
// words, because the free plan allows only a few requests a day.
import { loudness, speechLevel, type Sound } from './sound.ts'

export interface Piece {
  sound: Sound
  /** Why this clip needs a careful listen, or undefined when it looks right. */
  doubt?: string
}

export class CutError extends Error {}

const hundredths = 100
/** Shorter silences are part of a word: the stop before «ت» or «ک». */
const shortestGap = 6
/** A cut in a silence this short is probably inside a word, not between two. */
const surestStop = 15
/** Nobody waits this long inside a word, or inside a phrase with no comma. */
const longestStop = 25
/**
 * Some recordings have a faint click or two in the silence between words. A click
 * is very short, hardly louder than the silence, and stands alone. The end of a
 * «ت» or «ک» is louder or right beside its word, so it is never taken for one.
 */
const longestClick = 8
const loudestClick = 10
const clickDistance = 12
/** How much a clip's length may differ from what its spelling suggests (a natural log). */
const spread = 0.35

/** Roughly how long the text takes to say. Only the comparison between clips matters. */
function expectedLength(text: string): number {
  // Vowel marks, half-spaces and tags don't add letters.
  const letters = text.replace(/<[^>]*>|[^\p{L}\p{N}]/gu, '').length
  const pauses = (text.match(/[،؛]/g) ?? []).length
  return 2.5 + letters + pauses * 3
}

/** Takes the clicks out of `speech`, and returns the recording with silence in their place. */
function removeClicks(recording: Sound, levels: number[], speech: boolean[], limit: number): Sound {
  const sounds: { start: number; end: number }[] = []
  for (let at = speech.indexOf(true); at >= 0; at = speech.indexOf(true, at)) {
    const silence = speech.indexOf(false, at)
    const end = silence < 0 ? speech.length : silence
    const last = sounds.at(-1)
    // Two clicks close together count as one, and so do the parts of a word.
    if (last && at - last.end < clickDistance) last.end = end
    else sounds.push({ start: at, end })
    at = end
  }
  const samples = recording.samples.slice()
  const size = Math.round(recording.rate / hundredths)
  for (const { start, end } of sounds) {
    if (end - start > longestClick) continue
    if (Math.max(...levels.slice(start, end)) > limit + loudestClick) continue
    speech.fill(false, start, end)
    samples.fill(0, Math.max(0, start - 1) * size, (end + 1) * size)
  }
  return { samples, rate: recording.rate }
}

/**
 * Finds the pauses between clips. It picks the set of pauses that are long and
 * that give every clip a length that suits its text, so a pause inside a phrase
 * or a missing pause doesn't shift every clip after it.
 */
export function cut(recording: Sound, texts: string[]): Piece[] {
  const levels = loudness(recording)
  const limit = speechLevel(levels)
  const speech = levels.map((level) => level > limit)
  const clean = removeClicks(recording, levels, speech, limit)
  const first = speech.indexOf(true)
  const last = speech.lastIndexOf(true)
  if (first < 0) throw new CutError('The recording is silent.')

  const gaps: { start: number; end: number }[] = []
  for (let at = first; at <= last; at++) {
    if (speech[at]) continue
    const end = speech.indexOf(true, at)
    if (end - at >= shortestGap) gaps.push({ start: at, end })
    at = end
  }
  const count = texts.length
  if (gaps.length < count - 1) {
    throw new CutError(`Heard only ${gaps.length + 1} separate parts, but asked for ${count}.`)
  }

  // A usual pause between clips: the median of the longest count - 1 silences.
  const lengths = gaps.map((gap) => gap.end - gap.start).toSorted((a, b) => b - a)
  const usualGap = count > 1 ? lengths[Math.floor((count - 2) / 2)]! : 0
  const spoken = last + 1 - first - lengths.slice(0, count - 1).reduce((a, b) => a + b, 0)
  const expected = texts.map(expectedLength)
  const perUnit = spoken / expected.reduce((a, b) => a + b, 0)

  // Points where a clip can end and the next can start.
  const starts = [first, ...gaps.map((gap) => gap.end)]
  const ends = [...gaps.map((gap) => gap.start), last + 1]
  const gapCost = gaps.map(({ start, end }) => {
    const share = Math.min(1, (end - start) / usualGap)
    return { cut: 6 * (1 - share) ** 2, keep: 8 * share ** 2 }
  })
  const keptBefore = [0]
  for (const cost of gapCost) keptBefore.push(keptBefore.at(-1)! + cost.keep)

  // best[c][e]: the lowest cost of ending clip c at ends[e].
  const best: number[][] = []
  const from: number[][] = []
  const misfit = (clip: number, s: number, e: number) =>
    Math.log((ends[e]! - starts[s]!) / (expected[clip]! * perUnit))
  for (let clip = 0; clip < count; clip++) {
    best.push(new Array<number>(ends.length).fill(Infinity))
    from.push(new Array<number>(ends.length).fill(-1))
    const firstEnd = clip
    const lastEnd = ends.length - (count - clip)
    for (let e = firstEnd; e <= lastEnd; e++) {
      for (let s = clip === 0 ? 0 : clip; s <= (clip === 0 ? 0 : e); s++) {
        const before = clip === 0 ? 0 : best[clip - 1]![s - 1]! + gapCost[s - 1]!.cut
        const kept = keptBefore[e]! - keptBefore[s]!
        const cost = before + kept + (misfit(clip, s, e) / spread) ** 2 / 2
        if (cost < best[clip]![e]!) {
          best[clip]![e] = cost
          from[clip]![e] = s
        }
      }
    }
  }

  const pieces: Piece[] = []
  /** Clips that show the recording has a word too few or too many. */
  let slipped = 0
  const size = Math.round(recording.rate / hundredths)
  for (let clip = count - 1, e = ends.length - 1; clip >= 0; clip--) {
    const s = from[clip]![e]!
    // Take in half of each pause: the quiet start and end of a word are there.
    const left = s === 0 ? 0 : (gaps[s - 1]!.start + gaps[s - 1]!.end) / 2
    const right = e === gaps.length ? levels.length : (gaps[e]!.start + gaps[e]!.end) / 2
    const samples = clean.samples.slice(Math.round(left * size), Math.round(right * size))
    const off = misfit(clip, s, e)
    const nearby = [gaps[s - 1], gaps[e]].filter((gap) => gap !== undefined)
    const tight = nearby.some((gap) => gap.end - gap.start < usualGap * 0.35)
    const inside = Math.max(0, ...gaps.slice(s, e).map((gap) => gap.end - gap.start))
    if (nearby.some((gap) => gap.end - gap.start < Math.min(surestStop, usualGap * 0.3))) slipped++
    // No word is this short, so a louder click has taken the place of a missing word.
    if (ends[e]! - starts[s]! <= longestClick) slipped++
    const hasComma = /[،؛]/.test(texts[clip]!)
    // A pause at a comma is fine, but not one as long as the pauses between clips.
    if (inside > (hasComma ? usualGap * 0.8 : longestStop)) slipped++
    // A phrase that lost its pause, next to a short one: it was probably cut at its comma.
    if (hasComma && inside < surestStop && nearby.some((gap) => gap.end - gap.start < usualGap * 0.7)) slipped++
    const doubt = tight
      ? 'The pause beside it was short, so part of a word may be cut off.'
      : off > 0.75
        ? 'Longer than expected. It may hold a second word.'
        : off < -0.75
          ? 'Shorter than expected. Part of it may be missing.'
          : undefined
    pieces.unshift({ sound: { samples, rate: recording.rate }, doubt })
    e = s - 1
  }

  // After a skipped or repeated word, every clip would hold its neighbor's word.
  // That is worse than no clip, so nothing from this recording is used.
  const doubts = pieces.filter((piece) => piece.doubt).length
  if (slipped > 0 || doubts > Math.max(3, count * 0.2)) {
    throw new CutError('The pauses did not match the words, so a word may be missing or said twice.')
  }
  return pieces
}
