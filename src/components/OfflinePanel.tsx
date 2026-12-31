import { useLayoutEffect, useRef, useState } from 'react'
import { useAppFiles } from '../lib/appFiles'
import { deleteMana, useMana } from '../lib/mana'
import { useTexts } from '../lib/texts'
import { deleteVoices, downloadVoices, megabytesLeft, stopDownload, useVoices } from '../lib/voices'
import { Icon } from './Icon'
import { ManaDownload } from './ManaDownload'

/** Opened from the Home Screen, so nobody has to be told how to put it there. */
const onHomeScreen = () =>
  (navigator as { standalone?: boolean }).standalone === true ||
  !!window.matchMedia?.('(display-mode: standalone)').matches

/** What works without internet, and the button that adds the rest of the voices. */
export function OfflinePanel({ atMana }: { atMana: boolean }) {
  const mana = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    if (atMana) void mana.current?.scrollIntoView()
  }, [atMana])
  const t = useTexts()
  const { offline } = useAppFiles()
  const voices = useVoices()
  const [sure, setSure] = useState(false)
  const { saved, all, loading, problem, wanted } = voices
  const done = saved === all
  const canDelete = wanted && !loading && saved > 0
  const ready = offline === 'ready' && voices.help
  return (
    <div className="list offline" dir={t.dir}>
      <p className="state" data-ready={ready}>
        {ready && <Icon name="check" />}
        <span>{offline === 'no' ? t.cannotOpenOffline : ready ? t.worksOffline : t.gettingReady}</span>
      </p>

      <h3>{t.otherVoices}</h3>
      {done && (
        <p className="state" data-ready><Icon name="check" /><span>{t.allVoicesHere}</span></p>
      )}
      {!done && !loading && (
        <>
          <p>{wanted ? t.voicesSaved(t.number(saved), t.number(all)) : t.voicesNotSaved}</p>
          {problem && <p className="problem" role="alert">{t.voiceProblems[problem]}</p>}
          <button type="button" className="opens get-voices" onClick={() => void downloadVoices()}>
            <b><Icon name="download" />{wanted ? t.downloadRest : t.downloadVoices}</b>
            <span>{t.megabytes(t.number(megabytesLeft(voices)))}</span>
          </button>
        </>
      )}
      {!done && loading && (
        <div className="loading">
          <progress max={all} value={saved} aria-label={t.downloading} />
          <span>{t.voicesSaved(t.number(saved), t.number(all))}</span>
          <button type="button" className="choice plain" onClick={stopDownload}>{t.stopDownload}</button>
        </div>
      )}
      {canDelete && !sure && <button type="button" className="choice delete" onClick={() => setSure(true)}>{t.deleteVoices}</button>}
      {canDelete && sure && (
        <div className="sure" role="group" aria-label={t.deleteVoices}>
          <p>{t.deleteVoicesSure}</p>
          <div className="choices">
            <button
              type="button"
              className="choice danger"
              onClick={() => {
                setSure(false)
                void deleteVoices()
              }}
            >
              {t.yesDeleteVoices}
            </button>
            <button type="button" className="choice" onClick={() => setSure(false)}>{t.keepVoices}</button>
          </div>
        </div>
      )}

      <h3 ref={mana}>{t.manaTitle}</h3>
      <ManaPart />

      {!onHomeScreen() && (
        <>
          <h3>{t.onIPhone}</h3>
          <p>{t.whyHomeScreen}</p>
          <ol>{t.homeScreenSteps.map((step) => <li key={step}>{step}</li>)}</ol>
          <p>{t.startsEmpty}</p>
        </>
      )}
    </div>
  )
}

/** The voice for every word that has no clip. */
function ManaPart() {
  const t = useTexts()
  const { here } = useMana()
  if (here === undefined) return null
  if (!here) return <ManaDownload />
  return (
    <>
      <p className="state" data-ready><Icon name="check" /><span>{t.manaHere}</span></p>
      <button type="button" className="choice delete" onClick={() => void deleteMana()}>{t.deleteMana}</button>
    </>
  )
}
