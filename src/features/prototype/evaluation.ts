// Scenario evaluation of applications against employer criteria.
// This is a deterministic keyword simulation for usability tests, not an AI model.
// It searches the application answer, then the CV, for words linked to a criterion.

export type Verdict = "ok" | "nd" | "no";
export type Criterion = { id: string; text: string; required: boolean };
export type Evidence = {
  verdict: Verdict;
  quote?: string;
  source?: "answer" | "cv";
};
type Searchable = { answer: string; cv: string };

export const verdictLabels: Record<Verdict, string> = {
  ok: "Spełnia",
  nd: "Brak dowodu",
  no: "Nie spełnia",
};
export const sourceLabels = { answer: "Odpowiedź w aplikacji", cv: "CV" } as const;

/** Prepared criteria for the scenario job, each with words the simulation looks for. */
export const suggestedCriteria: { text: string; keywords: string[] }[] = [
  {
    text: "Wdrożony produkt z LLM",
    keywords: ["llm", "model językow", "modelem językow", "modelami językow", "gpt", "generatywn"],
  },
  {
    text: "Badania z użytkownikami",
    keywords: ["wywiad", "badani", "badań", "testy z użytkown", "testów z użytkown"],
  },
  {
    text: "Mierzy efekty swojej pracy",
    keywords: ["mierzy", "mierzył", "metryk", "wskaźnik", "konwersj", "%"],
  },
  {
    text: "Współpraca z inżynierami",
    keywords: ["inżynier", "developer", "zespołem techniczn", "zespół techniczn"],
  },
  {
    text: "Swobodny angielski",
    keywords: ["angielsk", "english"],
  },
];

const stopwords = new Set([
  "oraz",
  "który",
  "która",
  "które",
  "przez",
  "przy",
  "jako",
  "jest",
  "dla",
  "lub",
  "albo",
  "doświadczenie",
  "umiejętność",
]);

export function keywordsFor(text: string): string[] {
  const normalized = text.trim().toLocaleLowerCase("pl");
  const prepared = suggestedCriteria.find((x) => x.text.toLocaleLowerCase("pl") === normalized);
  if (prepared) return prepared.keywords;
  return normalized
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 3 && !stopwords.has(word))
    .map((word) => (word.length > 5 ? word.slice(0, 5) : word));
}

function sentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

const negation = /(^|[\s,(])(nie|brak|bez|nigdy)(?=[\s,)])/i;

export function evaluate(application: Searchable, criterion: Pick<Criterion, "text">): Evidence {
  const keywords = keywordsFor(criterion.text);
  if (!keywords.length) return { verdict: "nd" };
  for (const source of ["answer", "cv"] as const) {
    for (const sentence of sentences(application[source])) {
      const lower = sentence.toLocaleLowerCase("pl");
      if (!keywords.some((word) => lower.includes(word))) continue;
      return { verdict: negation.test(lower) ? "no" : "ok", quote: sentence, source };
    }
  }
  return { verdict: "nd" };
}

export type Group = "all" | "ask" | "no";
export const groupLabels: Record<Group, string> = {
  all: "Spełniają wszystkie konieczne",
  ask: "Do dopytania",
  no: "Nie spełniają koniecznych",
};

export function assess(application: Searchable, criteria: Criterion[]) {
  const results = criteria.map((criterion) => ({
    criterion,
    ...evaluate(application, criterion),
  }));
  const required = results.filter((x) => x.criterion.required);
  const group: Group = required.some((x) => x.verdict === "no")
    ? "no"
    : required.every((x) => x.verdict === "ok")
      ? "all"
      : "ask";
  const met = results.filter((x) => x.verdict === "ok").length;
  const missing = results.filter((x) => x.verdict === "nd").length;
  return { results, group, met, missing };
}

const groupOrder: Group[] = ["all", "ask", "no"];
/** Orders by group, then by met criteria, then by fewer missing proofs. Portal score is ignored. */
export function rank<T extends Searchable>(applications: T[], criteria: Criterion[]) {
  return applications
    .map((application) => ({ application, ...assess(application, criteria) }))
    .sort(
      (a, b) =>
        groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group) ||
        b.met - a.met ||
        a.missing - b.missing,
    );
}

export function interviewQuestion(criterion: Pick<Criterion, "text">) {
  return `Poproś o konkretny przykład: „${criterion.text}”. Co dokładnie zrobił(a) sam(a) i z jakim efektem?`;
}
