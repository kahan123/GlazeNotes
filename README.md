# GlazeNotes

Notes you can ask. Find a note by what it is about, and get answers quoted from your own writing.

**Try it:** https://glazenotes-app.vercel.app (no account needed; the demo runs entirely in your browser)

## What it does

- **Search by meaning.** Ranking is BM25 over title, tags and body with stemming, typo tolerance and a map of related ideas, so "gym" finds the note about squats. Results appear as you type, without a request.
- **Ask your notes.** The best passages are found first, then a model may only answer from those, with a numbered link to each source. Without an AI key the same question returns the passages word for word.
- **A block editor.** Headings, lists, checklists, code and tables with `/`. Every note saves by itself, also when you leave in the middle of a word.
- **An assistant per note.** Summaries, tasks, a quiz, or any question. The conversation is kept with the note.
- **Shelves.** Give a subject a colour and drag notes onto it.
- **Share and leave.** A public link per note. Copies as Word, PDF, Markdown or plain text.
- **Keyboard.** `N` new note, `Ctrl K` jump anywhere, `Ctrl S` save now. Light and dark, phone to desktop, reduced motion respected.

## How it is built

| Part | What it is |
| --- | --- |
| `Frontend/` | React 19, Vite, BlockNote, GSAP (Flip for the moving shelf). Heavy screens are loaded on demand |
| `Frontend/src/lib/search.js` | The ranking, passages and related notes. No dependencies |
| `Frontend/src/lib/demo.js` | The whole API again, in the browser, for the demo. It plugs into axios as an adapter, so no screen knows the difference |
| `Backend/` | Express 5, MongoDB (Mongoose), JWT |
| `Backend/lib/ai.js` | Gemini or Groq, whichever key is set. No key or a failed call falls back to the local engine |

```
question ─► passages() over your notes ─► model (only sees those passages) ─► answer with [1] [2]
                      └────────────── no key, or it failed ─────────────────► the passages themselves
```

## Safety

- Only named fields of the right type can be written; every query is limited to the signed-in person.
- Shared notes are cleaned with DOMPurify, and replies are built as elements, never as HTML strings.
- Google tokens are accepted only if they were issued for this app.
- Requests are limited per visitor, more strictly for sign-in and AI.

## Run it

```bash
cd Backend  && npm install && cp .env.example .env && npm run dev   # needs MongoDB
cd Frontend && npm install && npm run dev                           # works alone too, as the demo
```

Set `VITE_API_BASE_URL` (for example `http://localhost:5000/api`) in `Frontend/.env` to use the API.

```bash
cd Frontend && npm test   # ranking, passages, tasks
cd Backend  && npm test   # the API against a throwaway local database
```

Made by [Kahan Sanghani](https://kahan-sanghani.me).
