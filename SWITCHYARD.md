# Switchyard

Switchyard is Sean Gillespie’s independent portfolio prototype for campaign operations. The interview scenario follows a $40,000 field request for a US and German webinar. The control room opens on the three decisions that need an operator. The artwork illustrates a practical feature of the product. One market can proceed while another waits for its reviewer.

The editable starting point was the public React and TypeScript checkout of nativebees/Fieldwork-LMS at eb5fc8d. The supplied Fieldwork-preview.html contains the unpublished rendered seller experience. Its embedded styles, fonts and imagery informed the layout. Switchyard uses Claude-inspired warm paper, charcoal and terracotta, with sage for approvals. The full private handoff includes the supplied seller preview byte-for-byte. It opens from Workspace settings when using the offline handoff. The GitHub Pages build exposes the public seller studio instead. Unpublished Cursor source files were unavailable.

## Run the prototype

For the quickest walkthrough, open Switchyard-preview.html from the full ZIP. The standalone file contains the application, fonts, original rail illustration, campaign creative, original seller preview and an editable source download. Its Downloads menu also saves a fresh copy of the portable app. In the full migration ZIP, this file is under artifacts/ alongside the editable switchyard/ folder.

For development, use Node.js 22.12 or newer and open the extracted switchyard folder in Cursor. From the parent directory run these commands.

```sh
cd switchyard
npm ci
npm run build
node scripts/package-preview.mjs
npm run dev -- --host 0.0.0.0
```

Open http://localhost:5173/switchyard.html on the computer that runs Vite. The same workspace is available at /#/campaign/control. The original seller routes start at /#/ and /#/studio. The build uses a relative base for static hosting under a subdirectory. Private packaging uses private-reference/fieldwork-preview.html and writes local downloads to ignored handoff directories. For GitHub Pages, run npm run build:pages and deploy dist-pages/. The root opens Switchyard, and /#/studio opens the public seller studio.

## The control room artwork

The control room opens on a station platform. A copper streamliner arrives over 14.5 seconds, the switch lantern blinks, three palm crowns sway and the headlight warms after the stop. The original railway junction engraving remains available as a still alternative in Workspace settings.

| Decision | Why |
| --- | --- |
| The scene's controls sit on the artwork: pause or play, replay the arrival, view at full size | Motion that starts by itself needs a pause control next to it. Putting the controls on the plate keeps the rest of the workspace free of anything that is about the illustration. |
| The artwork choice is a preference in Workspace settings, saved in the browser | The handoff compared the two plates through a design review bar across the bottom of the app. A shipped workspace has no review bar, and the choice still has a home. A campaign reset leaves it alone. |
| One scene clock for the visit | The arrival keeps its place across route changes and in the artwork viewer, so the enlarged plate matches the hero frame for frame. |
| Reduced motion shows the parked train | The lantern is lit and the headlight is warm, with no movement. The motion control is disabled and says why. |
| Campaign records keep saving in the browser | The handoff held state for one session only. The saved workspace, its storage fallback and the cross-tab check were already here and tested, so they stayed. |
| The scene's source lives in `src/campaign/platform/` | The folder is named for what it draws. Its layers are in `public/campaign/`, and the Pages build copies only the files the site uses. |

## A 90-second interview walkthrough

| Time | Action | What to say |
| --- | --- | --- |
| 0–20 s | In Control room, choose **Confirm the campaign brief**. Confirm the target account segment and success metric, then preview and accept the decision. | “The field request gives me markets and a budget. The target segment and success measure need an owner’s judgment.” |
| 20–35 s | Open **Campaign studio**. Select the webinar and paid placement. Open the German preview. | “The agency, producer and field team work from the same kit. Here is the actual creative, its revision and the missing approval.” |
| 35–60 s | In **Launch review**, compare the unsourced claim with MSG-014 and apply the replacement. Release the US flight. Route the German landing-page review to Lena Vogt, complete signoff and release Germany. | “Global message approval removes one blocker. The second decision belongs to the regional reviewer. Each release has a dated receipt.” |
| 60–90 s | In **Performance**, compare the prior US pilot’s two unit costs, inspect the next-flight plan and approve the capped test. Download the leadership readout. | “Social won on registration cost, $60 to $80. Search won on accepted meetings, $400 to $600. Seventeen accepted meetings and five unattributed registrations warrant a $2,000 test. The overall plan stays at $40,000.” |

Workspace settings includes the readiness summary, snapshot export, seller workspaces and demo reset. The primary case is The Review Desk. Operator Exchange and Systems in Practice supply calendar context. Settings uses the campaign selected in the current workspace.

## What runs

| Path | Implementation |
| --- | --- |
| Demo draft | A deterministic local provider extracts supported fields from the actual request and supplied records. Unknowns remain visible. Sean can confirm or edit values, explain a priority override, and preview the decision before accepting. |
| Claude-assisted drafting | Copy Claude prompt exports the request, permitted records, asset IDs and response schema. Sean uses his own Claude session and pastes a proposal into Import proposal. Validation rejects malformed JSON, unsupported sources, invented claims and unknown asset IDs. The browser requires review before applying changes. A run with synthetic import data verified this path. |
| Launch and media planning | Canonical records drive the queue, calendar, creative previews, local signoffs, release receipts and exports. The demo clock is December 1, 2026 at 09:00 Pacific. Each intake request has a 48-hour triage SLA. Named demo adapters produce simulated receipts. |
| Performance | Immutable observations from the November 23–29 US pilot feed a proposed next-flight test. Approval changes the budget, export and audit trail once. Production, paid social and search remain distinct. |
| Local MCP App | An official SDK stdio server reads an explicitly exported snapshot. The tool and the linked inline resource were exercised with a real MCP protocol client, including a snapshot downloaded from the browser. A live Claude host session and remote integrations remain future work. |

All data and receipts are synthetic and browser-local. No accounts, credentials or live media services are needed. The included connectors and adapters make no customer contacts or media purchases.

## Reuse map

| Existing source | Campaign use |
| --- | --- |
| src/main.tsx and src/lib/router.ts | Workspace entry and existing seller hash routes. Campaign routes have their own /campaign namespace. |
| src/styles/index.css | Bundled Newsreader, Instrument Sans and IBM Plex Mono, typography tokens and focus treatment. |
| src/components/ui/Modal.tsx and primitives.tsx | Focus-trapped intake and decision drawers, icon controls and keyboard focus restoration. |
| src/components/ChangeList.tsx and src/lib/download.ts | Before-apply comparison, clipboard copy and file downloads. |
| src/components/studio/Journey.tsx, Inspector.tsx and ProposalDialog.tsx | Interaction references for the campaign delivery sequence, selected-asset editor and proposal review. |
| src/campaign/model.ts, readiness.ts and performanceRules.ts | Versioned fixtures, shared market readiness and pilot calculations. Connector and UI call the same readiness selector. |

## Verification

Run the project checks from the switchyard directory.

```sh
npm run check
npx playwright install chromium
npm run test:e2e
npm --prefix connector ci
npm --prefix connector test
```

The browser suite covers incomplete intake, field confirmation, prompt/import validation, preview-before-apply, accepted revision persistence, asset changes, calendar consistency, regional signoffs and repeated receipts. It also checks the buyer CSV, leadership Markdown, $40,000 total, narrow layouts, keyboard operation, seller journey and isolated resets. In the build environment, Playwright used the installed system Chromium. An offline Chromium run exercised the standalone HTML with every supporting network request blocked. Managed Chromium prevents direct file-scheme navigation, so the portable file was tested as a single document on a loopback origin.

See connector/README.md for the exact command to run the local protocol harness against a downloaded browser snapshot.

## Make the triage decision yours

Before presenting, review priorityScore in src/campaign/intakeRules.ts. The fixture uses spend cap as an impact proxy, launch proximity for urgency and the number of markets for coordination load. Replace those weights or signals with the factors you actually used to prioritize requests. Adjust the explanation beside the override in Intake.tsx and the neighboring tests so you can demonstrate one case where your judgment changes the queue.
