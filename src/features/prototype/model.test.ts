import { describe, expect, it } from "vitest";
import { initialState, transition, stateSchema, type State } from "./model";
const time = "2026-11-03T10:00:00.000Z";
function as(state: State, id: string) {
  return transition(state, { type: "select_person", id });
}
function submitted() {
  const s = as(initialState(), "candidate-anna");
  return transition(
    s,
    {
      type: "submit",
      jobId: s.jobs[0].id,
      notes: "Original notes",
      generated: "Generated copy",
      answer: "Approved application with sufficient context.",
      consent: true,
    },
    time,
    "application-anna",
  );
}
describe("coherent browser scenario", () => {
  it("requires approval and prevents duplicate applications", () => {
    const s = as(initialState(), "candidate-anna");
    const input = {
      type: "submit" as const,
      jobId: s.jobs[0].id,
      notes: "",
      generated: "",
      answer: "Approved application with sufficient context.",
      consent: false,
    };
    expect(() => transition(s, input, time)).toThrow("Zatwierdź");
    expect(() => transition(submitted(), { ...input, consent: true }, time)).toThrow("już wysłana");
    expect(s.applications).toHaveLength(initialState().applications.length);
  });
  it("preserves approved sources while profile and notes evolve", () => {
    const s = submitted();
    const app = s.applications.at(-1)!;
    const changed = transition(s, {
      type: "profile",
      value: {
        name: "Updated Name",
        headline: "Updated Headline",
        bio: "Changed",
        location: "Wrocław",
      },
    });
    expect(changed.applications.at(-1)).toEqual(app);
    expect(app.candidateName).toBe("Anna Kowalska");
    expect(app.sourceNotes).toBe("Original notes");
    expect(app.generatedAnswer).toBe("Generated copy");
  });
  it("supports employer review through conversation and continuation without skipping stages", () => {
    let s = as(submitted(), "employer-brightlabs");
    expect(() =>
      transition(
        s,
        { type: "stage", applicationId: "application-anna", stage: "continued", note: "" },
        time,
      ),
    ).toThrow();
    for (const stage of [
      "reviewed",
      "interview_invited",
      "first_conversation_held",
      "continued",
      "hired",
    ] as const)
      s = transition(
        s,
        { type: "stage", applicationId: "application-anna", stage, note: "Employer note" },
        time,
      );
    expect(s.applications.at(-1)?.stage).toBe("hired");
    expect(s.applications.at(-1)?.events).toHaveLength(6);
  });
  it("rejects another employer’s stage writes and another candidate’s withdrawal", () => {
    expect(() =>
      transition(
        as(submitted(), "employer-northstar"),
        { type: "stage", applicationId: "application-anna", stage: "reviewed", note: "" },
        time,
      ),
    ).toThrow();
    expect(() =>
      transition(
        as(submitted(), "candidate-marek"),
        { type: "withdraw", applicationId: "application-anna" },
        time,
      ),
    ).toThrow();
  });
  it("makes withdrawal terminal and keeps drafts and saved jobs person-specific", () => {
    let s = submitted();
    s = transition(s, { type: "withdraw", applicationId: "application-anna" }, time);
    expect(() =>
      transition(
        as(s, "employer-brightlabs"),
        { type: "stage", applicationId: "application-anna", stage: "reviewed", note: "" },
        time,
      ),
    ).toThrow();
    s = transition(s, {
      type: "draft",
      jobId: s.jobs[1].id,
      notes: "Notes",
      generated: "Output",
      answer: "Edited",
    });
    s = transition(s, { type: "toggle_saved", jobId: s.jobs[1].id });
    expect(s.drafts[0].candidateId).toBe("candidate-anna");
    expect(s.saved[0].candidateId).toBe("candidate-anna");
  });
  it("validates broken references, duplicate submissions and invalid histories on import", () => {
    const s = submitted();
    s.applications.push({ ...s.applications.at(-1)!, id: "another-id" });
    expect(stateSchema.safeParse(s).success).toBe(false);
    const broken = submitted();
    broken.applications.at(-1)!.events.push({ stage: "hired", at: time, note: "" });
    broken.applications.at(-1)!.stage = "hired";
    expect(stateSchema.safeParse(broken).success).toBe(false);
    const unknown = initialState();
    unknown.jobs[0].companyId = "missing";
    expect(stateSchema.safeParse(unknown).success).toBe(false);
  });
  it("only publishes own-company jobs and keeps submitted job snapshots unchanged", () => {
    const state = as(submitted(), "employer-brightlabs");
    const updated = { ...state.jobs[0], title: "Updated public role" };
    const result = transition(state, { type: "publish", job: updated });
    expect(result.jobs[0].title).toBe("Updated public role");
    expect(result.applications.at(-1)?.jobTitle).toBe("AI Product Manager");
    expect(() =>
      transition(as(state, "employer-northstar"), { type: "publish", job: updated }),
    ).toThrow();
    expect(() =>
      transition(state, { type: "publish", job: { ...updated, salaryMin: 500, salaryMax: 1 } }),
    ).toThrow();
  });
});

describe("employer criteria", () => {
  const items = [
    { id: "c1", text: "Wdrożony produkt z LLM", required: true },
    { id: "c2", text: "Badania z użytkownikami", required: true },
    { id: "c3", text: "Mierzy efekty swojej pracy", required: false },
  ];
  const karolina = () => as(initialState(), "employer-brightlabs");
  const jobId = "20000000-0000-4000-8000-000000000001";
  it("seeds ten applications for the scenario job and hides scenario applicants", () => {
    const s = initialState();
    expect(s.applications.filter((x) => x.jobId === jobId)).toHaveLength(10);
    expect(s.people.filter((x) => x.listed === false)).toHaveLength(9);
  });
  it("saves 3-5 unique criteria for an own job only", () => {
    const s = transition(karolina(), { type: "criteria", jobId, items });
    expect(s.criteria).toEqual([{ jobId, items }]);
    expect(() =>
      transition(karolina(), { type: "criteria", jobId, items: items.slice(0, 2) }),
    ).toThrow("od 3 do 5");
    expect(() =>
      transition(karolina(), {
        type: "criteria",
        jobId: "20000000-0000-4000-8000-000000000002",
        items,
      }),
    ).toThrow("własnej firmy");
    expect(() =>
      transition(karolina(), {
        type: "criteria",
        jobId,
        items: [...items, { id: "c4", text: "badania z użytkownikami", required: false }],
      }),
    ).toThrow("powtarzać");
  });
  it("records, toggles and prunes recruiter agreement", () => {
    let s = transition(karolina(), { type: "criteria", jobId, items });
    const review = {
      type: "review" as const,
      applicationId: "application-zofia",
      criterionId: "c1",
    };
    s = transition(s, { ...review, agree: false });
    expect(s.reviews).toEqual([
      { applicationId: "application-zofia", criterionId: "c1", agree: false },
    ]);
    s = transition(s, { ...review, agree: null });
    expect(s.reviews).toEqual([]);
    s = transition(s, { ...review, agree: true });
    s = transition(s, {
      type: "criteria",
      jobId,
      items: [items[1], items[2], { id: "c9", text: "Swobodny angielski", required: false }],
    });
    expect(s.reviews).toEqual([]);
    expect(() => transition(as(s, "candidate-anna"), { ...review, agree: true })).toThrow(
      "pracodawcy",
    );
  });
  it("loads saves created before criteria existed", () => {
    const old: Partial<State> = initialState();
    delete old.criteria;
    delete old.reviews;
    const parsed = stateSchema.parse(old);
    expect(parsed.criteria).toEqual([]);
    expect(parsed.reviews).toEqual([]);
  });
});
