import { about, aboutSentence, farsiIn } from '../data/about'
import { useTexts } from '../lib/texts'

const Line = ({ text }: { text: string }) => farsiIn(text).map((piece, i) => (i % 2 ? <bdi key={i} lang="fa">{piece}</bdi> : piece))

/** What «گویا» is: the same text as about.html, the page for people who don't have it yet. */
export function AboutGooya() {
  const t = useTexts()
  const { lead, parts } = about[t.dir === 'rtl' ? 'fa' : 'en']
  return (
    <div className="about-gooya">
      <h3 className="about-title">{t.aboutApp}</h3>
      <p><Line text={lead} /></p>
      {parts.map(({ title, text, steps, then, points }) => (
        <section key={title}>
          <h3>{title}</h3>
          {text && <p><Line text={text} /></p>}
          {steps && (
            <>
              <ol>{steps.map(([question, example]) => <li key={question}><b>{question}</b> <Line text={example} /></li>)}</ol>
              <p className="sample-sentence" lang="fa" dir="rtl">{aboutSentence.map((word) => <span key={word}>{word}</span>)}</p>
            </>
          )}
          {then && <p><Line text={then} /></p>}
          {points && <ul>{points.map((point) => <li key={point}><Line text={point} /></li>)}</ul>}
        </section>
      ))}
    </div>
  )
}
