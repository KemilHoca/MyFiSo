import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { CLI_USAGE, parseCliArgs } from './cli-args.js';
import { CliModule } from './cli.module.js';
import { OwnerCommandError, OwnerService } from './identity/owner.service.js';

/**
 * Server-only administration commands (ADR-0014). They need shell access to the server and
 * are never reachable over HTTP. Output goes to the operator's terminal only.
 */
async function main(): Promise<number> {
  const command = parseCliArgs(process.argv.slice(2));
  if (command.name === 'help') {
    if (command.error) process.stderr.write(`${command.error}\n\n`);
    process.stdout.write(CLI_USAGE);
    return command.error ? 2 : 0;
  }

  // Nest types its options as classes; plain option objects are the documented usage.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
  const app = await NestFactory.createApplicationContext(CliModule, { logger: ['error', 'warn'] });
  try {
    const owners = app.get(OwnerService);
    if (command.name === 'owner:bootstrap-code') {
      const { code, expiresAt } = await owners.issueBootstrapCode(command.email);
      process.stdout.write(
        [
          `Owner bootstrap code: ${code}`,
          `Valid until ${expiresAt.toISOString()} for the account with this e-mail address.`,
          'Sign in to the app with that account and enter the code under Security > Owner.',
          '',
        ].join('\n'),
      );
    } else {
      const { email, revokedSessions } = await owners.resetOwnerMfa();
      process.stdout.write(
        `Owner 2FA reset for ${email}. Signed out ${String(revokedSessions)} session(s). A notice was e-mailed.\n`,
      );
    }
    return 0;
  } catch (error) {
    if (error instanceof OwnerCommandError) {
      process.stderr.write(`${error.message}\n`);
      return 1;
    }
    throw error;
  } finally {
    await app.close();
  }
}

process.exitCode = await main();
