# Farsi AAC board

A right-to-left communication board for Farsi speakers who are non-speaking or minimally speaking. React, Vite and TypeScript, with no server and no database: messages and settings stay on the person's device.

This is phase 4: the working board, a recorded voice, and everything that lets a person make the board their own. No speech therapist has reviewed it yet.

## Run it

You need Node 22.18 or newer.

```bash
npm install
npm run dev      # open the address it prints
npm test         # grammar, word list, button, keyboard and voice tests
npm run build    # makes dist/
```

To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the "Network" address. Recording a voice doesn't work there: browsers allow the microphone only on `localhost` and on `https` pages.

## Make it personal

Everything here is saved in the person's own browser and sent nowhere.

- **Own buttons:** open a folder and press «دکمه اضافه کن», or use the first button in settings. A button has a text, and if you like a longer sentence to say, a photo or one of the board's drawings, and a recording.
- **Favorites (the star):** a page for the words and messages a person uses most. If the message bar has something in it, an empty place offers to keep exactly that.
- **Interests:** an empty folder for whatever the person loves.
- **Name:** set it in settings and «من … هستم» says it.
- **Keyboard:** Farsi letters with word suggestions. Settings has an alphabetical layout with wider keys.
- **Button size:** bigger buttons show fewer columns at a time. Rows and columns keep their order.

Own buttons go only in places that are free, and nothing on the board ever moves by itself.

## Make the voice

The app has places for 2,705 clips: every word, phrase and verb form. You make them once, on your own computer, with your own free Gemini key. The key never goes into the app.

1. Get a key at [Google AI Studio](https://aistudio.google.com/apikey). Use a project with no billing, so it can't cost anything. You must be 18 or older.
2. Make a file called `.env` next to this README, with one line: `GEMINI_API_KEY=your key`. Git ignores it. Don't send the key to anyone.
3. Run these:

```bash
npm run voice sample    # the same 24 clips in three voices, one request each
npm run voice review    # opens a page to listen, compare and choose a voice
npm run voice make      # makes the rest, the most useful clips first
```

When the free requests for the day run out, `make` stops. Run it again after midnight Pacific time and it carries on. `npm run voice` shows how far it is.

**Check the clips.** On the review page, press Space to play the list and B on any clip that sounds wrong. **Fix** lets you change how the voice reads a word, use your own recording, or both. `npm run voice make` then remakes only the bad ones. The app never plays a clip that is marked bad.

**Hear it in the app.** Run `npm run dev`. New clips are picked up right away.

**Other voices.** `npm run voice voices` lists the voices that Google made for Farsi. `npm run voice sample NAME` tries any voice.

### How it works

- One request holds 40 clips with a pause after each, because the free plan allows few requests a day. `voice/cut.ts` cuts the recording apart and checks each piece against its text. If a word seems to be missing or said twice, it saves nothing from that recording and tries a smaller one. The refused recording stays in `voice/work/refused`.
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

## Where things are

| Path | What it does |
| --- | --- |
| `src/data/words.json` | Every word, phrase, position and verb form |
| `src/data/pictures.json` | Which picture goes with which word |
| `src/data/board.ts` | Loads both files and gives them types |
| `src/lib/grammar.ts` | Picks the verb form, and what the five strip buttons do |
| `src/lib/message.ts` | Add, change, delete, clear and bring back |
| `src/lib/speech.ts` | Decides what speaks: the clips, the device's voice, or neither |
| `src/lib/player.ts` | Loads and plays the clips |
| `src/lib/clips.ts` | The name of every clip |
| `public/voice/` | The clips |
| `voice/` | The voice maker. It never goes into the app |
| `src/lib/storage.ts` | Saves the message and settings on the device |
| `src/lib/personal.ts` | Own buttons, favorites and the name, and which places are free |
| `src/lib/media.ts` | Saves photos and recordings in the browser's database (IndexedDB) |
| `src/lib/recorder.ts` | Records a voice and turns it into a WAV that every browser can play |
| `src/lib/typing.ts` | Finds clips for typed text, and suggests words |
| `src/lib/screens.ts` | How many columns show at each button size |
| `src/components/` | What you see |
| `public/symbols/` | The pictures, with their credits in `LICENSE.md` |

## Common changes

**Correct a word.** Edit `label` (what the button shows) and `spoken` (what the voice says) in `words.json`. For a verb, also edit its forms under `verbs`. Don't move words to new positions: people remember where a button is. Don't put new words in columns 6 to 10 of a folder either: people's own buttons are there.

**Change a picture.** Put an SVG in `public/symbols/` and name it in `pictures.json`. Besides `file`, a word can have a `glyph` (a big character) or a `swatch` (a color). With no entry, the button shows only the word, which is better than a misleading picture.

## How verbs work

A verb button shows the "I" form. When it is pressed, the app picks a form:

1. **Person:** the last pronoun since the last verb. A pronoun after a preposition («با تو») or before «رو» isn't doing the action, so it is skipped. With no pronoun, it's "I".
2. **After «می‌خوام» and similar words:** the next verb takes the form that follows them, and keeps the same person: «تو می‌خوای بری». The list is `layout.verb_rules.that_form_after` in `words.json`. «چون» and «ولی» end this.
3. **The strip:** not, past, after "want", telling someone, and other people. It always changes the last verb, which is underlined in the message.

The app never reorders what the person pressed.

## How the app speaks

1. If every word has a clip, it plays them in order with short pauses. A ready-made phrase is one clip, so it sounds natural.
2. If any clip is missing, the device's own Farsi voice says the whole sentence, so the voice never changes halfway.
3. If the device has no Farsi voice, the app says nothing and names the missing word. Half a sentence could mean the opposite, for example without its «نه».

Typed text and own buttons work the same way. A recording comes first. Without one, `typing.ts` looks for clips that say the same words, so many typed sentences work on a phone with no Farsi voice. A few everyday words that are read in two ways, like «بده», are left to the device's voice, because the clip could say the wrong one. The list is `readTwoWays`.

«بگو» becomes «توقف» while a message is read. Pressing any word also stops it.

## Known limits

- Clips joined into a sentence sound less smooth than a ready-made phrase.
- A noun doesn't change the verb: «مامان» then «میاد» needs the "other people" button. «مامان می‌خوام» can mean "I want Mom", so the app doesn't guess.
- «من و تو» doesn't become "we" by itself.
- There is no backup yet. If the browser's data is cleared, the person's own buttons, photos and recordings are gone. Browsers can also clear the data of a page that isn't used for a while.
- The keyboard adds and deletes at the end of the text only.
- Typing a pronoun doesn't change the next verb button. Pressing its button does.

## Next phases

- **5, backup:** everything a person made is one localStorage entry (`farsi-aac:personal`) and the `media` store in IndexedDB. A backup file needs both. The entry names photos and recordings by their key.
- **5, offline and home screen:** add `vite-plugin-pwa`. A full voice is about 17 MB, so store clips as they are used, or ask first.

Never put a Gemini key in this app. Anything in a web page can be read by everyone who opens it.
