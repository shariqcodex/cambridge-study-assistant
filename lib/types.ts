// Shared types used across client and server.

export type Provider = "openai" | "groq";

export interface AppSettings {
  provider: Provider;
  apiKey: string;
  // Optional model override. Empty string => use provider default.
  model: string;
  visionModel: string;
}

export const PROVIDER_DEFAULTS: Record<
  Provider,
  { label: string; textModel: string; visionModel: string; supportsVision: boolean }
> = {
  openai: {
    label: "OpenAI",
    textModel: "gpt-4o-mini",
    visionModel: "gpt-4o-mini",
    supportsVision: true,
  },
  groq: {
    label: "Groq",
    textModel: "llama-3.3-70b-versatile",
    // Llama 4 Scout is multimodal on Groq; the text default cannot do vision.
    visionModel: "meta-llama/llama-4-scout-17b-16e-instruct",
    supportsVision: true,
  },
};

// --- AI message shapes (OpenAI-compatible) ---
export type ChatRole = "system" | "user" | "assistant";

export interface ChatTextPart {
  type: "text";
  text: string;
}
export interface ChatImagePart {
  type: "image_url";
  image_url: { url: string };
}
export type ChatContent = string | (ChatTextPart | ChatImagePart)[];

export interface ChatMessage {
  role: ChatRole;
  content: ChatContent;
}

// --- Feature result shapes ---
export type Confidence = "High" | "Medium" | "Low";

export interface McqAnswer {
  questionNumber: number;
  questionText?: string;
  correctOption: string; // e.g. "B"
  justification: string;
  explanation: string;
  confidence: Confidence;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: { letter: string; text: string }[];
  correctOption: string;
  explanation: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  // Data URLs for any images attached to a user turn (for display only).
  images?: string[];
}

// --- Saved history items ---
export type SavedKind = "mcq" | "notes" | "flashcards" | "quiz" | "ask";

interface SavedBase {
  id: string;
  kind: SavedKind;
  title: string;
  createdAt: number;
}

export interface SavedMcq extends SavedBase {
  kind: "mcq";
  answers: McqAnswer[];
}
export interface SavedNotes extends SavedBase {
  kind: "notes";
  markdown: string;
  subject?: string;
}
export interface SavedFlashcards extends SavedBase {
  kind: "flashcards";
  cards: Flashcard[];
}
export interface SavedQuiz extends SavedBase {
  kind: "quiz";
  questions: QuizQuestion[];
  score?: { correct: number; total: number };
}
export interface SavedAsk extends SavedBase {
  kind: "ask";
  turns: ChatTurn[];
}

export type SavedItem =
  | SavedMcq
  | SavedNotes
  | SavedFlashcards
  | SavedQuiz
  | SavedAsk;
