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
Open **Settings**, choose **OpenAI**, **Google Gemini** or **Groq**, paste your
key, and click **Run test**. The key is stored only in your browser's
`localStorage` and is sent only to the provider you choose, via this app's own
`/api/*` routes. It is **never** bundled into client-side JavaScript.

- OpenAI keys: <https://platform.openai.com/api-keys>
- **Google Gemini keys (free, no credit card):** <https://aistudio.google.com/apikey>
- Groq keys: <https://console.groq.com/keys>

> **Getting a free Gemini key:** go to <https://aistudio.google.com/apikey>,
> sign in with a Google account, click **Create API key**, and copy it. No
> billing setup is required. Note that on Google's free tier, prompts may be used
> to improve their models, so avoid sending sensitive data.

### 2. Via environment variables (optional fallback)
Copy `.env.example` to `.env.local` and fill in any key:

```bash
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=AIza...
GROQ_API_KEY=gsk_...
```

If the Settings key is blank, the matching env var is used automatically.

---

## Providers at a glance

| Provider          | Cost            | Reads images / PDFs | Image generation | Notes                          |
| ----------------- | --------------- | ------------------- | ---------------- | ------------------------------ |
| **Google Gemini** | Free tier       | ✅ Yes (native)      | ✅ Yes            | Best free option for images    |
| **OpenAI**        | Paid            | ✅ Yes               | ✅ Yes            | Reliable, paid per token       |
| **Groq**          | Free, very fast | ⚠️ Text-only default | ❌ No             | Fastest for text-only tasks    |

One-line summary: **Gemini** (free, reads images/PDFs) vs **Groq** (free, fast,
text-only) vs **OpenAI** (paid, reads images).

## Recommended models

The app calls the **Chat Completions** API, which all three providers expose in
an OpenAI-compatible form — only the `baseURL` differs (`lib/ai.ts`).

| Task            | OpenAI        | Google Gemini      | Groq                                        |
| --------------- | ------------- | ------------------ | ------------------------------------------- |
| Text            | `gpt-4o-mini` | `gemini-2.5-flash` | `llama-3.3-70b-versatile`                   |
| Vision (images) | `gpt-4o-mini` | `gemini-2.5-flash` | `meta-llama/llama-4-scout-17b-16e-instruct` |
| Image creation  | `gpt-image-1` | `gemini-2.5-flash-image` | _not supported_              |

You can override the text/vision models in **Settings**.

> **Vision routing:** For image tasks (MCQ from a photo, asking about a diagram,
> image creation in the Assistant), **Google Gemini is the recommended default —
> it's free and reads images natively.** OpenAI also works. Groq's free default
> models are **text-only**: if you attach an image while on Groq, the app shows a
> clear inline message telling you to switch to Gemini or OpenAI (it never fails
> silently). You can still pick a Groq vision model
> (`meta-llama/llama-4-scout-17b-16e-instruct`) manually in Settings.
>
> Model availability changes over time — check the current lists
> (<https://platform.openai.com/docs/models>, <https://ai.google.dev/gemini-api/docs/models>,
> <https://console.groq.com/docs/models>) and override the model names in
> Settings if needed.

---

## Features

- **MCQ Solver** — upload images/PDFs or paste questions; get the correct
  option, a justification, a step-by-step explanation, and a confidence level
  (High/Medium/Low). Math/chemistry rendered with KaTeX. Save to history.
- **Ask a Question** — exam-style worked answers with image support and
  follow-up messages (the full thread is sent to the model each turn).
- **AI Assistant** — a general-purpose chat assistant (like Claude/ChatGPT) with
  **streaming** responses, image attachments, and an **Image creation** mode. The
  conversation is saved on your device. Image generation offers two engines:
  - **Free (Flux)** — via [Pollinations.AI](https://pollinations.ai), no API key
    or billing required. This is the default and works on any provider.
  - **Provider (paid)** — OpenAI `gpt-image-1` or Gemini `gemini-2.5-flash-image`,
    higher quality but billed to your account (Gemini's free tier does **not**
    include image generation).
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
