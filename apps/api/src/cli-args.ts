export type CliCommand =
  | { name: 'owner:bootstrap-code'; email: string }
  | { name: 'owner:reset-2fa' }
  | { name: 'help'; error?: string };

export const CLI_USAGE = `MyFiSo server commands (ADR-0014)

  owner:bootstrap-code --email <address>
      Prints a one-time code (valid 30 minutes) that makes the account with this verified
      e-mail address the Owner. Works only while no Owner exists.

  owner:reset-2fa --confirm
      Removes the Owner's two-step verification and recovery codes and signs out all of the
      Owner's sessions. The Owner must set up 2FA again at the next sign-in.
`;

/** Parses `process.argv.slice(2)`. Unknown input yields `help` with an error message. */
export function parseCliArgs(args: readonly string[]): CliCommand {
  const [name, ...rest] = args;
  const flag = (flagName: string) => {
    const index = rest.indexOf(flagName);
    return index === -1 ? undefined : (rest[index + 1] ?? '');
  };

  switch (name) {
    case 'owner:bootstrap-code': {
      const email = flag('--email');
      return email ? { name, email } : { name: 'help', error: '--email <address> is required.' };
    }
    case 'owner:reset-2fa':
      return rest.includes('--confirm')
        ? { name }
        : { name: 'help', error: 'Add --confirm to reset the Owner 2FA.' };
    case undefined:
    case 'help':
    case '--help':
      return { name: 'help' };
    default:
      return { name: 'help', error: `Unknown command: ${name}` };
  }
}
