# Plan-to-Quote: case study and report

A personal, non-commercial practice project in building with AI. Nothing is for sale.

All data is invented demo data. Quoinbury Press is not a real printing shop.

## What it does

A customer sends a message, a sketch or a picture. AI lists the work items and links each one to the words or image area it came from. Plain code prices them from the shop's price list. Unclear items become questions, and sizes read from images need a person to confirm them. Changing quantity, size, material or rush reprices the quote in the browser.

- **AI:** reads and lists. Its output format has no place for a price, and a run with any unknown field is rejected.
- **Code:** checks every quoted phrase against the message, checks image boxes lie inside the image, turns every image size into a question, and does all arithmetic in whole numbers.
- **Public demo:** replays saved runs. It cannot read new requests.

## Final score

`npm run score`, 2026-11-29 13:51 +0800. Model `claude-opus-5-5`. Runs committed in `data/runs/holdout/`. One run, no retries, no tuning afterward. Prompt and code were frozen at `6d86d9c` on `main`.

| Measure | Holdout (12) | Pass mark | Dev (8), tuning data |
|---|---|---|---|
| Correct quotes | 12/12 | 85% | 8/8 |
| Ambiguities asked | 20/20 | 90% | 5/5 |
| Price fields in AI output | 0 | 0 | 0 |
| Text quotes found exactly once | 60/60 | all | 35/35 |
| Image sizes priced without asking | 0 | 0 | 0 |
| Image sizes the AI itself left unasked | 0 | reported | 0 |
| Extra questions | 0 | reported | 0 |
| Failed runs | 0 | | 0 |

Image box placement, judged by eye on 2026-11-29 by a fresh subagent:

| Set | Boxes | Right | Partly | Wrong |
|---|---|---|---|---|
| Holdout | 47 | 45 | 2 | 0 |
| Dev | 20 | 20 | 0 | 0 |

The two "partly" boxes cover only some of the supporting evidence. The checker counted some large boxes as right where the support sat in separate places; a stricter reader might not.

## Misses

No request was scored wrong. The only misses found are the two partly placed holdout boxes above. The checker returned counts only, so they are not identified and its per-box judgments are not in the repo.

## Read the score with care

A perfect score here is weak evidence of how this would do with real customers.

- **Same model family wrote and took the test.** The holdout was written and checked by subagents of the build, on a Claude model, and read by Claude. Their idea of "unclear" is likely close to the reader's.
- **The tidy spec helps.** Test writers and the reader worked from the same short rules and a six-product price list.
- **Dev was passed on the first prompt,** so it was too easy to show weak spots. The prompt was never tuned.
- **Images are rendered or drawn by code.** Real phone photos, bad handwriting and glare were not tested.
- **Small set.** With 12 requests, one miss would move the score by about 8 points.
- **Run once.** Each request was read once, so variation between runs is unmeasured. Retries inside Claude Code, if any, are not recorded.
- **Some zeros come from the design.** The output format is constrained, a run with a bad quote is rejected before quotes are counted, and code turns every image size into a question. The informative results are the quotes, the 20 asked ambiguities and the 0 image sizes the AI itself left unasked. The price check looks at field names, not at the wording of questions and notes.
- **Not scored:** whether a quoted phrase really supports its line or field, how questions are worded, and suggested values. Only image boxes were judged by eye.
- **Image requests are mostly reading.** In the tuning images, and in the holdout images the final reviewer viewed, the order is written out legibly. Identifying a product from a photo alone is barely tested.
- **The public demo shows tuning data.** All six demo requests come from the dev set.
- **Hashes** cover the prompt, `schema.ts`, the price list and each request, not `src/pricing/catalog.ts`, which builds the product options sent to the model. It did not change around the final run.
- **Asking is the AI's job.** Code forces a question only for image sizes. A value outside the price list fails the run. Noticing that something is vague or contradictory depends on the model.
- **Independence is by rule.** The repo is public and one program wrote everything. The holdout's author was started before any builder code was written, and finished while the build went on in another folder. Its commit (author time 13:30:14 +0800, kept on the commit in pull request 4) is earlier than the first commit of the reading code and prompt (13:31:05), but only by 51 seconds, so those files were probably already being written. Pricing code was committed earlier, at 13:28. These times are self-reported. The author worked from the spec in a separate copy of the repo. `main` squashes this history, and the holdout reached `main` after the last tuning-set runs. Prompt, reading and pricing code did not change between that merge and the final run. The builder did not open the holdout; it saw only file names and sizes in git output, counts from the two subagents, and the score.
- **How the holdout was checked.** Its author entered amounts by hand and recomputed totals with its own throwaway script, not the app's code; the spec asked for hand work. A second subagent wrote its own reading before opening each answer file and agreed on 12 of 12 after correcting one slip of its own. It finished some totals after seeing the answers. It changed nothing. The author also read the shared rules file and git file listings outside its brief, and reported opening no builder code or dev data.
- **One unclear rule.** The spec does not say whether an irrelevant remark may become an `other` note. The prompt and the expected answers both treat it as no.

## Other checks

Run on 2026-11-29 13:51 +0800 at `5d717c8` (frozen code plus the final runs).

| Command | Result |
|---|---|
| `npm run verify` | lint, typecheck, 84 tests and build passed; `src/pricing/` coverage 100% on all four measures |
| `npm run test:e2e` | 12 passed in Chromium against a plain static server (`scripts/serve.ts`) |

The browser tests cover all six requests with source links both ways, no total while a question is open, no network request while repricing, keyboard use, a 375 px width, and no serious or critical axe findings with questions open and answered. The repricing update took 6.6 ms on the build machine (limit 100 ms). "Announced" is checked as an `aria-live` region on the total; it was not tested with a screen reader.

The layout was also checked in screenshots of a real Chromium window at 1280 px and 375 px.

## Success criteria

| # | Criterion | State |
|---|---|---|
| 1-3 | Verify and score pass, marks met, worked examples exact | Marks met and examples exact. Criterion 1 names `main`: it is met only once the final pull request has passed CI and merged |
| 4-7 | Six requests with links, fast offline repricing, no early total, browser and accessibility checks | Met, with the screen reader limit above |
| 10 | Static server build; Vercel URL | Static met. **Vercel not done: the owner has not connected it** |
| 11 | README and changelog | Met |

## Hosting

Vercel Hobby, to be connected by the owner: Node 24, `npm run build`, output `dist/`. This is a personal, non-commercial practice project (the owner's statement, 2026-11-29). [Vercel's terms](https://vercel.com/legal/terms) limit Hobby to "personal or non-commercial use". If the project's use becomes commercial, for example by promoting paid services, check the terms again; whether a monetized video changes this was not checked. The terms also allow AI training on Hobby content unless you opt out in account settings. The build uses no Vercel features.

## Blocked and skipped

- **Approval:** the build started only after the owner approved the spec themselves.
- **Leftover preview server:** one preview server started for screenshots was left running on port 4104 on the build machine.
- **shadcn:** its CLI failed on a nested npm call, so three components were written from its registry. Its optional MCP setup was skipped.
- **Not deployed.**
- Decisions made while building are in `docs/DECISIONS.md`.

## For a person to check

1. The name "Quoinbury Press": only a quick web search, no trademark check.
2. The look, on a real phone and desktop. Image boxes are small on a phone.
3. A screen reader pass.
4. Real phone photos and real handwriting, before making any claim about them.
5. Whether the holdout requests sound like real customers. Read them only if no more tuning is planned.
