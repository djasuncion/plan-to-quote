# Plan-to-Quote

Turns a messy customer request into an itemized quote, and reprices it when the scope changes.

**Status:** V1 built, not yet deployed. All shop, customer and price data is invented demo data.

## Purpose
A personal practice project in building apps and automations with AI. It is not commercial: nothing here is for sale and it is not built for any client. It may appear in a YouTube video. Where older documents (the spec and `AGENTS.md`) speak of a portfolio or of winning clients, this section replaces them.

## Problem
Quoting from messages, photos and sketches is slow and easy to get wrong.

## Solution
AI lists the work items, each linked to its source. Plain code does all pricing from the price list. The AI is told to ask about anything unclear, and code makes a person confirm every size read from an image. The public demo replays saved AI runs; it cannot read new requests.

Results and limits: [docs/REPORT.md](docs/REPORT.md).

## Tech stack

| Part | Choice |
|---|---|
| App | TypeScript, React, Vite, Tailwind CSS, shadcn/ui, static build |
| Checks on AI output | Zod and plain code |
| AI reading | Claude Code (`claude -p`), run locally, saved as replays |
| Tests | Vitest, Playwright, axe, ESLint |

## Run it

Node 24 or newer.

| Command | Does |
|---|---|
| `npm ci` | Install |
| `npm run dev` | Dev server on port 4104 |
| `npm run verify` | Lint, typecheck, tests, build |
| `npm run score` | Score the saved runs, offline |
| `npm run test:e2e` | Browser tests (first: `npx playwright install chromium`) |
| `npm run read -- --set dev` | Re-read the dev requests; needs Claude Code signed in |

The final holdout run is complete, and the script refuses to repeat it. Changing the prompt, `src/reading/schema.ts`, the price list or a holdout request makes `npm run score` fail on purpose, because the saved final runs no longer match.

## Versioning policy
[Semantic Versioning](https://semver.org/), with changes in [CHANGELOG.md](CHANGELOG.md).

## Project Guidelines for AI Contributors
Follow [AGENTS.md](AGENTS.md) and [docs/SPEC.md](docs/SPEC.md). Primary goal: change the scope and the quote reprices. AI output never sets a price; pricing stays in `src/pricing/`.
