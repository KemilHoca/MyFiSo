import { execFileSync } from 'node:child_process';

/** Applies Prisma migrations to the test database before e2e suites run. */
export default function setup(): void {
  if (!process.env['DATABASE_URL']) return;
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}
