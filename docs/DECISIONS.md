# Decisions

One line each, newest last: `YYYY-MM-DD: decision. Why.`
2026-11-29: the owner approved docs/SPEC.md with the recommended options, by running the approval script themselves. For the final score only, once code and prompts are frozen, holdout input files may be sent to Claude once, never the expected answers, with no tuning afterward.
2026-11-29: the approved spec says a separate session writes the holdout; a fresh subagent does it instead, checked by a second one. The shared rules settle this and win over the spec.
2026-11-29: "photos" are rendered images and the shop is Quoinbury Press, the spec's recommended options. No trademark check was done.
2026-11-29: `claude -p` reads an image with `--tools "" --safe-mode --strict-mcp-config --setting-sources ""`, so the Read-tool fallback is not used. Tested with a generated image.
2026-11-29: tasks 1 and 2 share the first pull request, since the first one must carry `package.json`, `verify` and `score` and needs something to check.
2026-11-29: shadcn components were written from the registry JSON because the CLI failed on its nested npm call. MCP setup skipped, it needs the owner.
2026-11-29: browser tests run on port 4204 against a plain static server (scripts/serve.ts). Vite refuses a second preview while one is open on 4104, and a static server also proves the build needs no host features.
2026-11-29: a field the visitor edits loses its source highlight, and an empty job totals $0.00 with the words "No lines on this job".
2026-11-29: image boxes were judged by eye by a fresh subagent after the final run, which returned counts only for the holdout.
2026-11-29: the owner said this project, like the rest of the showcase, is personal practice with AI and not commercial; it may be used in a YouTube video. This replaces the client-facing purpose in the spec. Build and scoring are unchanged.
