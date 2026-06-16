# Cambridge Study Assistant

An AI study assistant for **Cambridge IGCSE / O Level / AS & A Level** students.
Solve multiple-choice questions, get exam-style worked answers, generate
revision notes from PDFs, and build flashcards and quizzes — all powered by
**your own OpenAI or Groq API key**.

Built with Next.js 14 (App Router) + TypeScript, Tailwind CSS, shadcn-style
components, KaTeX for maths/science rendering, and an OpenAI-compatible AI layer
that works with both OpenAI and Groq.

---

## Quick start

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>, click **Settings** (top-right), pick a
provider, paste an API key, and hit **Run test**.

To build for production:

```bash
npm run build
npm start
```

---

## Adding an API key

You can supply a key in **two** ways (the in-app key wins if both are present):

### 1. In the app (recommended for local use)
Open **Settings**, choose **OpenAI** or **Groq**, paste your key, and click
**Run test**. The key is stored only in your browser's `localStorage` and is
sent only to the provider you choose, via this app's own `/api/*` routes. It is
**never** bundled into client-side JavaScript.

- OpenAI keys: <https://platform.openai.com/api-keys>
- Groq keys: <https://console.groq.com/keys>

### 2. Via environment variables (optional fallback)
Copy `.env.example` to `.env.local` and fill in either key:

```bash
OPENAI_API_KEY=sk-...
GROQ_API_KEY=gsk_...
```

If the Settings key is blank, the matching env var is used automatically.

---

## Recommended models

The app calls the **Chat Completions** API, which both providers expose in an
OpenAI-compatible form — only the `baseURL` differs (`lib/ai.ts`).

| Task            | OpenAI default | Groq default                              |
| --------------- | -------------- | ----------------------------------------- |
| Text            | `gpt-4o-mini`  | `llama-3.3-70b-versatile`                 |
| Vision (images) | `gpt-4o-mini`  | `meta-llama/llama-4-scout-17b-16e-instruct` |

You can override either model in **Settings**.

> **Important — Groq vision:** Groq's text models (e.g.
> `llama-3.3-70b-versatile`) **cannot** read images. For image tasks (MCQ from a
> photo, asking about a diagram) Groq needs a **vision-capable** model such as
> `meta-llama/llama-4-scout-17b-16e-instruct`. If you select a text-only Groq
> model and attach an image, the app shows a clear message telling you to switch
> the vision model or use OpenAI. OpenAI's `gpt-4o-mini` handles both text and
> vision.
>
> Model availability changes over time — check the current lists
> (<https://platform.openai.com/docs/models>, <https://console.groq.com/docs/models>)
> and override the model names in Settings if needed.

---

## Features

- **MCQ Solver** — upload images/PDFs or paste questions; get the correct
  option, a justification, a step-by-step explanation, and a confidence level
  (High/Medium/Low). Math/chemistry rendered with KaTeX. Save to history.
- **Ask a Question** — exam-style worked answers with image support and
  follow-up messages (the full thread is sent to the model each turn).
- **Notes Generator** — upload a PDF (chapter/past paper); text is extracted
  server-side, chunked if long, and turned into clean Markdown notes. Pick
  Brief / Standard / Detailed and an optional subject. Copy, download `.md`, or
  save.
- **Flashcards** — turn notes or any text into Q→A cards with a flip animation
  and a keyboard-friendly review stepper.
- **Practice Quiz** — generate fresh MCQs from a PDF or notes, attempt them, and
  get auto-graded with explanations and a score.
- **History** — search, view and delete everything you've saved (stored in
  `localStorage`).
- **Dark mode** — toggle in the top bar, persisted.

---

## Project structure

```
app/
  (app)/                 # pages share the sidebar/topbar shell
    page.tsx             # dashboard
    mcq/ ask/ notes/ flashcards/ quiz/ history/ settings/
  api/                   # server route handlers (keys never reach the client)
    solve-mcq/ ask/ notes/ quiz/ flashcards/ test-connection/
components/              # UI primitives (shadcn-style) + feature components
lib/
  ai.ts                  # OpenAI/Groq abstraction (server-only)
  pdf.ts                 # server-side PDF text extraction + chunking
  storage.ts             # typed localStorage wrapper (settings + history)
  client-api.ts          # client → /api helpers (attach provider/key/models)
  types.ts               # shared types + provider defaults
```

---

## How the AI layer works

`lib/ai.ts` exports a single `chat({ provider, apiKey, model, messages })`
function. It instantiates the official `openai` SDK with the provider's
`baseURL` and returns the response text. Images are sent as base64 data URLs in
the OpenAI vision message format. The module is marked `server-only`, so it can
never be imported into a client bundle.

Each `/api/*` route receives the provider + key + model from the request body
(or `FormData` for file uploads), calls `lib/ai.ts`, and returns JSON. The key
is read from `localStorage` on the client at call time and sent only to these
routes.

---

## Known limitations

- **Scanned / image-only PDFs** have no extractable text. The Notes and Quiz
  tools need a *text-based* PDF; for a scanned page, use the MCQ or Ask tools
  with an **image** and a vision model instead.
- **Verify AI answers.** The assistant can be wrong — always double-check,
  especially **Low-confidence** MCQ answers and generated quiz questions, against
  your syllabus and mark schemes.
- **No accounts / no database.** All data lives in your browser's
  `localStorage`; clearing site data removes your history and settings.
- **Costs** are billed to your own provider account, per their token pricing.
- Very long PDFs are summarised in capped chunks to stay within model limits, so
  extremely large documents may be partially condensed.

---

## Commands

```bash
npm install      # install dependencies
npm run dev      # start the dev server at http://localhost:3000
npm run build    # production build (type-checks + lints)
npm start        # serve the production build
npm run lint     # run ESLint
```
