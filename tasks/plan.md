# Implementation Plan: Plan-to-Quote V1

Source spec: `docs/SPEC.md`, approved by the owner in commit e79ad3c.

## Order

1. **foundation:** scaffold, verify and score scripts, `.gitattributes`, CI passes, `claude -p` image proof.
2. **pricing:** price list, pure pricing module, worked examples, tests.
3. **reading:** Zod run schema, source checks, conversion to a draft quote, prompt, `read.ts`.
4. **data:** 8 dev requests with expected answers.
5. **scorer:** matching, measures, hash checks, tests.
6. **tuning:** dev runs, prompt changes on dev only.
7. **ui:** job ticket, source links, questions, edits, how-priced, reset. Browser and accessibility tests.
8. **final run:** freeze, run the holdout once, score.
9. **report:** REPORT, README, changelog, handoff.

A subagent, started before any builder code was written, writes the holdout from the spec; a second one checks it.

## Dependencies

1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 8 -> 9. 7 needs 3 and the dev runs from 6.

## Risks

| Risk | Mitigation |
|---|---|
| `claude -p` cannot take images without tools | Prove it in task 1; spec names the fallback |
| Hashes differ between Windows and CI | `.gitattributes` eol=lf, text hashed as LF |
| Holdout leaks to the builder | Only scripts read it; they print counts |
| Final run misses the marks | Report and stop, no rerun |

## Owner decisions already made

- Holdout request files may be sent to Claude once, after code and prompts are frozen. Never expected answers, no tuning afterward.
