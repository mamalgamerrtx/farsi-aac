/** Drawn for this app, in one style: thin round lines. An icon has its word beside it, or in its name where there is no room. */
const drawings = {
  language: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM3.2 12h17.6M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
  keyboard: 'M4.5 6h15A1.5 1.5 0 0 1 21 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5v-9A1.5 1.5 0 0 1 4.5 6ZM7 10h.01M10.3 10h.01M13.7 10h.01M17 10h.01M8.5 14h7',
  history: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM12 7.5V12l3 2',
  /** Two cards, one behind the other, and a plus. */
  cards: 'M9.5 8h9A1.5 1.5 0 0 1 20 9.500v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 8 18.500v-9A1.5 1.5 0 0 1 9.500 8ZM14 11v6M11 14h6M5 16A1.5 1.5 0 0 1 4 14.500V5.500A1.5 1.5 0 0 1 5.500 4h9A1.5 1.5 0 0 1 16 5',
  /** A question mark in a circle. */
  question: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM9.500 9.700a2.500 2.500 0 1 1 3.700 2.200c-.8.5-1.200.9-1.200 1.900M12 16.800h.01',
  /** An i in a circle. */
  info: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM12 11v5.500M12 7.700h.01',
  home: 'M4 11.500L12 4.500l8 7M6 10v9.500h4.500v-5h3v5H18V10',
  settings: 'M4 8h7M17 8h3M14 5.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5ZM4 16h2M12 16h8M9 13.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5Z',
  /** A screen with a play sign. */
  video: 'M5.5 5.5h13A2.5 2.5 0 0 1 21 8v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16V8A2.5 2.5 0 0 1 5.5 5.5ZM10 9v6l5-3Z',
  /** An arrow into a tray. */
  download: 'M12 4v11M7 10.500L12 15.500l5-5M4.500 16v2.500A1.500 1.500 0 0 0 6 20h12a1.500 1.500 0 0 0 1.500-1.500V16',
  /** A folder with an arrow that leads into it. */
  backup: 'M4.500 19.500A1.500 1.500 0 0 1 3 18V6.500A1.500 1.500 0 0 1 4.500 5h4.700l2 2.500h8.300A1.500 1.500 0 0 1 21 9v9a1.500 1.500 0 0 1-1.500 1.500ZM12 10.500v5.500M9.300 13.500L12 16.200l2.700-2.700',
  plus: 'M12 5v14M5 12h14',
  close: 'M6.5 6.5l11 11M17.500 6.5l-11 11',
  /** Three lines that get shorter. */
  filter: 'M4 7h16M7 12h10M10 17h4',
  check: 'M5 12.500L10 17.500L19 7',
  camera: 'M8.500 6.500L10 4.500h4l1.500 2h2A2.500 2.500 0 0 1 20 9v8a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 17V9A2.500 2.500 0 0 1 6.500 6.500ZM12 9.300a3.500 3.500 0 1 0 0 7a3.500 3.500 0 0 0 0-7ZM17 9.500h.01',
  /** A note of music. */
  note: 'M9 13.500a3 3 0 1 0 0 6a3 3 0 0 0 0-6ZM12 16.500V4.500c.5 3 2.500 4.700 5.500 5',
  /** A folded paper plane. */
  plane: 'M20.500 4.500L3.500 11.300l5.700 2.400L11.500 19.500l2.800-3.700l3.700 2.500ZM9.200 13.700L20.500 4.500',
  /** An arrow that goes around. */
  update: 'M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15',
  down: 'M12 4v15M5.5 12.5L12 19l6.5-6.5',
  up: 'M12 20V5M5.5 11.5L12 5l6.5 6.5',
  /** Farsi starts on the right, so that is the way back. */
  back: 'M9 5l7 7l-7 7',
  /** A curved arrow to the same side: what was cleared comes back. */
  restore: 'M15.500 5L20 9.500L15.500 14M20 9.500H10a5 5 0 0 0 0 10h4',
  /** A round sun with eight rays. */
  sun: 'M12 7.500a4.500 4.500 0 1 0 0 9a4.500 4.500 0 0 0 0-9ZM12 2v2M12 20v2M2 12h2M20 12h2M4.930 4.930l1.410 1.410M17.660 17.660l1.410 1.410M4.930 19.070l1.410-1.410M17.660 6.340l1.410-1.410',
  /** For «حس من». */
  heart: 'M12 19.800C6.500 15.800 3.500 12.700 3.500 9.200A4.600 4.600 0 0 1 12 6.800a4.600 4.600 0 0 1 8.500 2.400c0 3.500-3 6.600-8.500 10.600Z',
  /** A speech bubble, for «گویا». */
  speech: 'M6.500 4.500h11A3 3 0 0 1 20.500 7.500v6.500a3 3 0 0 1-3 3H11.500L7 20.500V17H6.500a3 3 0 0 1-3-3V7.500a3 3 0 0 1 3-3ZM8 9.500h8M8 12.800h5',
  moon: 'M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2Z',
}
export type IconName = keyof typeof drawings

export const Icon = ({ name }: { name: IconName }) => (
  <svg className={`icon ${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={drawings[name]} /></svg>
)
