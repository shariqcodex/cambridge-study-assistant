import {
  BookOpenCheck,
  Bot,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  MessageSquareText,
  NotebookPen,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Dashboard",
    icon: LayoutDashboard,
    description: "Your study tools at a glance",
  },
  {
    href: "/mcq",
    label: "MCQ Solver",
    icon: ListChecks,
    description: "Solve multiple-choice questions from images, PDFs or text",
  },
  {
    href: "/ask",
    label: "Ask a Question",
    icon: MessageSquareText,
    description: "Worked answers to open-ended questions, with follow-ups",
  },
  {
    href: "/assistant",
    label: "AI Assistant",
    icon: Bot,
    description: "A general-purpose AI chat assistant for anything",
  },
  {
    href: "/notes",
    label: "Notes Generator",
    icon: NotebookPen,
    description: "Turn a PDF chapter or past paper into revision notes",
  },
  {
    href: "/flashcards",
    label: "Flashcards",
    icon: GraduationCap,
    description: "Generate flip-card decks and review them",
  },
  {
    href: "/quiz",
    label: "Practice Quiz",
    icon: BookOpenCheck,
    description: "Auto-generate MCQs, attempt them and get graded",
  },
  {
    href: "/history",
    label: "History",
    icon: History,
    description: "Your saved sessions, notes and decks",
  },
];
