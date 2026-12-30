import { downloadMana, manaMegabytes, stopMana, useMana } from '../lib/mana'
import { useTexts } from '../lib/texts'
import { Icon } from './Icon'

/** Says what Mana is and how big, and gets her files. Nothing is downloaded before the press. */
export function ManaDownload({ onReady, onCancel }: { onReady?: () => void; onCancel?: () => void }) {
  const t = useTexts()
  const { loading, got, problem } = useMana()
  const all = t.number(manaMegabytes)
  if (loading) {
    return (
      <div className="loading">
        <progress max={manaMegabytes} value={got} aria-label={t.manaDownloading} />
        <span>{t.manaGot(t.number(got), all)}</span>
        <button type="button" className="choice plain" onClick={stopMana}>{t.stopDownload}</button>
      </div>
    )
  }
  return (
    <>
      <p>{t.manaIs}</p>
      {problem && <p className="problem" role="alert">{t.manaProblems[problem]}</p>}
      <div className="choices">
        <button type="button" className="choice plain get-mana" onClick={() => void downloadMana().then((ready) => ready && onReady?.())}>
          <Icon name="download" />{t.manaDownload(all)}
        </button>
        {onCancel && <button type="button" className="choice plain" onClick={onCancel}>{t.notNow}</button>}
      </div>
    </>
  )
}
