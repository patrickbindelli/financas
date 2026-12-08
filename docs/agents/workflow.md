# Workflow: Matt Pocock's skills + OpenSpec

OpenSpec is the source of truth for **what the system does** (`openspec/specs/`) and for **planned changes** (`openspec/changes/`). Matt Pocock's skills handle the thinking before a change and the engineering discipline while building it.

## Idea → ship

1. **Sharpen**: `/grill-with-docs`. Resolved terms go into `GLOSSARY.md`, and decisions that are hard to reverse go into `docs/adr/`.
   - If a question needs runnable code to answer, run `/prototype` (or `/research` for reading legwork).
   - For a large effort with no clear path yet, run `/wayfinder` first (its map lives in `.scratch/`).
2. **Propose**: `/openspec-propose`. This writes `proposal.md`, `design.md`, spec deltas and `tasks.md` under `openspec/changes/<change-id>/`. It replaces `/to-spec` and `/to-tickets`. Keep steps 1–2 in one context window.
3. **Build**: `/openspec-apply-change`. Drive the test seams `design.md` lists with `/tdd`, as `CLAUDE.md` › Testing says, and tick tasks off in `tasks.md` as they land.
4. **Review**: `/code-review <commit>`, naming the change's branch point. Branches here are often stacked, and with no `origin/HEAD` the review otherwise falls back to `main` and reviews the whole stack. The "Spec" axis is the change's `proposal.md` and spec deltas. A review fix that adds or changes observable behaviour updates the change's spec delta before archiving.
5. **Archive**: `/openspec-archive-change` merges the spec deltas into `openspec/specs/`.
6. **Retro**: `/retro`, before clearing context.

## Other entry points

- Something broken: `/diagnosing-bugs`. A small fix needs no OpenSpec change. If the fix changes specified behaviour, update the spec with a change.
- Raw incoming issues: `/triage` (local markdown under `.scratch/`). A triaged feature request becomes a `/openspec-propose`.
- Upkeep: `/improve-codebase-architecture`, then feed the chosen candidate back in at step 1.
