# Switchyard

Switchyard is Sean Gillespie’s independent campaign operations prototype. Review an incoming enterprise request, build a regional creative kit, release one market while another is held, and use pilot evidence to approve a capped budget change. All campaign records and performance figures are synthetic.

The live build is at https://nativebees.github.io/Switchwork-Campaign-Ops/.

## Run it

Use Node 22.12 or newer. The Pages workflow builds with Node 24.

```sh
npm ci
npm run dev
```

Open http://localhost:5173/switchyard.html. Decisions, edits and receipts save in the browser. Workspace settings resets the campaign demo.

## The control room

The control room opens on a station platform. A copper streamliner brakes into the station over 14.5 seconds, the switch lantern blinks, three palm crowns sway and the headlight warms once the train has stopped. Three controls sit on the artwork: pause or play the motion, replay the arrival, and view the artwork at full size. A system set to reduced motion gets the parked train with no movement.

Workspace settings offers the original railway junction engraving as a still alternative. The choice is remembered in the browser.

## Check it

```sh
npm run check
npx playwright install chromium
npm run test:e2e
npm --prefix connector ci
npm --prefix connector test
```

`npm run check` runs the typecheck, the unit tests and a production build. The browser tests cover the campaign workspace and the seller journey from the server root, and the station scene on the GitHub Pages build mounted under a repository-style subpath.

## GitHub Pages

`.github/workflows/pages.yml` runs on every push to `main` and on manual dispatch. It installs the locked dependencies, runs the unit and browser tests, builds with `npm run build:pages` and publishes only `dist-pages/`. The repository setting is Settings, Pages, Build and deployment, Source: GitHub Actions.

The Pages build opens the control room at the site root. Campaign routes use URL hashes, so a deep link such as `#/campaign/studio/review-desk` survives a reload under the repository path. The seller studio stays at `#/studio`. Font and library licences are in `public/notices/` and ship with the site.

## Documents

- [What Switchyard does, the 90-second walkthrough and the demo boundaries](SWITCHYARD.md)
- [Who did what](AUTHORSHIP.md)
- [Local MCP connector](connector/README.md)
- [Migration notes and acceptance checks from the first handoff](HANDOFF.md), with its [deployment prompt](CLAUDE_CODE_PROMPT.md)
- [Original seller project documentation](README.fieldwork.md)
