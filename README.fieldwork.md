# Fieldwork

A practice studio for Claude. Independent portfolio concept by Sean Gillespie.

Fieldwork guides a seller or CSM from a customer's Claude Smart Report to a discovery question, a tailored enablement plan and a way to show the work got better. It runs one complete journey on one synthetic account, Meridian Works.

Smart reports are a real Claude Enterprise feature. The report in this demo is invented, and it follows the sections and units in the public help article so it is clear which feature the guide is about.

It answers a sales enablement role that asks for learning personalized to each seller's role, tenure and live deals, delivered in the flow of work and measured by what it changes. `ROLE_FIT.md` maps that posting to the product and names the gaps.

This is a working product prototype with simulated coaching. It is not an Anthropic product, it uses no customer data and it makes no model call at runtime. `EVIDENCE.md` says exactly what is synthetic, what is scripted and what has not been tested.

![The welcome page, where choosing a line in the Smart Report produces the question to ask](docs/screenshots/home.webp)

## The journey

The app opens on a welcome page and then walks through five steps. Each page starts with one thing and adds the next part when the visitor acts.

| Step        | What happens                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1. Signal   | Open the customer's Smart Report, choose the workstream that stands out, read it as a hypothesis and record a first call. |
| 2. Rehearse | Practise a two-turn conversation with a scripted sponsor. The customer changes the brief partway through.                 |
| 3. Build    | Revise the enablement plan by drag and drop, editing and previewed changes.                                               |
| 4. Preview  | See the plan exactly as the customer would, and complete the applied lab.                                                 |
| 5. Prove    | Compare the plan before and after, read both sets of practice criteria and export the plan.                               |

A guide dock sits in the corner of every page. Pip answers questions about the report, the conversation and the plan from a fixed, reviewed set of answers, and it can be minimized.

![Step 1, with the synthetic Smart Report open on the campaign briefs workstream](docs/screenshots/signal.webp)

| The conversation plan, revealed after the report is read                             | The guide dock answering from its reviewed set                                    |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| ![The tailored question to ask and the success criteria](docs/screenshots/plan.webp) | ![Pip answering how the work would be measured](docs/screenshots/guide-dock.webp) |

| The customer changes the brief                                                                        | Revising by drag and drop                                                                             |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| ![The sponsor's constraint revealed during the rehearsal](docs/screenshots/rehearsal-constraint.webp) | ![Dragging a claim-check lesson from the library into the journey](docs/screenshots/studio-drag.webp) |

| Learner feedback by criterion                                                                                           | What changed and why                                                                    |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| ![A failed attempt with an explanation for each criterion and a nudge from Pip](docs/screenshots/learner-feedback.webp) | ![The review page comparing the program before and after](docs/screenshots/review.webp) |

Screenshots were captured from the production build on 2026-11-25 and 2026-11-30. More are in `docs/screenshots/`.

## Run it locally

Node 22.12 or newer is required.

```bash
npm install
```

```bash
npm run dev
```

The dev server runs at `http://localhost:5173`. No environment variables, credentials or network access are needed.

## Build and preview

```bash
npm run build
```

```bash
npm run preview
```

The production build is written to `dist/` and the preview server runs at `http://localhost:4173`.

## Tests

```bash
npm test
```

runs the unit tests (Vitest) for the recommendation rules, the Smart Report figures, denominator handling, scoring, state transitions, exports, the guide dock's answers, the visit-counting switch and colour contrast.

```bash
npm run test:e2e
```

builds the app and runs the browser tests (Playwright, Chromium) for the golden path, the welcome page, the guide dock, the phone layout and an axe-core accessibility check. On a fresh machine, install the browser once first:

```bash
npx playwright install chromium
```

`npm run check` runs the typecheck, the unit tests and the build together.

## Hosting

The build is a static site with hash-based navigation, so it needs no server and no rewrite rules.

### GitHub Pages

`.github/workflows/deploy-pages.yml` runs the typecheck, the unit tests and the build on every push to `main`, then publishes `dist/` to GitHub Pages. The site address is `https://nativebees.github.io/Fieldwork-LMS/`.

It needs one setting, once: in the repository, open Settings, then Pages, and set Source to GitHub Actions.

The page carries a `noindex` tag while it is under review. Remove that line from `index.html` when the site is ready to be found by search engines.

### Any other static host

For Cloudflare Pages or an equivalent:

| Setting               | Value           |
| --------------------- | --------------- |
| Build command         | `npm run build` |
| Output directory      | `dist`          |
| Node version          | 22              |
| Environment variables | None required   |

`public/_headers` sets a content security policy and cache headers in the format Cloudflare Pages reads. Other hosts, including GitHub Pages, ignore it, and the app works without it. The build uses relative asset paths, so it also runs from a subpath.

Next steps are listed at the end of `EVIDENCE.md`.

## Counting visits

Visit counting is built in and off by default. It uses GoatCounter, which is free for personal use, sets no cookies and needs no consent banner. To turn it on:

1. Create a site at goatcounter.com and note its code, which is the first part of `yourcode.goatcounter.com`.
2. In the GitHub repository, open Settings, then Secrets and variables, then Actions, then the Variables tab. Add a repository variable named `GOATCOUNTER_CODE` with that code.
3. Push to `main` or re-run the deploy workflow.

The site then sends one count per step opened, with the step name only. It stays off on localhost and for visitors who send Do Not Track or Global Privacy Control. The "How this works" drawer tells each visitor whether counting is on.

## Live answers in the guide dock

The dock answers from a scripted set in this build. `src/providers/ask.ts` also holds a live provider that turns on when `VITE_ASK_ENDPOINT` is set to an `https` server route. That route does not exist yet. It has to hold the API key and a spend limit on a server, because anything in a static site is public. `docs/LIVE_COACHING.md` describes it.

## Demo switches

Append `?simulate=analytics-unavailable` to the URL to see how the app behaves when the analytics snapshot cannot be loaded. It is a reviewer aid and is not linked from the interface.

Reset lives in the header. It clears everything stored in the browser, or the program only.

## Project layout

```
src/
  types.ts          App-owned schemas. Not Anthropic API shapes.
  fixtures/         Synthetic account, members, Smart Report, lessons, assessments, script, guide answers, knowledge pack.
  rules/            Pure functions: analytics, recommendations, scoring, program edits, tailoring, exports.
  state/            One reducer, versioned local persistence, derived account data.
  providers/        Analytics, coaching and guide-dock boundaries. One working provider each.
  components/       Views and UI. No business rules live here.
  styles/           Design tokens and base styles.
tests/e2e/          Browser tests.
docs/               Integration boundaries that are documented but not built.
```

## Further reading

- `ROLE_FIT.md` maps the role posting to the product, with the gaps.
- `DESIGN.md` covers tokens, layout and interaction decisions.
- `EVIDENCE.md` separates synthetic data, scenario coaching, optional live behaviour and untested outcomes.
- `DECISIONS.md` is the log of decisions actually made during the build.
- `WALKTHROUGH.md` is a 90-second demonstration script.
- `AUTHORSHIP.md` records who did what.
- `docs/ANALYTICS_INTEGRATION.md` and `docs/LIVE_COACHING.md` describe the two proposed integrations.
