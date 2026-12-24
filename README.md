# GlazeNotes

Notes you can ask. Search by what a note means, and let GlazeAI answer from your own writing.

**Try it:** https://glazenotes-app.vercel.app ("Look around first" opens it with sample notes, no account needed)

## What it does

- **Accounts.** Email and password, Google, or a guest who can keep their notes by signing up later.
- **Search by meaning.** "Exercise" finds the note about squats. Word matches count too.
- **GlazeAI on every note.** Ask, summarise, quiz yourself. Answers appear while they are written, and the conversation stays with the note.
- **Ask all your notes.** The answer shows which notes it came from, and each source opens that note.
- **Rewrite a selection.** Improve, shorten, expand, translate, make a list. Compare first, then replace or put below.
- **A block editor.** Headings, lists, checklists, code and tables with `/`. Saves by itself.
- **Workspaces, tags, bookmarks and a bin** you can undo from.
- **Share and export.** A public link per note, or Word, PDF, Markdown and text.
- **Ctrl K** goes anywhere. Light and dark, phone to desktop.

## How it is built

| Part | What it is |
| --- | --- |
| `Frontend/` | React 19, Vite, BlockNote, GSAP |
| `Backend/` | Node, Express 5, PostgreSQL (Neon), JWT, bcrypt |
| `Backend/lib/ai.js` | Gemini: streaming answers and embeddings, with a second model and key to fall back on |
| `Backend/lib/find.js` | Search: word score plus embedding distance |
| `Backend/lib/engine.js` | A small engine that answers from your notes when no AI key is set |

```
question ─► embedding ─► closest notes ─► Gemini (sees only those notes) ─► answer, streamed, with [1] [2]
```

**Why the search compares against the average.** Any two texts are a little alike (about 0.65), so a fixed limit lets unrelated notes through. A note counts as a match only when it stands clearly above the average of the others.

## Safety

- Every query is parameterised and limited to the signed-in person.
- Shared notes are cleaned with DOMPurify. AI replies are built as elements, never as HTML strings.
- Google tokens are accepted only if they were issued for this app.
- Requests are limited per visitor, more strictly for sign-in and AI.

## Run it

```bash
cd Backend  && npm install && cp .env.example .env && npm run dev   # without DATABASE_URL it uses a Postgres in memory
cd Frontend && npm install && npm run dev
```

```bash
cd Backend && npm test   # the whole API against a throwaway Postgres
```

Made by [Kahan Sanghani](https://kahan-sanghani.me).
