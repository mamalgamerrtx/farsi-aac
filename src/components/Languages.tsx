import { useLanguage, type Language } from '../lib/texts'

/** Each in its own language, so that anyone can find the way back. */
const languages: [Language, string][] = [['fa', 'فارسی'], ['en', 'English']]

/** One of two, both in sight. The words on the cards stay in Farsi. */
export function Languages({ labelledBy, onLanguage }: { labelledBy: string; onLanguage: (language: Language) => void }) {
  const language = useLanguage()
  return (
    <div className="languages" role="radiogroup" aria-labelledby={labelledBy}>
      {languages.map(([each, label]) => (
        <label key={each} lang={each}>
          <input type="radio" name="language" className="sr-only" checked={language === each} onChange={() => onLanguage(each)} />
          {label}
        </label>
      ))}
    </div>
  )
}
