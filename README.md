# Palabras

A small web app to learn Spanish vocabulary in context.

It shows a Spanish sentence with one word highlighted. You type what the word means in French, reveal the answer, and judge yourself. Spaced repetition brings back the words you miss more often.

The app runs in the browser, works offline, and can be installed on a phone. Progress is stored only on the device.

## Development

Requires Node.js.

```sh
npm install
npm run dev     # start a local server
npm test        # run the tests
npm run build   # build for production
```

## Data

The vocabulary and sentences live in [`data/`](data/). To rebuild them from the sources
(needs the `bzip2` command; downloads about 300 MB into `.cache/`):

```sh
npm run build-data
```

## Data credits

- **Meanings**: [French Wiktionary](https://fr.wiktionary.org) contributors, via the
  [kaikki.org](https://kaikki.org/frwiktionary/) extraction by wiktextract. CC BY-SA 4.0.
- **Sentences**: [Tatoeba](https://tatoeba.org) contributors. CC BY 2.0 FR. Each sentence
  keeps its Tatoeba ID and author.
- **Word frequencies**: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit
  Dave, built from [OpenSubtitles](http://www.opensubtitles.org). CC BY-SA 4.0.

## License

The code is released under the [MIT License](LICENSE).
The data in `data/` is released under [CC BY-SA 4.0](data/LICENSE).
