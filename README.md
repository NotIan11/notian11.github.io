# Ian Kim — personal website

Live at **https://notian11.github.io/**

A portfolio dealt as one hand of Texas hold'em. Built with Next.js (static export), React, TypeScript and Tailwind CSS, and deployed to GitHub Pages.

## The pages

| Address | What it is |
|---|---|
| `/` and `/holdem` | The hold'em table. This is the site. |
| `/forecast` | A second design: the past as a line, the future as a distribution. |
| `/draw` | An earlier design: five-card draw over a deck of career cards. |
| `/globe` | The original interactive globe CV, kept for reference. |

## How the hold'em table works

- The page opens **preflop**: only the two hole cards are face up (A♠ "Ian", K♠ "Kim").
- The gold button deals the **flop** (three cards, turned one after another), then the **turn**, then the **river**. Clicking any face-down card does the same.
- The five board cards are the five sections of the portfolio, in this order: **Player**, **Experience**, **Projects**, **Awards**, **Interests**.
- Hovering a face-up card lifts it and makes it glow gold. Clicking it picks it up: the card travels off the table, grows, tilts to the left, the table dims and blurs behind it, and that section's content opens beside it.
- "Put it back", Escape, or a click on the dark area returns the card to its place. It lands raised if the cursor is over its spot, flat otherwise.
- The pot on the left grows with each street. The three chips at the top of the table are the Email, LinkedIn and GitHub links.
- After the river the button becomes **Seat open**, which scrolls to the contact section. A light circles the button's outline, more strongly once the hand is dealt.
- Below the table there is only the contact section.

## How the forecast page works

- One solid line is the past. Everything right of today is seventy simulated futures (random walks with drift), with a dashed expected path and a 95% band.
- Drag anywhere, or use the slider, to move through time. Hover a future to highlight it, click one to follow it, and use **Resample the future** to draw a new set. The three percentages on the right count how many futures end in each outcome.
- The dots on the line are dated events only (Tutorium, Hustl, Caltech, UCLA, graduation).
- The five tiles under the headline, **What's known today**, are the same five sections as the hold'em cards. They open the same way: the tile grows into a large plate and its section opens beside it.

## Editing the content

Almost everything you will want to change is in `data/`.

| File | What it holds |
|---|---|
| `data/holdem.ts` | The five cards: name, drawing, title, intro and entries for each section. The forecast tiles read the same content. |
| `data/portfolio.ts` | About text, facts (school, degree, GPA, location), coursework, skills, awards, email, and the resume link. |
| `data/cards.ts` | The deck of individual experiences and projects (title, dates, description, headline numbers) and the contact links. |
| `data/forecast.ts` | Forecast page wording, the dated dots on the line, the outcome labels, and which drawing each tile uses. |
| `data/events.ts` | Content for the globe page only. |

Text in `[BRACKETS]` is a placeholder still to be replaced. At the time of writing: one interest on the Interests card, a "what's next" card in the deck, and the three outcome labels on the forecast page.

The resume is `public/IanKimResume.pdf`. Replace the file to update it.

### Changing a card's drawing

Each card's `art` field in `data/holdem.ts` names a drawing. The drawings live in `components/poker/icon-options.tsx` (thin ink lines with one gold accent, on a 100 × 110 field). That file also keeps the candidates that were considered and not chosen, so swapping one in is a one-word change. The current five:

| Card | Drawing |
|---|---|
| Player | `p-cone`: one path inside a widening cone of uncertainty |
| Experience | `e-descent`: gradient descent stepping down to a minimum |
| Projects | `b-neural`: a small neural network |
| Awards | `p-tail`: a bell curve with the upper tail filled |
| Interests | `c-toppled`: a stack of poker chips with one propped against it |

## Where the code is

| Path | What it does |
|---|---|
| `app/` | One folder per page. `app/page.tsx` is the home page. |
| `components/poker/holdem-experience.tsx` | The table: dealing, the pot, hover, and the picked-up card view. |
| `components/poker/jokers.tsx`, `icon-options.tsx` | The card face and its drawings. |
| `components/poker/sections.tsx` | The contact section (and the lower sections of `/draw`). |
| `components/poker/poker.module.css` | Table styling and animations (card flip, glow, pot chips, button light). |
| `components/forecast/` | The chart, its model (`model.ts`), and the tile detail view. |
| `components/home/` | The globe page. |
| `lib/base-path.ts` | Prefixes paths to files in `public/` so they work on GitHub Pages. |

A few values worth knowing in `holdem-experience.tsx`: `TILT` (how far a picked-up card tilts), `FLIP_S` (how long a card takes to turn), `FLOP_GAP` (the pause between flop cards), and `POT` (the pot's stacks and how many chips each holds on each street).

## Running it locally

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:3000.

To check types:

```bash
npm run typecheck
```

To produce the static site in `out/`:

```bash
npm run build
```

There is no lint configuration in this repository, so `npm run lint` does not run.

## Deployment

Every push to `main` deploys automatically through `.github/workflows/deploy.yml`, which builds the static export and publishes it to GitHub Pages.

The repository is named `notian11.github.io`, so it is served from the root of that address. If it were ever renamed to something else, the workflow would add the repository name as a path prefix on its own; nothing needs editing.

GitHub settings this depends on: the repository is public, and Settings → Pages → Source is "GitHub Actions".

## Design notes

Decisions made along the way, for whoever edits this next:

- The site should not look machine-made. The poker pages use a small fixed palette (felt green, cream, gold, ink) with Bodoni Moda, DM Mono and Libre Franklin; the forecast page is black and white with Geist.
- The table shows one hand, not several. An earlier version walked through three hands with a "blinds up" banner and a ledger; it was replaced by five cards that each open a section.
- Card drawings are diagrams from math, computer science and physics, in ink and gold only, one idea per card.
- Numbers shown on the table have to mean something. The pot and deck used to show counts; those labels were removed.
- On the forecast page, only things with a real date sit on the timeline. The five sections are not events, so they sit off the line as what the forecast is conditioned on.
