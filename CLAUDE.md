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
