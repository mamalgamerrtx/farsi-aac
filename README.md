# گویا (Gooya), a Farsi AAC board

A right-to-left communication board for Farsi speakers who are non-speaking or minimally speaking. React, Vite and TypeScript, with no server and no online database: messages and settings stay on the person's device. After the first visit it opens without internet.

The board asks one question at a time, so little is on the screen at once: who, what, doing what. That order puts the verb last, as Farsi usually does: «من آب می‌خوام». It has a recorded voice, and a person can make it their own. No speech therapist has reviewed it yet.

## Run it

You need Node 22.18 or newer.

```bash
npm install
npm run dev      # open the address it prints
npm test         # grammar, word list, category, button, keyboard and voice tests
npm run build    # makes dist/
```

To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the "Network" address. Recording a voice doesn't work there: browsers allow the microphone only on `localhost` and on `https` pages.

## The board

- **Three parts:** «حس من», «گویا» and «تنظیمات» are at the very bottom, in every part. «گویا» is the board and where the app opens. Each part is as it was when the person comes back. A second press on the part that is open leads to where it starts.
- **Within reach:** what a person presses all the time is at the bottom, where a thumb is. From the top: the wide button with its plus, the words, the message with its buttons, «نه», «آره», «بسه», «کمک» and «فوری», then «کی؟» to «جمله‌ها». The buttons for a message come over it, so nothing under it ever moves. A phone on its side has the five and the three parts in columns, because it has no height for more rows.
- **Room at the sides:** nothing touches the edge of the screen. The space is `--side` in `src/styles.css`, and the page, the menus and the windows all use it.
- **The wide button** over the words leads to the rest: «آدم‌های دیگه», «کارت‌های من» and «کارهای دیگه». In «جمله‌ها» it is the filter. The plus beside it makes a card, or a sentence in «جمله‌ها».
- **The filter of «جمله‌ها»** shows one of seven groups, or «جمله‌های من». It is gone when the person leaves the step, so a forgotten filter never hides a phrase. The groups and their names are in `src/data/phraseFilters.ts`.
- **Steps:** «کی؟», «چی؟ / کجا؟», «چیکار؟» and «جمله‌ها». A word moves on to the next step. Any step can be pressed at any time or skipped, «یکی یکی پاک کن» goes back to the step of the deleted word, and settings can turn the moving off.
- **The way back:** while a category is open, the button of its step says «برگشت» and leads back to where the step starts. «آدم‌های دیگه» leaves out the six people that «کی؟» starts with. The same category under «چی؟ / کجا؟» has them all, because «با من» is made there.
- **White speaks, color opens.** Every white button says something. Every colored button opens a category or a page. What is always there is the exception: «نه» is red, «آره» is green, «بسه» is yellow, «کمک» is blue, and all four speak.
- **Nothing that can't be used is shown.** Its place stays empty, so nothing else moves.
- **Activities:** «سرگرمی‌ها», under «چی؟ / کجا؟», has 18 things that people do, as nouns that go before a verb: «من نقاشی دوست دارم», «ما پیاده‌روی می‌ریم». «کارهای دیگه», behind «چیکار؟», has the verbs.
- **Pages:** a category shows a few words at a time. Scrolling with a mouse, a trackpad or a finger goes down one whole page at a time, so a word is in the same place every time. A number leads straight to each page, for people who can't scroll.
- **Arrow keys** move between the buttons by where they are on the screen, and Enter presses one.
- **Dark mode:** one button with a sun and a moon, only in «تنظیمات» and its pages. The one that is on is lit, the sun in orange, and a press anywhere on it changes to the other. Dark is dim and soft rather than black and white, and the device remembers it.
- **Fading:** what appears or changes fades in, and what goes fades out, for 0.18 seconds. That is `--fade` in `src/styles.css`. Nothing moves, a press never waits, and it is off for someone who turned motion off on their device.
- **Always there on the board:** «نه», «آره», «بسه» and «کمک» speak at once from every step. «فوری» opens a list over the board, with pain, the bathroom, a break and more, which also speak at once. It stays open, so that a second quick press doesn't land on a word behind it. A press outside, Escape or «فوری» itself closes it. They are only in «گویا». «حس من» and the settings don't have them, nor the message and the steps.
- **The message is a text box.** Pressing it opens the device's own keyboard, and pressing anywhere else closes it. A word card still takes one press. What is typed becomes a box for each word. The app's own Farsi keyboard, for devices without one, opens and closes with the button in the corner of the box, and closing it leads back to where the person was. Only one of the two is open at a time.
- **A keyboard pushes the message up.** The app's own keyboard takes the bottom of the screen, and the message stands right above it. A phone's own keyboard lies over the page without moving anything, so `src/lib/useAboveKeyboard.ts` keeps the message above it, over the words. When the keyboard closes, the message goes back down.
- **What opens also closes:** «شکل‌های دیگه» and the clock of «تاریخچه» turn into «بستن», in the same place. The steps stay in sight beside them, and one press there leads back to the words.
- **Two presses of one finger:** when a press moves something else to that place, a second press there within 0.4 seconds does nothing. «نه», «آره», «بسه», «کمک» and «فوری» are never held back. It is `isSecondOfOne` in `src/App.tsx`.

## The first visit and the guide

The first page asks one thing, in Farsi: «من تازه‌واردم» or «قبلاً اینجا بودم». A language switch is on the same page, and it is the same setting as in «تنظیمات».

- **«قبلاً اینجا بودم»** goes straight to the board. There is no login, so it only skips the guide. It can't bring buttons or history from another device.
- **«من تازه‌واردم»** starts the guide. It runs on the real board: a short sentence at the top, a ring around the button to press, and everything else dim. Doing the step goes on by itself, and so does «بعدی». «قبلی» goes back, and «رد کن» leaves at any moment.
- **Scrolling** is a step of its own, with an arrow that shows the way. So is the row that is always there: an arrow points at it, and one press there goes on. «حس من» has a step too. A press there only goes on, and the guide stays on the board.
- **The end** is a page with a welcome and a button to the YouTube channel. Its address is `channel` in `src/lib/guide.ts`.
- **Phone or computer:** a device with a mouse or trackpad also learns the keys: Space, Backspace, Escape, the arrows and Enter. This goes by the device, not the width of the window.
- **Always heard:** «نه», «آره», «بسه», «کمک» and «فوری» speak during the guide too.
- **Only practice:** nothing pressed in the guide is saved or goes into the history. A message that was there before is back afterwards.
- **Again:** «تنظیمات» › «راهنما رو دوباره ببین».

The page shows once in each browser, until someone chooses «قبلاً اینجا بودم» or finishes or skips the guide. The steps are in `src/lib/guide.ts` and their sentences under `guideSteps` in `src/lib/texts.ts`. To see the first page again, run `localStorage.removeItem('farsi-aac:welcomed')` in the browser's console and reload.

## On a phone or tablet: hold a word

A finger that rests on a word for 0.4 seconds opens a small menu beside it, with the word's other forms.

- **On a card:** the menu starts with the word as a normal press adds it, for someone who was only slow to let go. A form that is pressed goes into the message.
- **In the message:** the form takes the place of the one that was held. Any verb can be changed, not only the last one.
- **Back to the normal form:** when a verb isn't in it, as «بخوام» or «نمی‌خوام», the first form is «معمولی», which gives «می‌خوام».
- **What has other forms:** every verb, and every word or sentence with a version for «شما». They come from `words.json`, so each has a clip. Other words do nothing special when held.
- **How long:** «تنظیمات بیشتر» › «حرف زدن» has five choices: off, 0.25, 0.4 (the normal one), 0.8 and 1.5 seconds, with a card to try each. A shorter touch is a normal press.
- **For shaking or slow hands:** a finger may move 16 pixels, and a swipe still turns the page. Letting go chooses nothing, and for 0.4 seconds after it no press counts. All these numbers are in `src/lib/useHold.ts`.
- **Without holding:** «شکل‌های دیگه» has the same forms for the last verb. A mouse doesn't open the menu. A computer has Space for that.

## On a phone or tablet: shake to clear, tilt to delete a word

Two switches in «تنظیمات بیشتر» › «حرف زدن», both off at first. With «با تکون دادن پاک کن», a shake clears the whole message, and its words pop away one after another. With «با کج کردن یکی یکی پاک کن», a quick tilt to one side and back deletes the last word.

- **What a shake is:** six strong pushes, each against the one before it and at most 0.35 seconds after it. A push counts from 11, 15 or 20 m/s², for «آروم», «معمولی» and «محکم». The numbers are in `src/lib/shake.ts`.
- **What a tilt is:** from rest to one side, at least 15, 25 or 40 degrees for «کم», «معمولی» and «زیاد», and back within 0.9 seconds, then 0.15 seconds of rest. Rolling the phone and turning it like a wheel both count, forward and back don't. The numbers are at the top of `src/lib/tilt.ts`.
- **Never both:** a tilt waits for the rest after it, so the first swing of a shake isn't one, and a tilt starts the count of a shake anew. `src/lib/motion.ts` puts the two together.
- **What isn't a tilt:** a phone that is turned to show the message stays there for longer than a tilt takes. One that is picked up, put down or turned on its side doesn't come back. A thumb that reaches for a far button tips the phone more slowly, and a movement with a finger on the screen never counts.
- **Tried on recordings:** the [MotionSense recordings](https://github.com/mmalekzadeh/motion-sense) are of 24 people with an iPhone in their pocket. A leg swings the phone more than a hand does, so this is a hard test. These are the wrong ones, for the gentlest, the normal and the strongest choice:

  | | Minutes | Shakes | Tilts |
  | --- | --- | --- | --- |
  | Sitting and standing | 215 | 0, 0, 0 | 1, 0, 0 |
  | Walking | 115 | 6, 0, 0 | 48, 9, 0 |
  | Up the stairs | 52 | 3, 0, 0 | 55, 36, 3 |
  | Down the stairs | 44 | 21, 4, 0 | 25, 7, 1 |
  | Jogging | 45 | 54, 45, 20 | 0, 0, 0 |

  Tilts themselves were only tried with made-up movements. A hand that flaps while it holds the phone can't be told from a shake.
- **A way back:** «برگردوندن پیام» after a shake, and «برگردوندن کلمه» after a tilt, until the message changes. That one isn't kept when the app is closed.
- **Trying it:** under the switches, `src/components/MotionTry.tsx` shows the angle of a tilt and what was missing.
- **Only on the board:** nothing is deleted while the settings, «فوری», a window or the guide covers it.
- **On an iPhone or iPad:** the owner has to allow motion, from a press, once for both. Safari forgets the answer when the app is closed, so a press on the board asks once in every visit. A no turns both off, and they can be turned on again after the app is closed and opened.
- **The pops** are in `src/lib/pop.ts`: 0.13 seconds from one word to the next, and all of them within 1.5 seconds. They are copies of the words, so no press waits for them.

## On a computer

- **Backspace or Delete** takes away the last word, or one letter while you type. Held down, it stops at the end of the typed letters.
- **Escape** closes a window or the settings. With nothing open, it clears the message, and «برگردوندن پیام» brings it back.
- **Hold Space** when the message has a verb, and its forms open in a wheel: the forms inside, the people outside. Point with the mouse or the arrow keys and let go to choose. The form that the verb has now makes room for «معمولی», the way back. Letting go in the middle, or Escape, changes nothing. «شکل‌های دیگه» has the same choices without holding a key. A short press of Space still presses a button, and in a text box Space is a space.

## «حس من»

It helps someone who finds it hard to name a feeling (alexithymia). Every question can be skipped with «نمی‌دونم» or «رد کن», and not knowing is an answer too.

1. **«الان حست چیه؟»** has four groups: a good or a bad feeling, with much or little energy.
2. **«کدوم حس؟»** is a map of 34 feelings in bubbles, in the colors of the groups. A press says one and shows what it means. Dragging looks around without a sound. The four dots in the corner lead to a group without dragging.
3. **«چقدر انرژی داری؟»** and **«بدنت چطوره؟»** add to the feeling.
4. **The result** is a sentence like «من مضطرب هستم», with the energy and the body. «بگو» says it, «بذار توی پیام» takes it to the board, and «الان چی می‌خوام؟» has phrases for what may help.

- **Who doesn't know** answers energy and body first and gets six words that may fit. «همه‌ی حس‌ها» has all of them.
- **«تاریخچه»** there has the feelings that were found, newest first, with the time. Every time someone gets to the result is one entry, and going back to change an answer changes that entry. It isn't in the history of messages, because it is more private. It has no scores and no charts.
- **Our own guess:** which feeling is in which group, what it means and which signs of the body go with it are in `src/data/feelings.ts`. No therapist has looked at it yet. The idea of the four groups and the bubbles comes from the app How We Feel. The words, the pictures and the look are this app's own.
- **Without a clip,** the energy or the body is left out when it is said, and a line says so. Each is a sentence of its own, so the rest still means the same.

## Farsi and English menus

At the top of «تنظیمات», beside the sun and the moon, a line reminds people who hear nothing to check the silent mode.

The two buttons beside the title of «تنظیمات» change the language of everything that opens something or explains something: steps, categories, settings, messages and the names for screen readers. The white cards, the message and the voice stay in Farsi, and nothing on the board changes its place. This is separate from «انگلیسی زیر کلمه‌ها», which puts English under the words on the cards. All of these texts are in `src/lib/texts.ts`. A test fails if one of them is missing in English.

## The history

«تاریخچه» is the clock in the text box, when the message is empty and something was kept. «برگردوندن پیام» is the arrow beside the box, where «بگو» is when there is a message. Messages from before the history was turned off can still be deleted there.

- **What goes in:** a message goes in when «بگو» says it, and when it leaves the screen, by «همه رو پاک کن» or word by word. «نه», «آره», «بسه», «کمک» and the urgent words go in as they are pressed. Words said one by one are kept as the message they made. The words of a mistake that was corrected on the way are not kept.
- **What it shows:** the newest first, by day, with the time and whether the message was said as a whole («گفته شد») or only written («نوشته شد»). The white button says it again. «بذار توی پیام» puts it in the message, where it can be changed.
- **Private speech:** it is saved in this browser only, with no password, so anyone who opens the board on this device can read it. «پاک کردن» deletes one message or all of them, and «برگردوندن پیام» forgets them too. «تنظیمات بیشتر» › «حرف زدن» has a switch that stops it from keeping new ones, and new feelings too.
- **Limits:** the newest 2,000 messages. That is a number in `src/lib/history.ts`, chosen so that the person's own buttons, which share the same 5 MB, always have room. A backup has the history only when the person asks for it. There is no sync between devices.

## Without internet

- **The app itself:** its code, font, words and pictures, about 5 MB, are saved on the first visit. From then on it opens from the device, online too.
- **Voices for help:** «نه», «آره», «بسه», «کمک» and everything behind «فوری» are always saved. Nobody has to press anything.
- **The other voices:** «تنظیمات» › «دانلود آفلاین» downloads them, about 15 MB. Only that button starts it. It can be stopped, it goes on where it was, and after an update it gets only the clips that are new or remade.
- **A word that isn't saved** is said by Mana if she is on the device, or else by the device's own Farsi voice. Without either, the app says that there is no internet. As always, it never says only a part of a sentence.
- **A new version** arrives in the background and opens at the next start, never in the middle of a sentence. So the first visit after an update still shows the old one.
- **«به‌روزرسانی»**, the last row of «تنظیمات», doesn't wait for that. One press looks for a newer version, downloads it and opens it, and the row says how far it is and which version this is. It lets a sentence finish first, and if something else was opened in the meantime, it only says that the new version is ready.
- **A slow start** shows a still screen with the icon and «در حال به‌روزرسانی…» or «در حال باز شدن…», after 0.6 seconds. It is in `index.html`, because nothing else has loaded by then.
- **On an iPhone**, Safari may delete a page's data after seven days of use without visiting it. An app on the Home Screen has its own count of days, so it shouldn't happen there. But it also starts fresh: cards and history from Safari don't move to it.

How it works: `src/sw.ts` is the service worker, which saves the app's files. `vite-plugin-pwa` gives it the list of files at build time. The voices are not in that list. `src/lib/voices.ts` saves them in a database of their own, `farsi-aac-voice`, so nothing done to them can touch a person's cards and recordings. A build also puts the clips in packs of 50 (`scripts/voice-packs.ts`), so a full download is about 60 requests and not thousands. The free Vercel plan counts requests.

To try it, run `npm run build` and `npm run preview`, open the page, and stop the preview. `npm run dev` has no service worker, so that changes show right away. If a preview keeps showing an old version, reload once more.

## Being found and shared

- **`index.html`** has the title and description for search engines, and what Telegram, WhatsApp and others show under a shared link. `public/preview.png` is the picture there, 1200 by 630.
- **`about.html`** is a page of its own that says what «گویا» is. The board has too little text for a search engine. It has no script but the one for the dark mode. Its text is in `src/data/about.ts`, and «درباره» shows the same one. `scripts/about-page.ts` puts it in the page at build time, so change it only there.
- **`public/sitemap.xml`** and **`public/robots.txt`** lead search engines to both pages.
- **`public/googlea7a2d4c2dad32b2d.html`** proves to Google Search Console who owns the site. Never delete, rename or change it: Google looks for it again from time to time.

All of them have the whole address of the site in them, because chat apps and search engines need it. If the site moves, change it in `index.html`, `about.html`, those two files and `scripts/site.test.ts`. If the board can do something new, or a speech therapist has reviewed it, say so in `src/data/about.ts` too.

## Backup

«تنظیمات» › «پشتیبان» puts everything a person made in one file, and brings it back on the same device or another one. Nothing is sent anywhere.

- **What goes in:** cards, photos, recordings, the name and the settings. The history goes in only when its switch is on, with the feelings, because it is private speech. The message on the screen and the downloaded voices stay out.
- **The file has no password.** Anyone who has it can see the photos and hear the recordings, and the app says so.
- **Saving it takes two presses:** one makes the file, one saves it. A phone opens its share sheet only right after a tap. On an iPhone that sheet has "Save to Files". Other devices download the file.
- **Bringing it back only adds.** First the app says what will happen. What is on the device stays: a card that is different in the file comes as a second card, another name stays, and the settings change only if the switch for them is on. The same file twice adds nothing the second time.
- **All or nothing:** the whole file is checked first. If the device is full halfway, or the app is closed, no card has changed.
- **Not trusted:** a file can come from anyone. `src/lib/backup.ts` takes over only fields that it knows, and only the kinds of pictures and sounds that the app itself saves. If the app ever saves another kind, add it to `kinds` there, or it won't get into a backup. The same goes for new fields of a card.
- **The format:** the word `gooya-backup`, the length and SHA-256 of a list in JSON, the list, then the photos and recordings one after the other. If an older app could no longer read a new file rightly, raise `format`. The app then asks people to update.

`src/lib/bringBack.ts` puts everything back, and `src/lib/saveFile.ts` hands the file over.

## Make it personal

Everything here is saved in the person's own browser and sent nowhere. It is all under «تنظیمات».

- **Own cards:** a text, and if you like a photo or one of the board's drawings, a longer sentence to say, and a recording. If there is a message, it can become a card as it is. Every new card asks «توی کدوم بخش بره؟» first, and nothing is chosen for the person. In «جمله‌ها» it asks for the group. A sentence is in its group and in «جمله‌های من».
- **Name:** «تنظیمات» › «کارت‌های من» has it, under «کارت تازه بساز», and so does the category «کارت‌های من» on the board while it is empty. «من … هستم» says it. «از فهرست اسم‌ها انتخاب کن» has 241 common first names, and typing shows up to three that fit, also when they are written a little differently or in English letters. A name from the list is said in the board's own voice once its clip is made. Any other name can be typed and recorded, as before.
- **Mana:** once she is on the device, she says every sentence with a word that has no clip. Also, «با صدای مانا بساز», beside the recorder, makes the sound of a name or a card on the device. It is only there when the board's own voice has no clip for the text. The first press asks before it downloads her, about 40 MB. If she reads a word wrong, «درست نخوند؟» takes vowel marks for the reading only.
- **Recording:** while it records, an arrow points at «تموم شد», the one button that ends it. «ذخیره» waits until then, so a recording is never lost.
- **Keyboard:** Farsi letters with word suggestions. Settings has an alphabetical layout with wider keys, and shows what each one looks like.
- **«تنظیمات بیشتر»:** pictures on or off, one color or a color for each category, bigger buttons, moving on by itself, saying each word, «شما», and English under the words.

Bigger buttons mean fewer on a page. A sample under the choice shows the size, and the steps, the categories, the row that is always there and the settings grow too. For one size, a button is always in the same place.

### How Mana works

She is two small models from [tiny-ava](https://github.com/mallahyari/tiny-ava): one reads Farsi text as sounds, and one speaks them. ONNX Runtime Web runs both in the browser. All of it is in `public/mana/`, with the credits and licenses in its `LICENSE.md`. The credit line under «درباره» has to stay.

- `src/mana/reading.ts` turns text into sounds. `fixes.ts` is the list of words she is known to misread. Add one there when you hear a mistake. It gives the reader a few words at a time and checks that each one came out, because the reader can lose a word, or the «ن» of a verb, in long and repetitive texts. A word that stays wrong ends the sentence with `NotSure`.
- `src/mana/worker.ts` runs the models beside the app, so the board never freezes.
- `src/lib/mana.ts` downloads her into a database of her own, `farsi-aac-mana`, and lets go of her memory after a minute without use. For sentences, only the newest one counts, and the last ten are kept.
- `src/lib/speech.ts` decides when she speaks. `prepareMessage` has her make a sentence while the person pauses.
- The finished sound of a card is saved like a recording. The card also remembers the text it was made for (`made`), and a changed text drops it.

Her recordings are released as CC0, but their page also says "research and development". Ask the authors of Mana-TTS before the app is launched.

## Make the voice

The app has places for 2,723 clips: every word, phrase and verb form. You make them once, on your own computer, with your own free Gemini key. The key never goes into the app.

1. Get a key at [Google AI Studio](https://aistudio.google.com/apikey). Use a project with no billing, so it can't cost anything. You must be 18 or older.
2. Make a file called `.env` next to this README, with one line: `GEMINI_API_KEY=your key`. Git ignores it. Don't send the key to anyone.
3. Run these:

```bash
npm run voice sample    # the same 24 clips in three voices, one request each
npm run voice review    # opens a page to listen, compare and choose a voice
npm run voice make      # makes the rest, the most useful clips first
```

When the free requests for the day run out, `make` stops. Run it again after midnight Pacific time and it carries on. `npm run voice` shows how far it is.

**The names.** The 240 clips of the first names come after everything on the board: 6 more requests. «هستی» needs none, because the board has it already.

**Check the clips.** On the review page, press Space to play the list and B on any clip that sounds wrong. **Fix** lets you change how the voice reads a word, use your own recording, or both. `npm run voice make` then remakes only the bad ones. The app never plays a clip that is marked bad.

**Hear it in the app.** Run `npm run dev`. New clips are picked up right away.

**Other voices.** `npm run voice voices` lists the voices that Google made for Farsi. `npm run voice sample NAME` tries any voice.

### How it works

- One request holds 40 clips with a pause after each, because the free plan allows few requests a day. `voice/cut.ts` cuts the recording apart and checks each piece against its text. If a word seems to be missing or said twice, it saves nothing from that recording and tries a smaller one. The refused recording stays in `voice/work/refused`. The next `npm run voice make` cuts it again first, in case the cutting has improved, and saves any clip that is still missing.
- `voice/say.json` holds the vowel marks that tell look-alikes apart, like «نَرَم» (that I don't go) and «نرم» (soft). Only the voice sees them.
- `voice/takes.json` remembers what each clip says, who made it and whether you heard it. If you correct a word in `words.json`, its clip is made again.
- `src/data/voice.json` is the list of clips the app may play. The voice maker writes it, so don't edit it.
- `voice/settings.json` has the voice, the style, the number of clips in a request and the wait between requests.

### What Google's terms say

Read on December 27, 2026, in the version dated April 28, 2026. This isn't legal advice.

- You must be 18 to use the API, and it can't be part of an app that is aimed at under-18s or likely to be used by them. This app never calls it. The terms I read don't say whether shipping finished recordings counts, so check that before launch.
- Google says it doesn't claim to own what the API makes. You are responsible for how it is used.
- On the free plan, Google may use the text and the recordings to improve its products.
- Don't present the voice as a real person's recording. Say in the credits that it was made with AI.

## Where the names come from

The list has names of women, men and both, and the app doesn't say which is which. It was put together on December 29, 2026 from:

- [the 100 most common names of girls](https://tedsa.com/%DB%B1%DB%B2%DB%B5-%D9%BE%D8%B1%D8%B7%D8%B1%D9%81%D8%AF%D8%A7%D8%B1%D8%AA%D8%B1%DB%8C%D9%86-%D8%A7%D8%B3%D9%85-%D8%AF%D8%AE%D8%AA%D8%B1-%D8%AF%D8%B1-%D8%A7%DB%8C%D8%B1%D8%A7%D9%86-%D8%A7%D8%B2-%DB%B1.html) from 1297 to 1380, for older people
- [the 50 most common names of girls and of boys](https://rahmat14.blogfa.com/post/2523/%D9%81%D8%B1%D8%A7%D9%88%D8%A7%D9%86%D9%8A-50-%D9%86%D8%A7%D9%85-%D8%A7%D9%88%D9%84-%D9%86%D9%88%D8%B2%D8%A7%D8%AF%D8%A7%D9%86-%D9%BE%D8%B3%D8%B1-%D9%88-%D8%AF%D8%AE%D8%AA%D8%B1-%D8%A7%DB%8C%D8%B1%D8%A7%D9%86%DB%8C-%28-%D8%AC%D8%AF%D9%88%D9%84%29-) born in 1391, for younger people
- [the ten most common names of men](https://www.mehrnews.com/news/6583554/%D9%BE%D8%B1%D8%AA%DA%A9%D8%B1%D8%A7%D8%B1%D8%AA%D8%B1%DB%8C%D9%86-%D9%86%D8%A7%D9%85-%D9%85%D8%B1%D8%AF%D8%A7%D9%86-%D8%AF%D8%B1-%D8%A7%DB%8C%D8%B1%D8%A7%D9%86-%D8%A7%D8%B9%D9%84%D8%A7%D9%85-%D8%B4%D8%AF) since 1297

All three say that their numbers are from Iran's civil registry. The registry's own site wasn't read. Names that are hardly given any more were left out. A few newer names came from name sites that give no numbers. Some well-known names, most of them of older men and names that women and men share, were added without a list to go by, and nobody has checked those yet.

## Where things are

| Path | What it does |
| --- | --- |
| `src/components/SettingsPanel.tsx` | «تنظیمات بیشتر» |
| `src/components/AboutPanel.tsx` | «درباره»: who makes the app, what it is, and the credits that the licenses ask for. The first is `aboutMe` and the two after it in `src/lib/texts.ts`, the second `src/data/about.ts` |
| `src/data/words.json` | Every word, phrase, position and verb form |
| `src/data/names.json` | The first names to pick from. Each line is one name, so a name is easy to correct, add or take out. `also` holds other spellings. Keep the `id` when you correct one |
| `src/data/categories.ts` | The steps, the categories and their colors, and what each one shows |
| `src/data/phraseFilters.ts` | The filters of «جمله‌ها», and which phrases are in each |
| `src/data/feelings.ts`, `src/data/answers.ts` | The feelings with their groups and meanings, and the answers about energy and body |
| `src/components/Feelings.tsx`, `src/components/Bubbles.tsx`, `src/lib/bubbleMap.ts` | «حس من», its bubbles, and where each bubble is |
| `src/data/pictures.json` | Which picture goes with which word |
| `src/data/board.ts` | Loads both files and gives them types |
| `src/lib/grammar.ts` | Picks the verb form, and what the verb forms do |
| `src/lib/message.ts` | Add, change, delete, clear and bring back |
| `src/lib/history.ts` | What was said and written, and when, and the feelings from before |
| `src/lib/social.ts` | The channel's pages on YouTube, Instagram, TikTok and Telegram, for the icons at the top of «تنظیمات». Each opens in a new tab. `contact` is how to reach the admin, in «درباره» |
| `src/lib/guide.ts` | The steps of the guide, and when the first page shows |
| `src/lib/arrows.ts` | Moves between buttons with the arrow keys |
| `src/lib/useWheelPages.ts` | Makes one turn of a wheel one page |
| `src/lib/useHold.ts` | Tells a finger that rests from a press and a swipe |
| `src/lib/useMotion.ts`, `src/lib/motion.ts` | Asks an iPhone for motion, and listens for shakes and tilts |
| `src/lib/shake.ts`, `src/lib/tilt.ts` | Tell a shake, and a tilt, from everything else |
| `src/lib/pop.ts` | The words that pop away after a shake or a tilt |
| `src/lib/otherForms.ts` | Which words have something to show when they are held |
| `src/lib/useAboveKeyboard.ts` | Keeps the message above a phone's own keyboard |
| `src/lib/theme.ts` | Turns the dark mode on and off |
| `src/lib/speech.ts` | Decides what speaks: the clips, the device's voice, or neither |
| `src/lib/player.ts` | Loads and plays the clips |
| `src/lib/clips.ts` | The name of every clip |
| `public/voice/` | The clips |
| `voice/` | The voice maker. It never goes into the app |
| `src/sw.ts` | The service worker: saves the app's files, so it opens without internet |
| `src/lib/appFiles.ts` | Starts the service worker, and decides when a new version opens |
| `src/components/UpdateRow.tsx` | The update button |
| `src/lib/voices.ts` | Which voices are saved on the device, and the download |
| `src/lib/voiceStore.ts` | The saved voices themselves |
| `src/lib/mana.ts`, `src/mana/`, `public/mana/` | Mana, the voice for words with no clip, names and own cards |
| `src/lib/packs.ts`, `scripts/voice-packs.ts` | The packs that make the download quick |
| `public/icons/` | The app's icon, with «گویا» drawn as shapes, so it needs no font. The PNG files are made from `icon.svg`, and `icon-tab.svg` is for browser tabs, where the whole word is too small to read |
| `src/lib/storage.ts` | Saves the message and settings on the device |
| `src/lib/personal.ts` | Own buttons and the name, and which places are free |
| `src/lib/media.ts` | Saves photos and recordings in the browser's database (IndexedDB, opened by `database.ts`) |
| `src/lib/recorder.ts` | Records a voice and turns it into a WAV that every browser can play |
| `src/lib/typing.ts` | Finds clips for typed text, and suggests words |
| `src/lib/pages.ts` | Cuts a category into pages, for each button size |
| `src/components/` | What you see |
| `public/symbols/` | The pictures, with their credits in `LICENSE.md` |

## Common changes

**Correct a word.** Edit `label` (what the button shows) and `spoken` (what the voice says) in `words.json`. For a verb, also edit its forms under `verbs`. Don't change positions in `words.json` later: the pages follow them, and people remember where a button is. Don't put new words in columns 6 to 10 of a folder either: people's own buttons are saved there.

**Add a category.** Give it a page under `folders` in `words.json`, with a `position` that no other page has (row 9 is free for that, because the board doesn't use it), and its words the name of that page as `folder`. Then add it to `categories` and `whatCategories` in `categories.ts`, with a hue that no other one has. Put it last, so that the others stay where people know them, and check the page of «چی؟ / کجا؟» on a small phone.

**Change a picture.** Put an SVG in `public/symbols/` and name it in `pictures.json`. Besides `file`, a word can have a `glyph` (a big character) or a `swatch` (a color). With no entry, the button shows only the word, which is better than a misleading picture. The entries that start with `urgent-` are for «فوری» only.

## How verbs work

A verb button shows the "I" form. When it is pressed, the app picks a form:

1. **Person:** the last pronoun since the last verb. A pronoun after a preposition («با تو») or before «رو» isn't doing the action, so it is skipped. With no pronoun, it's "I".
2. **After «می‌خوام» and similar words:** the next verb takes the form that follows them, and keeps the same person: «تو می‌خوای بری». The list is `layout.verb_rules.that_form_after` in `words.json`. «چون» and «ولی» end this. So does the same verb again, or a pronoun for the same person, because that is a new sentence: «من بیرون می‌خوام من جای ساکت می‌خوام». Someone else can still be part of it: «می‌خوام تو بری».
3. **By hand:** hold a verb on a phone. Or use the two buttons over the message: the first turns the last verb into its opposite, and «شکل‌های دیگه» has the normal form, the past, after "want", telling someone, and other people.

The app never reorders what the person pressed.

## How the app speaks

1. If every word has a clip, it plays them in order with short pauses. A ready-made phrase is one clip, so it sounds natural.
2. If any clip is missing, Mana says the whole sentence, so the voice never changes halfway. She has to be on the device, and nothing downloads her by itself.
3. Without her, or if she isn't sure of a word, the device's own Farsi voice says it.
4. If the device has no Farsi voice, the app says nothing and names the missing word. Half a sentence could mean the opposite, for example without its «نه».

Typed text and own buttons work the same way. A recording comes first. Without one, `typing.ts` looks for clips that say the same words, so many typed sentences work on a phone with no Farsi voice. A few everyday words that are read in two ways, like «بده», are left to Mana or the device's voice, because the clip could say the wrong one. The list is `readTwoWays`.

«بگو» becomes «توقف» while a message is read, and while Mana gets ready. Pressing any word also stops it. A sentence that still waits for Mana is dropped when the message changes or the page goes out of sight, so an old one never speaks late.

## Known limits

- Clips joined into a sentence sound less smooth than a ready-made phrase.
- A noun doesn't change the verb: «مامان» then «میاد» needs «شکل‌های دیگه». «مامان می‌خوام» can mean "I want Mom", so the app doesn't guess.
- «من و تو» doesn't become "we" by itself.
- The app never makes a backup by itself. If the browser's data is cleared, or the app is removed from an iPhone's Home Screen, everything since the last backup file is gone. Browsers can also clear the data of a page that isn't used for a while. An app on the Home Screen is safer.
- The keyboard adds and deletes at the end of the text only.
- Typing a pronoun doesn't change the next verb button. Pressing its button does.

## Versions

[CHANGELOG.md](CHANGELOG.md) says what's new in each version. [RELEASING.md](RELEASING.md) has the steps for the next one.

## Next phases

- **6, test and launch:** try everything on real phones, above all in Safari and from the Home Screen, and have a speech therapist look at the board.

Never put a Gemini key in this app. Anything in a web page can be read by everyone who opens it.
