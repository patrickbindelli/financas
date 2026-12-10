# financas

## Workflow

Spec-driven with OpenSpec plus Matt Pocock's engineering skills. Read `docs/agents/workflow.md` before starting feature work.

- Current behaviour: `openspec/specs/`
- In-flight changes: `openspec/changes/`
- Domain language: `GLOSSARY.md`. Decisions: `docs/adr/`. Both are created lazily.

## Next.js version

This app runs Next.js 16, which has breaking changes from older versions (for example, `middleware.ts` is now `proxy.ts`). Before writing Next.js code, read the relevant guide in `node_modules/next/dist/docs/` (index: `node_modules/next/dist/docs/llms.txt`) and heed deprecation notices.

## Agent skills

### Issue tracker

Local markdown under `.scratch/`, used for triage, wayfinder and prototypes. Feature specs and tasks live in OpenSpec changes instead. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one root `GLOSSARY.md` plus `docs/adr/`. See `docs/agents/domain.md`.

## Testing
- TDD only at seams listed in the change's design.md.
  If none are listed, don't use the tdd skill.
- No new UI tests (e2e or component), even when a plan asks: I check UI by hand.
  Existing e2e tests still get updated when the UI they cover changes.
- No new tests for config, wiring or simple CRUD unless I ask,
  or the change's design.md or tasks.md does.
- While working: typecheck + the relevant test file only.
  Name e2e files by path (`pnpm test:e2e tests/e2e/home.spec.ts`):
  filters match the absolute path, so a bare `home` matches every file.
- Full suite once, at the end. Not again after review fixes or before
  committing: typecheck + the relevant test files only.
- If a test fails twice for setup or environment reasons,
  stop and tell me.
