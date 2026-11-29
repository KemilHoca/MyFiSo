---
name: adr-manager
description: Drafts, records, or supersedes MyFiSo Architecture Decision Records using the agreed ADR format. Use when the Owner asks to document an architectural or technical decision.
disable-model-invocation: true
---

# MyFiSo ADR Manager

## Purpose

Maintain concise, traceable Architecture Decision Records (ADRs) for material MyFiSo technical decisions.

## Before writing

1. Read `CLAUDE.md`, the relevant PRD/technical specification sections, and existing ADRs.
2. Identify the exact decision and its current status.
3. Confirm whether the Owner has explicitly selected or approved the decision. If not, create only a `Proposed` ADR when the Owner has asked for a draft; otherwise ask for clarification.
4. Do not turn a technical recommendation into an accepted decision.
5. Do not change product requirements, technical specification, source code, migrations, or infrastructure as part of ADR preparation unless separately requested and approved.

## File location and naming

Store ADRs in `docs/architecture/decisions/`.
Use sequential numbering and kebab-case names, for example:

- `0001-modular-monolith.md`
- `0002-offline-sync-conflict-policy.md`

Check existing files before assigning a number. Never overwrite an unrelated ADR.

## Required ADR structure

Use this template:

```markdown
# ADR-NNNN: Decision title

- Status: Proposed | Accepted | Rejected | Superseded
- Date: YYYY-MM-DD
- Decision owner: Project Owner
- Related requirements: links or document sections

## Context
What problem or constraint requires a decision?

## Decision
What exactly was chosen? State boundaries and what was not chosen.

## Options considered
What realistic alternatives were considered?

## Consequences
Positive, negative, security, privacy, performance, cost, and maintenance effects.

## Implementation notes
Only high-level implementation implications; do not implement them here.

## Review triggers
What future condition would justify revisiting this decision?
```

## Updating decisions

- Accepted decisions are immutable historical records. Do not silently rewrite them.
- If a decision changes, create a new ADR that references and supersedes the earlier one.
- Update status to `Superseded` only after the Owner approves the replacement decision.
- Keep the record factual and concise.

## Completion report

After creating or updating an ADR, report its path, number, status, decision summary, related ADRs, and any follow-up documentation that still needs Owner approval. Do not start implementation unless separately authorized.
