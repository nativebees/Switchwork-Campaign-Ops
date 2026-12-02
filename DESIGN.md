# Design

Fieldwork is a guide with a warm editorial voice: paper surfaces, a strong serif hierarchy, generous space and one thing to do at a time. Version 0.2 kept the palette and type from the first build and changed the shape. Controls are pills, working surfaces have soft corners, and each page opens on a single focal point. These are Fieldwork's own choices, inspired by Claude's visual language. They are not a reproduction of Anthropic's website or an assertion about official typography.

## Tokens

All tokens live in `src/styles/index.css` under `@theme`. `src/styles/tokens.test.ts` reads that file and asserts the contrast of every text pairing, so the check cannot drift from what ships.

| Token                       | Value                 | Use                                                      |
| --------------------------- | --------------------- | -------------------------------------------------------- |
| `canvas`                    | `#FAF9F5`             | Page background                                          |
| `paper`                     | `#FFFFFF`             | Working surfaces                                         |
| `surface`                   | `#E8E6DC`             | Subtle fills, segmented controls                         |
| `surface-soft`              | `#F3F1EA`             | Footers of cards, quiet panels                           |
| `ink`                       | `#141413`             | Primary text, primary buttons                            |
| `ink-2`                     | `#5C5B57`             | Secondary text                                           |
| `ink-3`                     | `#6E6C66`             | Tertiary text on light surfaces only                     |
| `rule`                      | `#E5E2DC`             | Hairlines                                                |
| `rule-strong`               | `#CFCBC2`             | Section rules, card borders                              |
| `control`                   | `#8F8C84`             | Input borders, 3:1 against paper                         |
| `terracotta`                | `#D97757`             | Selected states, small accents, the focus mark in charts |
| `terracotta-deep`           | `#A8482A`             | Terracotta text and filled buttons, 5.8:1 with white     |
| `sage`                      | `#788C5D`             | Supporting structure                                     |
| `sage-deep`                 | `#4C6035`             | Positive text                                            |
| `ochre-deep` / `ochre-wash` | `#7A5A12` / `#F7EFD9` | "Needs review" states                                    |

The base terracotta and sage are too light for small text (3.1:1 and 3.7:1 on white), which is why the deep variants exist. A test pins that fact.

## Type

| Role               | Family                                   | Notes                                              |
| ------------------ | ---------------------------------------- | -------------------------------------------------- |
| Titles             | Newsreader (variable, optical size axis) | Account, program and lesson titles, sponsor speech |
| Controls and body  | Instrument Sans (variable)               | Navigation, forms, instructions                    |
| Technical metadata | IBM Plex Mono                            | Rule ids and the export preview only               |

Fonts are bundled from Fontsource under the SIL Open Font License, Latin subset only, with system fallbacks. There is no font CDN at runtime. Metrics in columns use tabular figures.

## Layout

Every view has one focal point. On the welcome page it is a working demonstration: choose a line in the Smart Report and the question it raises appears beneath it. On the Signal page it is the Smart Report itself. In the rehearsal it is the current choice. In the studio it is the journey. In the preview it is the lesson. In the review it is the comparison.

The studio is a three-column workbench on wide screens: a 240px lesson library, a flexible journey and a 300px inspector. Below 1024px the columns stack in the same task order. The library becomes a horizontal strip and the inspector opens as a drawer from each lesson's edit button.

Controls are fully rounded. Working surfaces use a 16 to 20px radius, and the two radii mean different things: a pill is something to press, a soft rectangle is something to read. Shadow appears where something floats above the page: the Smart Report, the guide dock, a dragged card, a dialog. A faint static paper grain sits on the canvas as an inline SVG.

Small labels are sentence case in the sans face. The first build used uppercase tracked labels and middle-dot meta lines everywhere, and they made every section look the same.

## The one loud moment

Boldness is spent in one place. When the sponsor says what the real problem is, the rehearsal shows her words in a large serif on a full ink panel, the only dark block of that size in the journey. Everything around it stays quiet so the turn in the story is the thing a visitor remembers. The same quote reappears smaller on the Build and Prove pages, on paper, as a reference and no longer as an event.

Sponsor and seller lines read as a conversation: a small initial for the sponsor, a dark bubble for the seller, and no repeated speaker label above each line. Screen readers still hear who is speaking.

## Progressive pages

The first build showed everything at once. Now each page starts with its first decision and reveals the next part when the visitor acts.

On the Signal page the order is: the Smart Report alone, then "Read it like a seller" once the standout workstream is opened, then the conversation plan once the visitor asks for it, then the route to the rehearsal once a call is recorded. The wider usage analytics and the two other signals sit in a closed section at the foot of the page. A visitor who has already recorded a call sees every stage on return, so nothing is hidden from someone coming back.

On the Build page the customer's constraint sits above the journey with one primary action, "Preview all", and the individual suggestions fold away behind "See each change". The rehearsal's side rail holds the five criteria and nothing else.

On the Prove page the story stays open (initial call, constraint, revision, export) and the three evidence sections collapse to a one-line reading each. The statement that adoption figures are unchanged stays visible whether or not its section is open.

A revealed stage scrolls itself into view and moves focus nowhere, so keyboard and screen reader users keep their place. The action that triggered it is announced through the live region.

## The Smart Report card

The card is modeled on the documented feature. Its breadcrumb, section names, units and sharing line come from the help article: workstreams, task outcomes, most common pain points, recommendations, sessions and spend at list price, a period of up to 28 days, and "User" in place of names when attribution is off. The layout is Fieldwork's own, because the real screen was not available to copy, and the card is tagged "Synthetic report, modeled on the real feature".

Each workstream row pairs two bars: share of sessions in terracotta and share of spend in blue, with both figures printed beside them. Choosing a row dims the bars of the others and keeps their text at full contrast.

## Interaction

Drag and drop uses dnd-kit. A lesson can be dragged from the library into the journey, and lessons can be reordered within and across modules. The second module's header sits inside the sortable list, so dragging past it moves a lesson between modules without a separate container.

Keyboard users get the same actions. The drag handle is a focusable button: space picks up, arrows move, space drops, escape cancels. Each step announces the resulting position, for example "would move to position 3 of 4, in Repeat it with confidence". Move up and move down buttons are a second route, and the library's plus button adds a lesson without dragging. On touch screens only the handle starts a drag, so the page still scrolls.

Nothing replaces the author's work without consent. Every tailoring action and every change suggested by the customer's constraint opens a preview that lists each change, and the author applies or cancels it. Removing a lesson shows an undo bar that stays until dismissed.

Motion answers an action. Bars draw when a report section opens, headline figures count up once, a revealed stage rises into place over about half a second, and collapsible sections open by animating their height. There is one unprompted moment in the whole app: on the welcome page the bars draw and the standout row selects itself. Sections do not fade in on scroll and cards do not lift on hover. `prefers-reduced-motion` reduces all of it to nothing, including the drop animation, the count-up and Pip's blink.

Dialogs and drawers trap focus, close on escape or backdrop click and return focus to the control that opened them.

## Status and colour

Status is never carried by colour alone. Every state has an icon and words: present, missing, needs review, demonstrated, not yet.

This matters more than usual here. The palette validator showed that terracotta and sage are nearly indistinguishable under protanopia (a colour difference of 0.7, where 8 is the target). So the two are never used as the only difference between two states, and the cohort chart does not place them side by side.

## The cohort chart

The cohort breakdown is a table with a thin segmented bar per row, because the reader needs the figures and the bar only shows the split. The chart palette is a fixed order of terracotta `#D97757`, blue `#3F74AD` and green `#7A9A3E`, with neutral grays for other and inactive seats. That set passes the lightness, chroma, colour-vision and contrast checks on white. An unavailable value is drawn as a hatch, never as an empty or zero-length bar. Hover and keyboard focus show each part's name, count and share, and the table carries every number as text.

## Pip

Pip is an original terracotta ink-seed with a folded-paper sprout, drawn as inline SVG in `src/components/Pip.tsx`. It was redrawn for version 0.2 with a shaded body, a proper face and four states: ready, considering, a helpful nudge and task complete. It blinks every few seconds and breathes slowly while it waits in the dock.

Pip is not the Claude logo and is not derived from it. The Claude mark is Anthropic's trademark, this is an independent site, and a hand-redrawn copy would be an altered logo. An original character avoids all three problems.

Pip lives in the guide dock, a launcher fixed to the bottom corner of every page. The dock opens to a small conversation panel with suggested questions for the current step and a prompt box. It never opens by itself, it closes with its minimize button or the escape key, and focus returns to the launcher. Pages can hand it a question, for example "Why not just pitch the skill?" on the Signal page. Its header always shows the answer mode, which reads "Scripted answers" in this build.

Inline, Pip still appears in three situations: when asked on a recommendation, after an unsuccessful practice attempt, and when an attempt meets every criterion. It never claims to have feelings. Its copy is about the decision, for example "This could be an access issue. Check the permission before assigning training."

## Persistent boundaries

A strip at the top of every page shows "Independent portfolio concept by Sean Gillespie", "Demo · synthetic customer data", the coaching mode and the save state. The coaching label comes from the active provider, so it reads "Scenario coaching" unless a real provider is available. The "How this works" drawer holds the synthetic and live boundaries, the architecture, the source list and whether visits are being counted, which keeps technical explanation out of the learning flow.
