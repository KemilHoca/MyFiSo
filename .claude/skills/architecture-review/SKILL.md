---
name: architecture-review
description: Performs a read-only review of MyFiSo product requirements, technical specifications, architecture options, risks, and implementation roadmap. Use when the Owner asks for initial architecture analysis or an architecture review.
disable-model-invocation: true
---

# MyFiSo Architecture Review

## Purpose

Produce a grounded, read-only architecture review before implementation. The Owner must approve the proposed architecture and roadmap before coding begins.

## Required inputs

Read these files in full before forming conclusions:

1. `CLAUDE.md`
2. `docs/01_PRODUCT_REQUIREMENTS.md`
3. `docs/02_TECHNICAL_SPECIFICATION.md`
4. `prompts/03_CLAUDE_MASTER_PROMPT.md`
5. Accepted ADRs in `docs/architecture/decisions/`, if present.

Also inspect the current repository and the local development environment only to the extent needed for planning. Distinguish observed facts from assumptions. Do not infer that the repository is empty or that tools are installed without checking.

## Hard boundaries

- Read-only: do not create, edit, delete, move, or generate project files.
- Do not install packages, run migrations, initialize a database, change Git configuration, create branches, commit, push, or deploy.
- Do not begin implementation or create a working scaffold.
- Use read-only inspection commands where possible. Ask before commands that could modify state, consume substantial resources, expose secrets, or require elevated permissions.
- Do not silently resolve contradictions in the requirements. List them and ask the Owner.
- Do not repeat questions already answered in the specification.

## Review process

1. Summarize the product and its three equal principles: Music Management, Music Identity, and Music Ownership.
2. Extract first-release requirements and explicitly separate future vision from `v1.0.0` scope.
3. Check consistency between PRD, technical specification, and master prompt.
4. Inspect repository state without modifying it. Report branch, uncommitted changes, existing files, and whether it appears to be an initialized repository.
5. Inspect local environment facts relevant to Expo/React Native, Node.js, package manager, Docker, Android tooling, and iOS build limitations. Do not assume all SDKs must be installed immediately.
6. Research current official documentation for proposed frameworks and platform APIs where browsing is available. Cite URLs and dates for version-sensitive claims. Do not invent compatibility.
7. Evaluate high-risk areas: offline-first storage and encryption, multi-account isolation, synchronization/conflicts, deletion tombstones, MP3 metadata parsing across web/native, ZIP import, licensing evidence, object storage, backups/restore, authentication, notifications, and CI/CD.
8. Propose a modular-monolith architecture and domain boundaries. Do not propose microservices by default.
9. Propose the repository/monorepo structure and development workflow, including feature branches, PRs, CI, staging, and Owner-controlled production releases.
10. Identify unresolved technical choices, compare practical options, and recommend one with trade-offs.
11. Prepare phases with deliverables, dependencies, acceptance criteria, test strategy, and risk controls. `v0.0.1` is the first infrastructure milestone; `v1.0.0` is the first stable product release target.

## Required report format

Deliver a Turkish report with these sections:

1. Executive summary
2. Repository and local environment findings
3. Requirements consistency review
4. `v1.0.0` scope and explicit exclusions
5. Proposed architecture and text diagram
6. Domain modules and boundaries
7. Preliminary data model / relationship overview
8. Offline-first and synchronization design
9. Security, privacy, and threat considerations
10. Platform compatibility findings (web, Android, iOS, PWA)
11. Technical choices requiring Owner approval (options, trade-offs, recommendation)
12. Phased roadmap from `v0.0.1` to `v1.0.0`
13. Acceptance criteria and test strategy per phase
14. Risks, assumptions, and unresolved questions
15. Exact decisions requested from the Owner

End by explicitly stating that no implementation files were changed. Wait for the Owner's decision. Do not continue into implementation automatically.
