# Mana, the voice for words with no clip, names and own cards

None of these files were made for this app. They are free to use, also in a public app, with these credits.

| File | What it is | From | License |
| :-- | :-- | :-- | :-- |
| `voice.onnx` | Turns sounds into speech | [tiny-ava v2](https://github.com/mallahyari/tiny-ava) by Mehdi Allahyari / OncillaAI, voice "mana" | CC BY 4.0 |
| `reader-1.onnx`, `reader-2.onnx` | Read Farsi text as sounds | [persian-g2p-tiny](https://huggingface.co/mehdi-hf/persian-g2p-tiny) by the same author | MIT |
| `ort*` | Run the two above in a browser | [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.20.1, Microsoft | MIT |

**Changed:** the numbers in `voice.onnx` are stored in half precision, so it is 20 MB instead of 36.

**Credit that has to stay in the app:** "Powered by tiny-ava (Mehdi Allahyari / OncillaAI)", with a link.

**The recordings behind the voice** are [Mana-TTS](https://github.com/MahtaFetrat/ManaTTS-Persian-Speech-Dataset), read for Nasl-e-Mana magazine and released as CC0. The same page also says that they are for research and development. Ask its authors before the app is launched.

`src/mana/` is adapted from the tiny-ava browser demo (Apache-2.0).
