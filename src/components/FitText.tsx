import type { CSSProperties } from 'react'

const font = "'Vazirmatn Variable'"
/** Phrases wider than this many ems need smaller letters to fit in three lines. */
const longPhrase = 10.5
let context: CanvasRenderingContext2D | null | undefined

/** Text width in ems, measured in the app's font. */
function widthInEms(text: string): number {
  if (context === undefined) {
    context = document.createElement('canvas').getContext('2d')
    if (context) context.font = `500 100px ${font}`
  }
  return context ? context.measureText(text).width / 100 : text.length / 2
}

/** Resolves once text can be measured, or straight away if the font won't load. */
export const fontReady = () =>
  Promise.resolve(document.fonts?.load(`500 16px ${font}`, 'نه')).catch(() => undefined)

/**
 * Text that shrinks to fit its button, so a long word never moves the board or
 * gets cut off. The sizes themselves are in styles.css, under `.fit`.
 */
export function FitText({ text }: { text: string }) {
  const line = widthInEms(text)
  const longestWord = Math.max(...text.split(' ').map(widthInEms))
  const style = { '--line': line, '--word': longestWord } as CSSProperties
  return (
    <span className={line > longPhrase ? 'fit long' : 'fit'} style={style}>
      {text}
    </span>
  )
}
