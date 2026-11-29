# Contributing to MyFiSo

Thank you for your interest. MyFiSo is in early development; product scope is decided by the project
Owner (see [docs/01_PRODUCT_REQUIREMENTS.md](docs/01_PRODUCT_REQUIREMENTS.md)).

## Development setup

Requirements: Node.js 24 LTS (`.nvmrc`), pnpm 12, Docker.

```sh
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm db:up                      # PostgreSQL 18 on 127.0.0.1:5432
pnpm --filter @myfiso/api build && pnpm --filter @myfiso/api start
# API: http://localhost:3000/api/v1/health  ·  docs: http://localhost:3000/api/v1/docs
pnpm --filter @myfiso/app web   # Expo web app
```

Run everything in containers instead: `pnpm stack:up` (API, worker and PostgreSQL).

## Workflow

- Never commit directly to `main`. Use a branch (`feat/…`, `fix/…`, `docs/…`) and open a pull request.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) in English,
  e.g. `feat(api): add health endpoint`.
- Before opening a PR run `pnpm check` and `pnpm build`.
- Architecture changes need an ADR in [docs/architecture/decisions/](docs/architecture/decisions/).
- Never commit secrets, `.env` files, signing keys or real user data.

## Licensing

By contributing you agree that your contribution is licensed under the
[GNU AGPL-3.0](LICENSE). A contributor agreement policy may be added after legal review.
