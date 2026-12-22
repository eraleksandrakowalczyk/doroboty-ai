import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { DataReminder } from "@/components/data-reminder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { FormSelect } from "@/components/ui/form-select";
import { usePrototype } from "./store";
import {
  MAX_CRITERIA,
  MIN_CRITERIA,
  criteriaFor,
  currentPerson,
  stageLabels,
  type Application,
} from "./model";
import {
  assess,
  groupLabels,
  interviewQuestion,
  rank,
  sourceLabels,
  suggestedCriteria,
  verdictLabels,
  type Criterion,
  type Group,
  type Verdict,
} from "./evaluation";
import { Empty, PageTitle } from "./shell";
import { MatchScore } from "./match-score";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

const verdictIcons: Record<Verdict, string> = { ok: "✓", nd: "?", no: "✕" };

export function VerdictPill({ verdict }: { verdict: Verdict }) {
  return (
    <span className="criterion-status" data-verdict={verdict}>
      <span aria-hidden="true">{verdictIcons[verdict]}</span>
      {verdictLabels[verdict]}
    </span>
  );
}

function SimulationNote() {
  return (
    <p className="criteria-simulation">
      Ocena zgodności to symulacja prototypu. Szuka słów związanych z kryterium w odpowiedzi i CV
      kandydata. To nie jest model AI i może się mylić, dlatego każdą ocenę możesz sprawdzić we
      fragmencie aplikacji.
    </p>
  );
}

export function EmployerCandidates() {
  const { state } = usePrototype();
  const person = currentPerson(state)!;
  const [params, setParams] = useSearchParams();
  const jobs = state.jobs.filter((x) => x.companyId === person.companyId);
  const withApplications = jobs.filter((job) => state.applications.some((a) => a.jobId === job.id));
  const requested = params.get("oferta");
  const jobId =
    jobs.find((x) => x.id === requested)?.id ?? withApplications[0]?.id ?? jobs[0]?.id ?? "";
  return (
    <>
      <PageTitle>Kandydaci</PageTitle>
      {jobs.length ? (
        <>
          <div className="criteria-job-picker">
            <Field label="Oferta">
              <FormSelect
                ariaLabel="Oferta"
                value={jobId}
                options={jobs.map((job) => ({
                  value: job.id,
                  label: `${job.title} (${state.applications.filter((a) => a.jobId === job.id).length})`,
                }))}
                onValueChange={(value) => setParams({ oferta: value })}
              />
            </Field>
          </div>
          <CriteriaWorkspace key={jobId} jobId={jobId} />
        </>
      ) : (
        <Empty>Nie masz jeszcze ofert. Dodaj pierwszą ofertę.</Empty>
      )}
    </>
  );
}

type Row = Criterion;
const newRow = (text = "", required = true): Row => ({
  id: crypto.randomUUID(),
  text,
  required,
});

function CriteriaWorkspace({ jobId }: { jobId: string }) {
  const { state } = usePrototype();
  const saved = criteriaFor(state, jobId);
  const [editing, setEditing] = useState(saved.length === 0);
  const [query, setQuery] = useState("");
  const applications = state.applications.filter(
    (x) =>
      x.jobId === jobId &&
      x.candidateName.toLocaleLowerCase("pl").includes(query.toLocaleLowerCase("pl")),
  );
  const emptyText = query
    ? "Nikt nie pasuje do wyszukiwania."
    : "Na tę ofertę nie ma jeszcze aplikacji.";
  return (
    <>
      {editing ? (
        <CriteriaForm jobId={jobId} onDone={() => setEditing(false)} />
      ) : (
        <section className="prototype-panel criteria-summary" aria-labelledby="criteria-heading">
          <div className="criteria-summary-head">
            <div>
              <h2 id="criteria-heading">Twoje kryteria</h2>
              <p className="record-caption">
                Lista jest ułożona według zgodności z tymi kryteriami, a nie według wyniku portalu.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              Edytuj kryteria
            </Button>
          </div>
          <ul className="criteria-chips">
            {saved.map((c) => (
              <li key={c.id}>
                {c.text}
                {c.required ? <span className="criteria-chip-note"> · konieczne</span> : null}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Field label="Szukaj kandydata">
        <Input value={query} onChange={(e) => setQuery(e.target.value)} />
      </Field>
      {saved.length && !editing ? (
        <RankedApplications applications={applications} criteria={saved} emptyText={emptyText} />
      ) : (
        <PortalOrder applications={applications} emptyText={emptyText} />
      )}
    </>
  );
}

function CriteriaForm({ jobId, onDone }: { jobId: string; onDone: () => void }) {
  const { state, run, error } = usePrototype();
  const person = currentPerson(state)!;
  const saved = criteriaFor(state, jobId);
  const [rows, setRows] = useState<Row[]>(saved.length ? saved : [newRow(), newRow(), newRow()]);
  const [message, setMessage] = useState("");
  const filled = rows.filter((x) => x.text.trim());
  const other = state.criteria.find(
    (set) =>
      set.jobId !== jobId &&
      state.jobs.some((j) => j.id === set.jobId && j.companyId === person.companyId),
  );
  const otherTitle = other && state.jobs.find((j) => j.id === other.jobId)?.title;
  const used = new Set(rows.map((x) => x.text.trim().toLocaleLowerCase("pl")));
  const update = (id: string, change: Partial<Row>) =>
    setRows((list) => list.map((x) => (x.id === id ? { ...x, ...change } : x)));
  function addText(text: string) {
    setRows((list) => {
      const empty = list.find((x) => !x.text.trim());
      if (empty) return list.map((x) => (x === empty ? { ...x, text } : x));
      return list.length < MAX_CRITERIA ? [...list, newRow(text)] : list;
    });
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    if (filled.length < MIN_CRITERIA || filled.length > MAX_CRITERIA) {
      setMessage(`Wpisz od ${MIN_CRITERIA} do ${MAX_CRITERIA} kryteriów.`);
      return;
    }
    if (
      run({
        type: "criteria",
        jobId,
        items: filled.map((x) => ({ ...x, text: x.text.trim() })),
      })
    )
      onDone();
  }
  return (
    <form
      className="prototype-panel prototype-form criteria-form"
      onSubmit={submit}
      aria-labelledby="criteria-form-heading"
    >
      <div>
        <h2 id="criteria-form-heading">Czego szukasz w tej roli?</h2>
        <p className="record-caption">
          Wpisz {MIN_CRITERIA}–{MAX_CRITERIA} kryteriów własnymi słowami i zaznacz, które są
          konieczne. Przy każdym kandydacie zobaczysz, czy je spełnia, i fragment aplikacji, który
          to pokazuje.
        </p>
      </div>
      <DataReminder />
      <ol className="criteria-rows">
        {rows.map((row, index) => (
          <li key={row.id} className="criteria-row">
            <span className="criteria-row-number" aria-hidden="true">
              {index + 1}
            </span>
            <Input
              aria-label={`Kryterium ${index + 1}`}
              maxLength={200}
              value={row.text}
              placeholder="np. Badania z użytkownikami"
              onChange={(e) => update(row.id, { text: e.target.value })}
            />
            <label className="criteria-required">
              <Checkbox
                checked={row.required}
                onCheckedChange={(value) => update(row.id, { required: value })}
                aria-label={`Kryterium ${index + 1} jest konieczne`}
              />
              <span>Konieczne</span>
            </label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Usuń kryterium ${index + 1}`}
              onClick={() => setRows((list) => list.filter((x) => x.id !== row.id))}
            >
              Usuń
            </Button>
          </li>
        ))}
      </ol>
      <div className="criteria-actions-row">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={rows.length >= MAX_CRITERIA}
          onClick={() => setRows((list) => [...list, newRow()])}
        >
          Dodaj kryterium
        </Button>
        {other && otherTitle ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRows(other.items.map((x) => newRow(x.text, x.required)))}
          >
            Użyj kryteriów z oferty „{otherTitle}”
          </Button>
        ) : null}
      </div>
      <div>
        <p className="record-caption" id="criteria-suggestions">
          Podpowiedzi (opcjonalnie)
        </p>
        <div className="criteria-suggestions" aria-describedby="criteria-suggestions">
          {suggestedCriteria
            .filter((x) => !used.has(x.text.toLocaleLowerCase("pl")))
            .map((x) => (
              <Button
                key={x.text}
                type="button"
                variant="secondary"
                size="xs"
                disabled={filled.length >= MAX_CRITERIA}
                onClick={() => addText(x.text)}
              >
                + {x.text}
              </Button>
            ))}
        </div>
      </div>
      {(message || error) && (
        <p role="alert" className="error-message">
          {message || error}
        </p>
      )}
      <div className="criteria-actions-row">
        <Button type="submit" disabled={filled.length < MIN_CRITERIA}>
          Sprawdź aplikacje
        </Button>
        {saved.length ? (
          <Button type="button" variant="ghost" onClick={onDone}>
            Anuluj
          </Button>
        ) : (
          <span className="record-caption">
            Wpisane: {filled.length} z min. {MIN_CRITERIA}
          </span>
        )}
      </div>
    </form>
  );
}

function PortalOrder({
  applications,
  emptyText,
}: {
  applications: Application[];
  emptyText: string;
}) {
  return (
    <div className="mt-6 space-y-4">
      <h2 className="criteria-group-heading">Wszyscy kandydaci · kolejność portalu</h2>
      {applications.length ? (
        applications.map((a) => (
          <article className="prototype-panel" key={a.id}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Link
                  className="text-xl font-semibold text-[var(--gui-link)]"
                  to={`/app/kandydaci/${a.id}`}
                >
                  {a.candidateName}
                </Link>
                <p className="my-3 text-muted-foreground">{a.jobTitle}</p>
                <p>{stageLabels[a.stage]}</p>
              </div>
              <MatchScore score={a.score} />
            </div>
            <p className="mt-4 text-muted-foreground">{a.summary}</p>
          </article>
        ))
      ) : (
        <Empty>{emptyText}</Empty>
      )}
    </div>
  );
}

function RankedApplications({
  applications,
  criteria,
  emptyText,
}: {
  applications: Application[];
  criteria: Criterion[];
  emptyText: string;
}) {
  const { state } = usePrototype();
  const ranked = rank(applications, criteria);
  const groups: Group[] = ["all", "ask", "no"];
  return (
    <div className="mt-6 space-y-8">
      <SimulationNote />
      {!ranked.length && <Empty>{emptyText}</Empty>}
      {groups.map((group) => {
        const items = ranked.filter((x) => x.group === group);
        if (!items.length) return null;
        return (
          <section key={group} aria-labelledby={`group-${group}`} className="space-y-4">
            <h2 id={`group-${group}`} className="criteria-group-heading">
              {groupLabels[group]} · {items.length}
            </h2>
            {items.map(({ application: a, results, met }) => {
              const reviews = state.reviews.filter((r) => r.applicationId === a.id);
              return (
                <article className="prototype-panel criteria-card" key={a.id}>
                  <div className="criteria-card-head">
                    <div>
                      <Link className="criteria-card-name" to={`/app/kandydaci/${a.id}`}>
                        {a.candidateName}
                      </Link>
                      <p className="record-caption">
                        Spełnia {met} z {results.length} · {stageLabels[a.stage]}
                        {reviews.length ? ` · sprawdzone przez Ciebie: ${reviews.length}` : ""}
                      </p>
                    </div>
                    <span className="criteria-portal-score">
                      <span className="record-caption">Wynik portalu</span>
                      <MatchScore score={a.score} />
                    </span>
                  </div>
                  <ul className="criteria-results">
                    {results.map((r) => {
                      const review = reviews.find((x) => x.criterionId === r.criterion.id);
                      return (
                        <li key={r.criterion.id}>
                          <span className="criteria-results-name">{r.criterion.text}</span>
                          <VerdictPill verdict={r.verdict} />
                          {review ? (
                            <span className="record-caption">
                              {review.agree ? "Zgadzasz się" : "Nie zgadzasz się"}
                            </span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </article>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

/** Evidence per criterion on the employer's application record. */
export function CriteriaEvidence({ application }: { application: Application }) {
  const { state, run } = usePrototype();
  const criteria = criteriaFor(state, application.jobId);
  if (!criteria.length)
    return (
      <section className="criteria-evidence" aria-labelledby="evidence-heading">
        <h3 id="evidence-heading">Ocena według Twoich kryteriów</h3>
        <p className="record-caption">
          Ta oferta nie ma jeszcze kryteriów.{" "}
          <Link
            className="text-[var(--gui-link)]"
            to={`/app/kandydaci?oferta=${application.jobId}`}
          >
            Dodaj kryteria
          </Link>
          , aby zobaczyć, które z nich spełnia ten kandydat.
        </p>
      </section>
    );
  const { results, met } = assess(application, criteria);
  return (
    <section className="criteria-evidence" aria-labelledby="evidence-heading">
      <h3 id="evidence-heading">Ocena według Twoich kryteriów</h3>
      <p className="record-caption">
        Spełnia {met} z {results.length}. Sprawdź fragment przy każdej ocenie i zaznacz, czy się
        zgadzasz.
      </p>
      <SimulationNote />
      <ol className="criteria-evidence-list">
        {results.map((r) => {
          const review = state.reviews.find(
            (x) => x.applicationId === application.id && x.criterionId === r.criterion.id,
          );
          const set = (agree: boolean) =>
            run({
              type: "review",
              applicationId: application.id,
              criterionId: r.criterion.id,
              agree: review?.agree === agree ? null : agree,
            });
          return (
            <li key={r.criterion.id} className="criteria-evidence-item">
              <div className="criteria-evidence-head">
                <h4>{r.criterion.text}</h4>
                <VerdictPill verdict={r.verdict} />
                {r.criterion.required ? <span className="record-caption">konieczne</span> : null}
              </div>
              {r.quote ? (
                <>
                  <blockquote className="criteria-quote">„{r.quote}”</blockquote>
                  <p className="record-caption">Fragment: {sourceLabels[r.source!]}</p>
                </>
              ) : (
                <p className="record-caption">Nie znaleziono fragmentu, który to potwierdza.</p>
              )}
              {r.verdict !== "ok" ? (
                <p className="criteria-ask">
                  <span className="record-caption">O co dopytać na rozmowie</span>
                  {interviewQuestion(r.criterion)}
                </p>
              ) : null}
              <div className="criteria-review" role="group" aria-label="Czy zgadzasz się z oceną?">
                <span className="record-caption">Czy zgadzasz się z oceną?</span>
                <Button
                  type="button"
                  size="sm"
                  variant={review?.agree === true ? "default" : "outline"}
                  aria-pressed={review?.agree === true}
                  onClick={() => set(true)}
                >
                  Zgadzam się
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={review?.agree === false ? "default" : "outline"}
                  aria-pressed={review?.agree === false}
                  onClick={() => set(false)}
                >
                  Nie zgadzam się
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
