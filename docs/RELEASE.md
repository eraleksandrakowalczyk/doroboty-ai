# Release and incident runbook

Audience: recruiters taking part in the T2 usability test. The app is a static build with synthetic data. Planned hosting: GitHub Pages from this public repository. It has not been published or rehearsed yet.

## Release

1. Merge the reviewed change to `main` and wait for the CI job "Frontend quality" to pass. It includes the browser journeys.
2. From a clean checkout of that commit run `npm ci` and `npm run build`. The output is `dist/`.
3. Tag the commit, for example `t2-2026-12-22`, so the published version can be identified.
4. First time only: repository Settings → Pages → Build and deployment → Source: **GitHub Actions**.
5. Actions → **Publish prototype** → Run workflow on `main`, with the tag as the version. The address appears in the finished run.
6. Run the smoke check below before sharing the address.

The site contains only `dist/`. The page asks search engines not to index it, but anyone with the address can open it.

## Smoke check (about 5 minutes, in a private window)

1. The address opens over HTTPS and shows the homepage.
2. Settings → "Resetuj scenariusz", then enter as Karolina Wiśniewska.
3. Kandydaci → AI Product Manager shows 10 applications.
4. Save three criteria. The list is grouped and a candidate shows quotes.
5. Mark one verdict, move one person to "Zaproszenie na rozmowę", reload. Both changes remain.
6. As Anna Kowalska, open the CV PDF from the profile.

**Roll back** when any step fails and the cause is not fixed before the next session.

## Around each session

- Before: Settings → "Resetuj scenariusz", so every participant starts from the same 10 applications.
- Send the employer entry: the published address followed by `#/auth/sign-in?audience=employer`. It lists only Karolina and Tomasz.
- After: the participant opens Settings → "Eksportuj dane" and sends the file to the facilitator before closing the browser. Criteria, verdicts and invitations exist only in the participant's browser; nothing is sent to the facilitator.

## Rollback

1. Run **Publish prototype** again with the previous release tag as the version. Rehearse this once before the first session.
2. Repeat the smoke check.

Data effect: saves live in each participant's browser. The version before employer criteria opens newer saves but drops criteria and verdicts at the next change. Export the scenario first when they matter.

## Incident during a session

1. Ask the participant for a screenshot, including the error details if the recovery screen is visible.
2. Reload. If it fails again, use "Pobierz zapisane dane", then Settings → "Resetuj scenariusz".
3. If the address is unavailable for everyone, run `npm run build` and `npm run preview` on the facilitator's computer and continue there, or reschedule.
4. After the session, record what happened and decide on a rollback.
