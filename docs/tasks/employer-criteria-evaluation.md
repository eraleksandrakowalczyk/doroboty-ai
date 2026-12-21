# Employer criteria and simulated fit evaluation (Case Forge)

## Intent and acceptance

Discovery (course week 2) found that the single Match Score no longer separates candidates who continue from those who are rejected, and recruiters do not know whom to start with. The chosen solution: the recruiter writes 3–5 own criteria, marks the required ones, and sees per candidate and criterion „Spełnia / Nie spełnia / Brak dowodu” with the application fragment that supports it.

Acceptance for the prototype task (employer, Karolina Wiśniewska, offer AI Product Manager):

1. Enter 3–5 criteria and mark required ones on `/#/app/kandydaci`.
2. See the 10 applications grouped and ordered by fit, each with a verdict per criterion.
3. Open a candidate, read the quote behind each verdict and mark agreement or disagreement.
4. Move three people to „Zaproszenie na rozmowę” with the existing stage actions.
5. Reuse the criteria on another offer.

Existing paths (candidate application, stage changes, notes, import/export, reset, other employer isolation) must keep working.

## Implementation

- `model.ts`: optional `listed` flag on people; `criteria` and `reviews` arrays with `.default([])` so earlier saves still parse; actions `criteria` (3–5 unique, own company only, prunes reviews of removed criteria) and `review` (toggle, `agree: null` clears).
- `data/criteria-scenario.json`: nine fictional applicants and answers seeded on the AI Product Manager offer, hidden from the person picker.
- `evaluation.ts`: pure keyword simulation, grouping and ranking. Portal score is ignored by the ranking.
- `criteria.tsx` + `src/app/criteria.css`: offer picker, criteria form, grouped list, evidence section on the employer application record. Reuses Button, Input, Checkbox, FormSelect, MatchScore, `.prototype-panel`, `.field` and Poster People tokens; verdict pills reuse the supporting-fact pill anatomy with existing success/warning/error transparent tokens.

## Limits

The evaluation is not a model: it misses synonyms and reads every sentence containing „nie / brak / bez” as negative. That is intended for a usability test of the workflow and the evidence format, not for measuring evaluation quality. Saves made before this change need Settings → „Resetuj scenariusz” to load the new applicants.

## Executed validation

- Passed under Node 24: `format:check`, `design-system:check`, `lint`, `typecheck`, `npm test` (36 unit tests, incl. evaluation and criteria/review transitions and old-save parsing), `verify:packet`, `build` (existing chunk-size warning).
- Browser walkthrough on the dev server as Karolina: reset, 3 criteria, grouped list (3 / 4 / 3), evidence and agree/disagree on Julia, three invitations through existing stages, criteria copied to AI Operations Specialist. Anna's application flow still submits and her application is evaluated. Tomasz sees only his own offers. Picker lists the original five people. No horizontal overflow at 375 px.
- **Not run:** Playwright e2e. Playwright Chromium is not provisioned; a run against installed Chrome timed out at browser launch, so no journey reached the app. Run `npm run test:e2e` after provisioning Chromium.
