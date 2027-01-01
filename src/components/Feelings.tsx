import type { ReactNode } from 'react'
import { energies, signs, type Answer } from '../data/answers'
import { findItem, pictureFor, type Item } from '../data/board'
import { findCategory, type Category } from '../data/categories'
import { groups, isGood, noAnswers, suggest, unsure, whenOf, wishes, type Answers } from '../data/feelings'
import { spotOf } from '../lib/bubbleMap'
import { messageText, newToken, textToken, tokenLabel, type Token } from '../lib/grammar'
import { pastFeelings, type Said } from '../lib/history'
import { showItem } from '../lib/personal'
import { useLanguage, useTexts } from '../lib/texts'
import { useIsLow } from '../lib/useIsPhone'
import { Bubbles } from './Bubbles'
import { FitText } from './FitText'
import { Icon } from './Icon'
import { PastList } from './PastList'
import { PictureView } from './PictureView'
import { Grid, hue, Pages, Word, type Words } from './Words'

type Screen = { show: 'groups' | 'bubbles' | 'energy' | 'signs' | 'maybe' | 'result' | 'wishes' } | { show: 'all'; page: number } | { show: 'past'; deleting: boolean }

/** Where the person is in «حس من», and what they answered. The last screen is the one in sight. */
export interface Feel {
  trail: Screen[]
  answers: Answers
  /** What this round is in the history, once it came to an end. */
  kept?: string
}
export const startOfFeel: Feel = { trail: [{ show: 'groups' }], answers: noAnswers }
export const backInFeel = (feel: Feel): Feel => (feel.trail.length > 1 ? { ...feel, trail: feel.trail.slice(0, -1) } : feel)

/** «من نگران هستم», from words that have a voice already. Whole sentences stay as they are. */
function feelingSentence(item: Item, polite: boolean): Token[] {
  const word = newToken(item, [], polite)
  if (item.type === 'whole phrase') return [word]
  const i = newToken(findItem('home-i')!, [], polite)
  return [i, word, newToken(findItem('home-verb-be')!, [i, word], polite)]
}

/** What the person added about their energy and their body. */
const added = (answers: Answers): Answer[] => [
  ...energies.filter(({ id }) => id === answers.energy),
  ...signs.filter(({ id }) => answers.signs.includes(id)),
]

/** Everything that was answered, to be said and kept. */
const answered = (answers: Answers, polite: boolean): Token[] =>
  [...feelingSentence(findItem(answers.feeling!)!, polite), ...added(answers).map(({ clip, label }) => textToken(clip, label))]

/** A round from before. Its words are all that was kept of it. */
function PastFeeling({ said, time, pictures }: { said: Said; time: string; pictures: boolean }) {
  const words = said.tokens.filter(({ kind }) => kind !== 'text')
  const feeling = words.find((token) => token.kind === 'word' && token.id !== 'home-i')
  const more = said.tokens.filter(({ kind }) => kind === 'text').map(tokenLabel)
  const spot = feeling && spotOf(feeling.id)
  return (
    <span className="past-feeling">
      {pictures && feeling && <span className="spot" style={spot && hue(spot.group.hue)}><PictureView picture={pictureFor(feeling.id)} /></span>}
      <bdi lang="fa">{messageText(words, tokenLabel)}</bdi>
      {more.length > 0 && <bdi lang="fa">{more.join('، ')}</bdi>}
      <small>{time}</small>
    </span>
  )
}

const allFeelings: Category = { ...findCategory('feel'), parts: findCategory('feel').parts.slice(0, 1), pages: [] }

interface Props {
  feel: Feel
  words: Words
  reading: boolean
  notice: string | undefined
  /** A button in the notice. */
  way?: { name: string; go: () => void }
  onFeel: (feel: Feel) => void
  /** Says something as its card is pressed, if the board does that too. */
  onWord: (tokens: Token[]) => void
  onSpeak: (tokens: Token[]) => void
  /** Says a feeling. It is in the history of feelings already, so it doesn't get into the other one. */
  onSayFeeling: (tokens: Token[]) => void
  /** The questions came to an end. Gives back what it was kept as. */
  onFound: (tokens: Token[], kept?: string) => string | undefined
  onStop: () => void
  onUse: (tokens: Token[]) => void
}

/** First the feeling, then energy and body. Someone who doesn't know the feeling gets words that may fit from those two. */
export function Feelings({ feel, words, reading, notice, way, onFeel, onWord, onSpeak, onSayFeeling, onFound, onStop, onUse }: Props) {
  const t = useTexts()
  const language = useLanguage()
  const { settings, isPhone } = words
  const isLow = useIsLow()
  const past = pastFeelings.use()
  const { polite } = settings
  const { trail, answers } = feel
  const screen = trail.at(-1)!
  const go = (show: Exclude<Screen['show'], 'all' | 'past'>, changed: Partial<Answers> = {}) => {
    const next = { ...answers, ...changed }
    onFeel({ trail: [...trail, { show }], answers: next, kept: show === 'result' ? onFound(answered(next, polite), feel.kept) : feel.kept })
  }
  const isUpright = isPhone && !isLow
  const three = isUpright ? { columns: 1, rows: 3 } : { columns: 3, rows: 1 }
  const six = isUpright ? { columns: 2, rows: 3 } : { columns: 3, rows: 2 }
  /** The feeling is there, so energy and body only add to it. */
  const knows = !!answers.feeling

  const sayAnswer = ({ clip, label }: Answer) => onWord([textToken(clip, label)])
  const card = (answer: Answer, on: boolean, onPress: () => void) => (
    <button key={answer.id} type="button" className="word answer" lang="fa" aria-pressed={on} onClick={onPress}>
      {settings.pictures && <PictureView picture={{ file: answer.picture }} />}
      <FitText text={answer.label} />
      {(settings.showEnglish || language === 'en') && <small className="english" lang="en" dir="ltr">{answer.english}</small>}
    </button>
  )
  const dontKnow = (onPress: () => void) => <button type="button" className="plain" onClick={onPress}>{t.dontKnow}</button>
  const openAll = (
    <button type="button" className="opens" style={hue(allFeelings.hue)} onClick={() => onFeel({ ...feel, trail: [...trail, { show: 'all', page: 1 }] })}>{t.allFeelings}</button>
  )
  /** A word was chosen from a list. After the suggestions, both questions are answered already. */
  const choose = (item: Item) => {
    onWord([newToken(item, [], polite)])
    const asked = trail.some(({ show }) => show === 'signs')
    go(item === unsure || asked ? 'result' : 'energy', { feeling: item.id })
  }

  let title = ''
  let body: ReactNode
  /** Right over the two ways on. */
  let middle: ReactNode
  /** Where the board has its steps: two ways on. */
  let bottom: ReactNode
  /** Which of the three this is: the feeling, the energy or the body. */
  let at = -1
  if (screen.show === 'groups') {
    title = t.askFeeling
    at = 0
    body = (
      <div className="groups">
        {groups.map((group) => (
          <button key={group.id} type="button" className="group" style={hue(group.hue)} aria-label={language === 'en' ? group.english : `${group.label}، ${group.energy}`} onClick={() => go('bubbles', { group: group.id, feeling: undefined })}>
            {settings.pictures && <PictureView picture={{ file: group.picture }} />}
            <b>{language === 'en' ? group.english.split(', ')[1]!.replace(/^./, (first) => first.toUpperCase()) : group.label}</b>
            <span>{language === 'en' ? group.english.split(', ')[0] : group.energy}</span>
          </button>
        ))}
      </div>
    )
    middle = (
      <button type="button" className="feel-history" dir={t.dir} onClick={() => onFeel({ ...feel, trail: [...trail, { show: 'past', deleting: false }] })}>
        <Icon name="history" />{t.history}
      </button>
    )
    bottom = <>{dontKnow(() => go('energy', { group: undefined, feeling: undefined }))}{openAll}</>
  } else if (screen.show === 'past') {
    title = t.pastFeelings
    const setDeleting = (deleting: boolean) => onFeel({ ...feel, trail: [...trail.slice(0, -1), { show: 'past', deleting }] })
    body = (
      <PastList
        past={pastFeelings}
        names={{ off: t.pastFeelingsOff, empty: t.pastFeelingsEmpty, deleteAll: t.deleteFeelings, deleteAllSure: t.deleteFeelingsSure }}
        on={settings.history}
        deleting={screen.deleting}
        onStopDeleting={() => setDeleting(false)}
        onSay={(said) => onSayFeeling(said.tokens)}
        show={(said, time) => <PastFeeling said={said} time={time} pictures={settings.pictures} />}
      />
    )
    bottom = past.length > 0 && <button type="button" className="plain" aria-pressed={screen.deleting} onClick={() => setDeleting(!screen.deleting)}>{screen.deleting ? t.stopDeleting : t.deleting}</button>
  } else if (screen.show === 'bubbles') {
    const item = findItem(answers.feeling ?? '')
    const shown = item && spotOf(item.id)
    title = t.whichFeeling
    body = (
      <Bubbles
        group={answers.group!}
        chosen={answers.feeling}
        settings={settings}
        onPress={(pressed) => {
          onWord([newToken(pressed, [], polite)])
          onFeel({ ...feel, answers: { ...answers, feeling: pressed.id, group: spotOf(pressed.id)!.group.id } })
        }}
        onMiddle={(nearest, group) => onFeel({ ...feel, answers: { ...answers, feeling: nearest.id, group: group.id } })}
      />
    )
    middle = (
      <div className="chosen-word" dir={t.dir} style={shown && hue(shown.group.hue)}>
        {shown ? (
          <>
            <b lang="fa">{showItem(item, polite).label}</b>
            <p key={item.id}>{whenOf(item.id)?.[language]}</p>
          </>
        ) : <p>{t.pressOrDrag}</p>}
      </div>
    )
    // Nothing is chosen at first, and not knowing is always possible.
    bottom = (
      <>
        {dontKnow(() => go('signs', { feeling: undefined, energy: answers.group?.startsWith('high') ? 'high' : 'low' }))}
        {shown ? <button type="button" className="next" onClick={() => go('energy')}>{t.next}</button> : <i />}
      </>
    )
  } else if (screen.show === 'energy') {
    title = t.askEnergy
    at = 1
    body = <Grid {...three}>{energies.map((each) => card(each, answers.energy === each.id, () => {
      sayAnswer(each)
      go('signs', { energy: each.id })
    }))}</Grid>
    bottom = (
      <>
        {dontKnow(() => go('signs', { energy: undefined }))}
        {knows ? <button type="button" className="plain" onClick={() => go('result', { energy: undefined, signs: [] })}>{t.skip}</button> : openAll}
      </>
    )
  } else if (screen.show === 'signs') {
    title = t.askSigns
    at = 2
    const next = knows ? 'result' : 'maybe'
    body = <Grid {...six}>{signs.map((each) => {
      const on = answers.signs.includes(each.id)
      return card(each, on, () => {
        if (!on) sayAnswer(each)
        onFeel({ ...feel, answers: { ...answers, signs: on ? answers.signs.filter((id) => id !== each.id) : [...answers.signs, each.id] } })
      })
    })}</Grid>
    bottom = (
      <>
        {dontKnow(() => go(next, { signs: [] }))}
        {answers.signs.length > 0 ? <button type="button" className="next" onClick={() => go(next)}>{t.next}</button> : knows ? <button type="button" className="plain" onClick={() => go('result', { signs: [] })}>{t.skip}</button> : openAll}
      </>
    )
  } else if (screen.show === 'maybe') {
    title = t.maybe
    body = <Grid {...six}>{suggest(answers).map((item) => <Word key={item.id} item={item} settings={settings} onPress={() => choose(item)} />)}</Grid>
    bottom = <>{dontKnow(() => choose(unsure))}{openAll}</>
  } else if (screen.show === 'all') {
    title = t.allFeelings
    body = (
      <Pages
        words={{ ...words, onWord: choose, arrow: undefined }}
        category={allFeelings}
        page={screen.page}
        onPage={(page) => onFeel({ ...feel, trail: [...trail.slice(0, -1), { show: 'all', page }] })}
      />
    )
    bottom = dontKnow(() => choose(unsure))
  } else if (screen.show === 'result') {
    const item = findItem(answers.feeling!)!
    // A question, because only the person knows.
    title = item === unsure ? '' : t.fits
    const sentence = feelingSentence(item, polite)
    const more = added(answers)
    const everything = answered(answers, polite)
    body = (
      <div className="feeling">
        {settings.pictures && <PictureView picture={pictureFor(item.id)} />}
        <h2 lang="fa" dir="rtl">{messageText(sentence, tokenLabel)}</h2>
        {more.length > 0 && <p className="more" lang="fa" dir="rtl">{more.map(({ label }) => label).join('، ')}</p>}
        <p dir={t.dir}>{item === unsure ? t.fineNotToKnow : whenOf(item.id)?.[language]}</p>
      </div>
    )
    middle = <button type="button" className="speak" onClick={() => (reading ? onStop() : onSayFeeling(everything))}><span key={String(reading)}>{reading ? t.stop : t.speak}</span></button>
    bottom = (
      <>
        <button type="button" className="opens" style={hue(findCategory('phrases').hue)} onClick={() => go('wishes')}>{t.whatNow}</button>
        <button type="button" className="plain" onClick={() => onUse(everything)}>{t.intoMessage}</button>
      </>
    )
  } else {
    title = t.whatNowTitle
    const list = isGood(answers.feeling!) ? wishes.good : wishes.hard
    body = <Grid columns={isUpright ? 1 : 2} rows={isUpright ? 6 : 3}>{list.map((item) => <Word key={item.id} item={item} settings={settings} onPress={() => onSpeak([newToken(item, [], polite)])} />)}</Grid>
    bottom = <button type="button" className="plain" onClick={() => onFeel(startOfFeel)}>{t.startOver}</button>
  }
  return (
    <>
    <main className="feel" style={hue(allFeelings.hue)} aria-label={t.feelTab} data-show={screen.show}>
      <div className="feel-top" dir={t.dir}>
        {trail.length > 1
          ? <button type="button" className="feel-back" aria-label={t.goBack} onClick={() => onFeel(backInFeel(feel))}><Icon name="back" /></button>
          : <i />}
        <h2 key={title}>{title}</h2>
        {at >= 0 && <span className="dots" role="img" aria-label={t.stepOf(t.number(at + 1), t.number(3))}>{[0, 1, 2].map((i) => <i key={i} data-on={i <= at} />)}</span>}
        {/* The map in small. A press leads to a group without dragging. */}
        {screen.show === 'bubbles' && (
          <div className="mini" dir="rtl" role="group" aria-label={t.groups}>
            {groups.map((group) => (
              <button key={group.id} type="button" style={hue(group.hue)} aria-label={language === 'en' ? group.english : `${group.label}، ${group.energy}`} aria-pressed={answers.group === group.id} onClick={() => onFeel({ ...feel, answers: { ...answers, group: group.id, feeling: undefined } })} />
            ))}
          </div>
        )}
      </div>
      <div key={trail.length} className="feel-body" data-arrows>{body}</div>
      {notice && <p className="notice feel-notice" role="status" dir={t.dir}>{notice}{way && <button type="button" onClick={way.go}>{way.name}</button>}</p>}
      {middle}
    </main>
    <div className="feel-foot" dir={t.dir} style={hue(allFeelings.hue)} data-arrows>{bottom}</div>
    </>
  )
}
