import { describe, expect, it } from "vitest";
import { assess, evaluate, keywordsFor, rank, type Criterion } from "./evaluation";
import { initialState } from "./model";

const criteria: Criterion[] = [
  { id: "llm", text: "Wdrożony produkt z LLM", required: true },
  { id: "research", text: "Badania z użytkownikami", required: true },
  { id: "metrics", text: "Mierzy efekty swojej pracy", required: false },
];
const app = (id: string) => initialState().applications.find((x) => x.id === id)!;

describe("scenario criteria evaluation", () => {
  it("quotes the sentence that supports a criterion", () => {
    const result = evaluate(app("application-zofia"), criteria[0]);
    expect(result.verdict).toBe("ok");
    expect(result.source).toBe("answer");
    expect(result.quote).toContain("model językowy");
  });
  it("marks negated evidence as not met", () => {
    expect(evaluate(app("application-julia"), criteria[1]).verdict).toBe("no");
    expect(evaluate(app("application-michal"), criteria[0]).verdict).toBe("no");
  });
  it("reports missing evidence instead of guessing", () => {
    const result = evaluate(app("application-ewa"), criteria[0]);
    expect(result).toEqual({ verdict: "nd" });
  });
  it("derives stems for custom criteria", () => {
    expect(keywordsFor("Doświadczenie w fintechu")).toEqual(["finte"]);
    expect(evaluate(app("application-kacper"), { text: "Doświadczenie w fintechu" }).verdict).toBe(
      "nd",
    );
  });
  it("groups by required criteria and ignores the portal score", () => {
    const apps = initialState().applications;
    const ranked = rank(apps, criteria);
    expect(ranked.map((x) => x.group)).toEqual(
      [...ranked.map((x) => x.group)].sort(
        (a, b) => ["all", "ask", "no"].indexOf(a) - ["all", "ask", "no"].indexOf(b),
      ),
    );
    expect(assess(app("application-zofia"), criteria).group).toBe("all");
    expect(assess(app("application-julia"), criteria).group).toBe("no");
    expect(assess(app("application-ewa"), criteria).group).toBe("ask");
    const ewa = app("application-ewa");
    expect(ewa.score).toBeGreaterThan(app("application-zofia").score);
  });
});
