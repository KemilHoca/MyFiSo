---
name: phase-gate-review
description: Reviews a completed MyFiSo development phase against its approved scope, acceptance criteria, tests, security, documentation, and architecture before the Owner approves the next phase.
disable-model-invocation: true
---

# MyFiSo Phase Gate Review

## Purpose

Assess whether a development phase is complete and prepare an evidence-based gate report. This skill never authorizes the next phase on behalf of the Owner.

## Inputs to inspect

1. `CLAUDE.md` and the PRD/technical specification.
2. Approved phase plan and acceptance criteria.
3. Relevant ADRs.
4. Current Git branch, status, commits, and PR diff.
5. Test, lint, typecheck, build, security scan, and CI outputs available for the phase.
6. Documentation and changelog updates.

## Review rules

- Compare the actual diff and evidence to the approved scope. Do not rely only on a developer's summary.
- Run appropriate non-destructive checks when the environment supports them. Ask before expensive, destructive, production-connected, or data-mutating operations.
- Never reset databases, delete files, rewrite history, apply irreversible migrations, or deploy as part of this review.
- Do not claim checks passed if they were not run. Record exact commands and actual outcomes.
- Separate `Passed`, `Failed`, `Not run`, and `Blocked` checks.
- Identify scope creep, unapproved decisions, security/privacy regressions, data-loss risks, unresolved bugs, flaky tests, and technical debt.
- Verify documentation and ADR updates where relevant.
- Check that no secrets or real user data entered the repository.
- If critical or high-severity defects remain, recommend blocking the gate.
- Do not merge a PR, publish a release, deploy, or start the next phase unless the Owner separately authorizes it.

## Required report format

Present the report in Turkish:

1. Phase name and approved objective
2. Summary of delivered work
3. Acceptance criteria: each marked Passed / Failed / Not run / Blocked, with evidence
4. Tests and commands executed, with results
5. Security, privacy, and data-integrity findings
6. Architecture and ADR compliance
7. Documentation status
8. Known bugs and technical debt
9. Out-of-scope changes or deviations
10. Gate recommendation: Ready for Owner approval / Blocked
11. Exact Owner decision requested

End by waiting for the Owner's explicit approval. Never infer approval from silence or from the phase appearing complete.
