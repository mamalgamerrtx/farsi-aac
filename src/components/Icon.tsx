/** Drawn for this app, in one style: thin round lines. An icon always has its word beside it. */
const drawings = {
  language: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM3.2 12h17.6M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
  keyboard: 'M4.5 6h15A1.5 1.5 0 0 1 21 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5v-9A1.5 1.5 0 0 1 4.5 6ZM7 10h.01M10.3 10h.01M13.7 10h.01M17 10h.01M8.5 14h7',
  history: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM12 7.5V12l3 2',
  buttons: 'M5.5 4h3A1.5 1.5 0 0 1 10 5.5v3A1.5 1.5 0 0 1 8.5 10h-3A1.5 1.5 0 0 1 4 8.5v-3A1.5 1.5 0 0 1 5.5 4ZM15.5 4h3A1.5 1.5 0 0 1 20 5.5v3a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 14 8.5v-3A1.5 1.5 0 0 1 15.5 4ZM5.5 14h3a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 8.5 20h-3A1.5 1.5 0 0 1 4 18.5v-3A1.5 1.5 0 0 1 5.5 14ZM17 14v6M14 17h6',
  name: 'M12 4a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7ZM5 20c.5-3.5 3.200-5.5 7-5.5s6.5 2 7 5.5',
  settings: 'M4 8h7M17 8h3M14 5.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5ZM4 16h2M12 16h8M9 13.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5Z',
  /** Points back to where the language starts. See `.back` in styles.css. */
  back: 'M9 5L4.5 9.5L9 14M5 9.5h9.5a5 5 0 0 1 0 10H9',
  /** A screen with a play sign. */
  video: 'M5.5 5.5h13A2.5 2.5 0 0 1 21 8v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16V8A2.5 2.5 0 0 1 5.5 5.5ZM10 9v6l5-3Z',
  down: 'M12 4v15M5.5 12.5L12 19l6.5-6.5',
  up: 'M12 20V5M5.5 11.5L12 5l6.5 6.5',
  moon: 'M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2Z',
}
export type IconName = keyof typeof drawings

export const Icon = ({ name }: { name: IconName }) => (
  <svg className={`icon ${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={drawings[name]} /></svg>
)
