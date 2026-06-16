import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { NAV_ITEMS } from "@/components/nav-items";
import { Card, CardContent } from "@/components/ui/card";

export default function DashboardPage() {
  const tools = NAV_ITEMS.filter((i) => i.href !== "/");

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-8">
        <div className="flex items-center gap-2 text-sm font-medium text-primary">
          <Sparkles className="h-4 w-4" />
          AI Study Assistant
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          Study smarter for Cambridge exams
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Solve multiple-choice questions, get exam-style worked answers,
          generate revision notes from your PDFs, and build flashcards and
          quizzes — all powered by your own OpenAI or Groq key.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/mcq"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90"
          >
            Solve an MCQ <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/notes"
            className="inline-flex items-center gap-2 rounded-lg border bg-background px-4 py-2 text-sm font-medium shadow-sm transition hover:bg-accent"
          >
            Generate notes from a PDF
          </Link>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold">Your tools</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link key={tool.href} href={tool.href} className="group">
                <Card className="h-full transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                  <CardContent className="p-5">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="flex items-center gap-1 font-semibold">
                      {tool.label}
                      <ArrowRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {tool.description}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border bg-muted/30 p-5 text-sm text-muted-foreground">
        <p>
          <span className="font-medium text-foreground">Tip:</span> Add your API
          key in <span className="font-medium">Settings</span> (top-right) to get
          started. Your key is stored only in this browser and sent solely to the
          provider you choose. Always double-check AI answers — especially
          low-confidence ones.
        </p>
      </section>
    </div>
  );
}
