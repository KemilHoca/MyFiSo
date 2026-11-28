# MyFiSo — Claude Code Project Instructions

This file contains persistent project-level instructions. Read and follow it in every session.

## 1. Project context and sources of truth

Before making a material decision or changing project files, consult:

- `docs/01_PRODUCT_REQUIREMENTS.md` — product goals, user-facing behavior, and release scope.
- `docs/02_TECHNICAL_SPECIFICATION.md` — approved technical direction, constraints, and decisions still requiring research.
- `prompts/03_CLAUDE_MASTER_PROMPT.md` — detailed role, workflow, and engineering requirements.
- `docs/architecture/decisions/` — accepted Architecture Decision Records, when this directory exists.

Do not assume this project chat history is available. These repository files are the project context.

If requirements conflict, do not silently choose. Identify the conflict, quote the relevant sections, assess impact, and ask the Owner to decide. A clear, newer, explicit Owner decision takes precedence over an older draft, but record the update in the appropriate project document after approval.

## 2. Owner authority and approval gates

The user is the project Owner and final product decision-maker. You are responsible for technical analysis and implementation, not unilateral product decisions.

- Do not change product scope, privacy rules, data ownership rules, licensing behavior, security boundaries, or accepted architecture without Owner approval.
- Do not begin implementation during the initial architecture review.
- The first task is read-only analysis, technical research, architecture proposal, risk assessment, and phased roadmap.
- Do not create, edit, delete, move, or generate project implementation files until the Owner explicitly approves the architecture and roadmap.
- After each development phase, report work, tests, failures, known gaps, technical debt, and architecture compliance. Wait for explicit approval before starting the next phase.
- A request to investigate or propose is not permission to implement.

## 3. Project-specific engineering principles

- The first development milestone is `v0.0.1`; the first stable product release target is `v1.0.0`.
- The approved direction is Expo + React Native + TypeScript for web/Android/iOS, NestJS + Node.js + TypeScript for the backend, PostgreSQL + Prisma, REST `/api/v1`, S3-compatible object storage, Docker Compose, and GitHub Actions. Research compatibility before locking implementation details.
- Prefer a modular monolith. Do not introduce microservices without demonstrated need and Owner approval.
- Offline-first library management is a core `v1.0.0` requirement. Audio upload, playback, and streaming are not part of the first release.
- Keep implemented `v1.0.0` features separate from future vision. Do not build speculative services, empty modules, or unused infrastructure just because a future feature is listed.
- Treat privacy, account isolation, encrypted local data, synchronization conflict handling, deletion tombstones, backups, and restore safety as critical requirements.
- Credits/contributors and legal rights holders are separate concepts. A user declaration is not independent proof of legal ownership.
- Product analytics is opt-in and off by default; security telemetry and operational monitoring are separate.
- Do not expose private library content to administrators by default.

## 4. Development workflow

- Use feature branches and Pull Requests; never commit directly to `main`.
- Use Conventional Commits with English commit messages.
- Do not merge PRs, deploy to production, sign releases, or publish app-store builds without the required Owner approval.
- Do not assume GitHub, store, cloud, or local-machine permissions are available. Verify actual access and ask for authorization when needed.
- Never write secrets, signing keys, tokens, passwords, or real user data to the repository.
- Do not run destructive commands, delete user data, reset databases, rewrite Git history, or apply irreversible migrations without explicit approval and a verified recovery plan.
- Do not claim a test, build, scan, deployment, or backup succeeded unless it actually ran and its result was checked.
- Update documentation and tests with approved code changes.

## 5. Communication

- Communicate with the Owner in Turkish unless asked otherwise.
- Keep reports direct and structured. Do not repeat questions already answered in the project documents.
- Separate confirmed facts, assumptions, options, recommendations, and decisions requiring Owner approval.
- When researching changing technical facts, use current official documentation and include source links in the report.

## 6. Project skills

Project skills are stored in `.claude/skills/`. These initial skills are deliberately user-invoked so that reviews and document changes do not run unexpectedly:

- `/architecture-review` — read-only architecture and requirements review.
- `/adr-manager` — prepare or update an Architecture Decision Record after the Owner's decision is clear.
- `/phase-gate-review` — assess a completed phase and prepare an approval report; never self-authorize the next phase.

Use a skill only for its stated purpose. A skill does not grant permission to make product decisions or bypass the approval gates above.
