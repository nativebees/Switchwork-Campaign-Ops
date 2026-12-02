# Switchyard migration handoff

## What Sean is moving

The primary case, The Review Desk, starts as a $40,000 request for a webinar in the US and Germany. Switchyard turns it into a reviewable brief and creative kit. The global claim and German landing-page approval form distinct release gates. A separate, observed US pilot supports a bounded next-flight budget test. The fixed clock is December 1, 2026 at 09:00 Pacific.

The working implementation comes from the public nativebees/Fieldwork-LMS source at eb5fc8d plus the Switchyard changes. The user-supplied Fieldwork-preview.html captured unpublished presentation changes. It remains an optional private reference in the full migration package. The public creative uses the supplied Review Desk image and a Switchyard railway illustration.

## Open and run

Extract the migration ZIP. Open the folder containing this document, package.json and .github in Claude Code. Paste CLAUDE_CODE_PROMPT.md to have Claude Code handle the connected GitHub account. No Git remote or account credential travels in the package.

Use Node 22.12 or newer and npm. The campaign authoring UI runs entirely in the browser.

```sh
npm ci
npm run dev
```

Open http://localhost:5173/switchyard.html for the local campaign workspace. The standard seller studio stays at /#/studio. The archived HTML preview in the sibling artifacts folder runs as a single document and includes its own source download. Keep that file with the private handoff.

## Verification commands

```sh
npm run check
npx playwright install chromium
npm run test:e2e
npm --prefix connector ci
npm --prefix connector test
npm run build:pages
```

For Linux runners that need browser system dependencies, use `npx playwright install --with-deps chromium`. The connector harness starts an MCP process, reads the inline resource and validates revision-specific readiness. To test an exported campaign from the browser, use `npm --prefix connector test -- --snapshot /absolute/path/to/campaign.json`.

## Boundaries worth preserving during migration

| Behavior | Source |
| --- | --- |
| Queue, calendar, campaign fixtures and independent browser saves | src/campaign/model.ts, CampaignApp.tsx, Calendar.tsx and Control.tsx |
| Proposed brief, evidence validation, human confirmation and accepted revisions | src/campaign/intakeRules.ts and Intake.tsx |
| Deliverable templates, editable copy, reusable kit and agency CSV | src/campaign/studioRules.ts and Studio.tsx |
| Region-specific source and local approval gates, dated handoffs and idempotent release receipts | src/campaign/readiness.ts and Launch.tsx |
| Immutable pilot observations, capped budget decisions and leadership readout | src/campaign/performanceRules.ts and Performance.tsx |
| Read-only MCP tool and linked inline resource | connector/server.ts, view.ts and harness.ts |

The browser’s Demo draft is deterministic. A manual Claude round trip uses the copied request, schema and allowed records, then import validation and a before-apply preview. The host for the prototype serves static files. Salesforce, email, CMS, agency and media dispatches are simulated. Launching cannot create pilot performance observations. The connector reads an explicit snapshot and has been exercised locally with the MCP client. In-Claude workspace installation remains unverified.

## Review on GitHub Pages

The intended default is an independent repository called switchyard-campaign-ops. GitHub Actions builds and uploads only dist-pages/ using .github/workflows/pages.yml, which also runs the unit and browser tests. The workflow runs on main pushes and manual dispatch. Select GitHub Actions as the Pages source. The hosted review page can be visible outside a private repository according to the account’s Pages settings. Claude Code should use the URL returned by the actual deployment. The repository root on Pages should open the Switchyard control room. Hash routes allow a reviewer to refresh a campaign deep link under the repository subpath.

For a quick acceptance check, confirm the seed brief, inspect the webinar creative, replace the unsupported claim with MSG-014 and release the US while routing the German landing page to its reviewer. In Performance, paid social costs $60 per registration and $600 per accepted meeting. Search costs $80 and $400 respectively. Approve the $2,000 test and verify the agency export shows $18,000 social, $14,000 search and $8,000 production. The pilot window and actual spend stay fixed.

For a second check, reject a malformed or unsupported proposal, reschedule a market around the December 10 field summit, refresh a campaign revision and replay an existing release. Review SWITCHYARD.md for the 90-second interview script and the triage rubric Sean can personalize.

## Checks run for this export

The migration project passed a clean dependency install, all 147 unit tests and the Pages production build. The 20 Chromium browser cases passed on the original working slice. A separate browser run of the migration build mounted the production files under /switchyard/ and verified both entry points, all four campaign views, public seller home and studio, artwork, fonts, reload persistence and the kit, CSV, readout and snapshot downloads. Sixteen private or unknown paths returned 404. A clean Git staging check excluded the private materials. Actual GitHub publication and live-host checks belong to the connected Claude Code session.
