# Contributing to MyFiSo

Thank you for your interest. MyFiSo is in early development; product scope is decided by the project
Owner (see [docs/01_PRODUCT_REQUIREMENTS.md](docs/01_PRODUCT_REQUIREMENTS.md)).

## Development setup

Requirements: Node.js 24 LTS (`.nvmrc`), pnpm 12, Docker.

```sh
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm db:up                      # PostgreSQL 18 (127.0.0.1:5432) + Mailpit (http://localhost:8025)
pnpm --filter @myfiso/api exec prisma migrate deploy
pnpm --filter "@myfiso/api..." run build && pnpm --filter @myfiso/api start
pnpm --filter @myfiso/api start:worker   # second terminal: sends queued e-mails
# API: http://localhost:3000/api/v1/health  ·  docs: http://localhost:3000/api/v1/docs
pnpm --filter @myfiso/app web   # Expo web app on http://localhost:8081
```

Run everything in containers instead: `pnpm stack:up` (migrations, API, worker, PostgreSQL and
Mailpit). E-mails sent in development never leave your machine; read them in Mailpit.

### Owner account and server commands

The Owner is never hard-coded (ADR-0014). To make a local account the Owner, register and verify it
in the app, then print a one-time code and enter it under **Security → I have an Owner setup code**:

```sh
pnpm --filter @myfiso/api cli owner:bootstrap-code --email you@example.test   # after building the API
# in containers: docker compose -f infra/docker/compose.dev.yml exec api node dist/cli.js owner:bootstrap-code --email you@example.test
```

The Owner must set up two-step verification before doing anything else. If the Owner loses both
the authenticator and the recovery codes, `owner:reset-2fa --confirm` removes 2FA and signs out all
Owner sessions; the password stays the same.

`TOTP_ENCRYPTION_KEY` encrypts 2FA secrets. Development and tests fall back to a built-in key; in
production it is required (`node -e "console.log(crypto.randomBytes(32).toString('base64'))"`) and
must be backed up, because losing it makes every enrolled authenticator unusable.

### Testing on an Android phone or emulator

Native clients authenticate with bearer tokens, so they need no cookie or `APP_ORIGIN` setup. The
development API listens on `127.0.0.1` only, on purpose. Reach it from the device through USB with
`adb reverse` instead of exposing it on the network:

1. Install Android SDK Platform-Tools (`adb`); for an emulator, Android Studio. On a phone, turn
   on USB debugging, connect it and check `adb devices`.
2. Start the API and worker (`pnpm stack:up`), then forward the API and Metro ports:

   ```sh
   adb reverse tcp:3000 tcp:3000
   adb reverse tcp:8081 tcp:8081
   ```

3. Run `pnpm --filter @myfiso/app start` and press `a`. The app opens in Expo Go (SDK 58) and
   the default `EXPO_PUBLIC_API_URL` (`http://localhost:3000`) reaches the API on your computer.
   Repeat the `adb reverse` commands after reconnecting the device.
4. E-mail links point to the web app (`APP_ORIGIN`). Open them from Mailpit in the browser on your
   computer; the result applies to the account everywhere.

Do not bind the API to `0.0.0.0` or open a public tunnel to it for testing. Preview APKs from EAS
cannot reach `localhost` and refuse plain HTTP; they need a deployed HTTPS API (staging, `v0.6`).
iOS needs a Mac or an EAS development build and an Apple Developer account (decision D16).

`packages/domain` holds the validation schemas and API types shared by the API and the app. It is
compiled to `dist/`; recursive commands (`pnpm build`, `pnpm test`, …) build it first. After
changing it, run `pnpm --filter @myfiso/domain build` before running a single app or the API.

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
